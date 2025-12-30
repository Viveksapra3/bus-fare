# Python Backend for RedBus Live Monitor

This is a Python implementation of the backend using FastAPI, Socket.IO, and Playwright. It mirrors the Node.js backend endpoints and behavior so you can use the same React frontend.

## Tech Stack
- FastAPI (HTTP API)
- python-socketio (real-time updates, ASGI)
- Playwright (headless browser automation for scraping)
- Uvicorn (ASGI server)

## Endpoints (same as Node backend)
- POST `/api/discover-buses`
- POST `/api/monitor`
- GET `/api/monitored`
- GET `/api/history/{link_id}`
- DELETE `/api/monitor/{link_id}`

## Installation

1. Python 3.10+
2. Create virtualenv and install deps
```bash
python -m venv .venv
. .venv/Scripts/activate  # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r server_py/requirements.txt
```
3. Install Playwright Chromium (one-time)
```bash
python -m playwright install chromium
```

## Run

Recommended: stop the Node backend if it is running on port 3000, then run Python on the same port so the existing frontend works without changes.

```bash
# From project root
uvicorn server_py.app:sio_app --host 0.0.0.0 --port 3000 --reload
```

If you prefer port 3001, update the frontend to point to 3001:
- `client/vite.config.js` proxy target
- `client/src/App.jsx` Socket.IO URL

## Behavior
- In-memory storage for `monitored_links` and `historical_data`
- Background task refreshes every 5 minutes and emits `dataUpdate`
- Frontend can close; monitoring continues server-side

## Notes
- If you see Playwright errors, re-run: `python -m playwright install chromium`
- For persistence across server restarts, add a small DB (SQLite/JSON). The current code keeps data in memory.
