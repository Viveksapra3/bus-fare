import asyncio
import base64
import time
from typing import Dict, Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import socketio

from .scraper import scrape_redbus_data, discover_buses

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

sio = socketio.AsyncServer(async_mode="asgi", cors_allowed_origins="*")
# Mount Socket.IO under /socket.io (default client path)
app.mount("/socket.io", socketio.ASGIApp(sio))

monitored_links: Dict[str, Dict[str, Any]] = {}
historical_data: Dict[str, list] = {}

class MonitorRequest(BaseModel):
    url: str
    busId: str | None = None
    selector: Dict[str, str] | None = None

class DiscoverRequest(BaseModel):
    url: str

@app.post("/api/discover-buses")
async def api_discover_buses(req: DiscoverRequest):
    if not req.url:
        raise HTTPException(status_code=400, detail="URL is required")
    try:
        result = await discover_buses(req.url)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/monitor")
async def api_monitor(req: MonitorRequest):
    if not req.url:
        raise HTTPException(status_code=400, detail="URL is required")
    try:
        options: Dict[str, Any] = {}
        if req.busId:
            options["busId"] = str(req.busId)
        if isinstance(req.selector, dict):
            options["selector"] = req.selector

        id_seed = req.url + (f"|{options['busId']}" if "busId" in options else "")
        link_id = base64.b64encode(id_seed.encode()).decode()[:20]

        data = await scrape_redbus_data(req.url, options)

        monitored_links[link_id] = {
            "url": req.url,
            "type": data.get("type"),
            "lastChecked": int(time.time()),
            "interval": 300,
            "options": options,
        }
        if link_id not in historical_data:
            historical_data[link_id] = []
        historical_data[link_id].append({
            "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            **{k: v for k, v in data.items() if k != "type"}
        })

        await sio.emit("dataUpdate", {
            "linkId": link_id,
            "data": data,
            "history": historical_data[link_id],
        })

        return {"linkId": link_id, "data": data, "history": historical_data[link_id]}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/monitored")
async def api_monitored():
    links = []
    for k, v in monitored_links.items():
        links.append({
            "id": k,
            **v,
            "historyCount": len(historical_data.get(k, []))
        })
    return {"links": links}

@app.get("/api/history/{link_id}")
async def api_history(link_id: str):
    return {"history": historical_data.get(link_id, [])}

@app.delete("/api/monitor/{link_id}")
async def api_delete_monitor(link_id: str):
    if link_id in monitored_links:
        del monitored_links[link_id]
    return {"success": True}

async def background_refresher():
    while True:
        if monitored_links:
            for link_id, meta in list(monitored_links.items()):
                try:
                    data = await scrape_redbus_data(meta["url"], meta.get("options") or {})
                    historical_data.setdefault(link_id, []).append({
                        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                        **{k: v for k, v in data.items() if k != "type"}
                    })
                    if len(historical_data[link_id]) > 100:
                        historical_data[link_id].pop(0)
                    meta["lastChecked"] = int(time.time())
                    await sio.emit("dataUpdate", {
                        "linkId": link_id,
                        "data": data,
                        "history": historical_data[link_id],
                    })
                except Exception:
                    pass
        await asyncio.sleep(300)

@app.on_event("startup")
async def on_startup():
    asyncio.create_task(background_refresher())

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("server_py.app:app", host="0.0.0.0", port=3001, reload=True) 
