# Tech Stack and Data Fetch Flow

This document explains the technologies used in the RedBus Live Monitor project and the end-to-end flow of how data is discovered, scraped, and streamed to the UI.

## Technologies Used

### Backend
- **Node.js + Express**: HTTP API server and application logic
- **Puppeteer**: Headless Chromium automation to load RedBus pages and extract data
- **Socket.IO (server)**: Push real-time updates to connected clients
- **node-cron**: Schedule periodic scraping (default every 5 minutes)
- **CORS & JSON middleware**: Enable cross-origin requests and JSON bodies

### Frontend
- **React 18 (Vite)**: Modern, fast React app tooling
- **Tailwind CSS**: Utility-first styling
- **Recharts**: Interactive charts for availability, price, and occupancy trends
- **Lucide React**: Icon set for UI
- **Axios**: HTTP client for API calls
- **Socket.IO Client**: Real-time updates from the server

### Project Structure
- `server/` Express server, Socket.IO, Puppeteer scraping, cron jobs
- `client/` React app, charts, and UI
- In-memory storage for active monitors and history on the server

## Key API Endpoints
- `POST /api/discover-buses` – Parse a RedBus listing page to discover individual buses
- `POST /api/monitor` – Start monitoring a page (with optional `busId` or `selector` for a specific bus)
- `GET /api/monitored` – List currently monitored links
- `GET /api/history/:linkId` – Fetch historical data points for a monitored link
- `DELETE /api/monitor/:linkId` – Stop monitoring a link

## Data Model (simplified)
- In-memory maps on the server:
  - `monitoredLinks: Map<linkId, { url, type, lastChecked, interval, options }>`
  - `historicalData: Map<linkId, Array<{ timestamp, ...data }>>`
- For buses, data typically includes: `operator/busName`, `departureTime`, `busType`, `availableSeats`, `totalSeats`, `price`, `occupancyRate`.
- For hotels, analogous fields for rooms may be returned.

## End-to-End Flow (Step by Step)

### A. Discover buses on a listing page (optional but recommended)
1. **User action (frontend)**: Click "Discover Buses" after pasting a RedBus listing URL.
2. **Request**: `POST /api/discover-buses { url }`.
3. **Server (Puppeteer)**:
   - Launch headless browser and navigate to the listing URL.
   - Hook into network responses to capture JSON payloads (preferred source of structured data).
   - Extract bus entries (operator, departure time, price, bus type, available seats, and a stable `id` if present).
   - If JSON is unavailable, fallback to DOM parsing of visible cards.
4. **Response**: Returns `{ type: 'bus', buses: [...] }` to the frontend.
5. **Frontend**: Shows a modal with discovered buses for the user to select one.

### B. Start monitoring a specific bus or use filters
1. **User action (frontend)**: Select a bus in the modal (or set filters like `operator`, `departure`, `busType`) and click "Monitor Selected"/"Start Monitoring".
2. **Request**: `POST /api/monitor { url, busId? , selector? }`.
3. **Server**:
   - Determines page type (bus/hotel).
   - If `busId` present, selects that bus from discovered data; otherwise, applies `selector` filters to pick a bus.
   - Performs an initial scrape to build the first data snapshot.
   - Creates/updates entries in `monitoredLinks` and `historicalData`.
   - Emits a `dataUpdate` event via Socket.IO with the initial snapshot.
4. **Response**: Returns `{ linkId, data, history }` to the client.

### C. Continuous background monitoring (even if browser is closed)
1. **Server (node-cron)**: Every 5 minutes, iterate all `monitoredLinks`.
2. **Scraping**: For each link, launch Puppeteer (headless), navigate, and extract the current data using the stored options (`busId`/`selector`).
3. **Storage**: Append `{ timestamp, ...data }` to `historicalData[linkId]` (limited to last 100 points).
4. **Realtime Push**: Emit `dataUpdate` with the latest data and full history to all connected clients via Socket.IO.

### D. Restoring state after reopening the app
1. **Frontend on load**: Fetch `GET /api/monitored` to retrieve all active monitors.
2. **Fetch histories**: For each `linkId`, request `GET /api/history/:linkId`.
3. **UI hydration**: Rebuild the monitored list and select the first item for immediate graphs.
4. **Realtime**: Re-subscribe to `dataUpdate` events so charts continue to update live.

### E. Stopping monitoring
1. **User action (frontend)**: Click "Stop Monitoring" in the details header or "Remove" in the list.
2. **Request**: `DELETE /api/monitor/:linkId`.
3. **Server**: Remove the link from `monitoredLinks` (history remains in memory until restart).
4. **Frontend**: Removes the item from the list and clears the detail panel if it was selected.

## Notes and Considerations
- **Persistence**: Current storage is in-memory on the server. Browser closures are supported (monitoring continues), but a server restart clears state. Persistence can be added (e.g., SQLite/JSON) if needed.
- **Scraping reliability**: Network JSON parsing is prioritized; DOM parsing is a fallback and may be approximate.
- **Legal/Ethical**: Use responsibly and respect RedBus terms of service and robots policies. This tool is for personal monitoring and educational purposes.

## Diagram (Textual)
```
[Frontend]
  ├─ Discover → POST /api/discover-buses ──▶ [Server + Puppeteer] ── data ──▶ [Frontend modal]
  ├─ Monitor → POST /api/monitor ───────────▶ [Server stores & emits dataUpdate]
  ├─ Load    → GET /api/monitored ──────────▶ [Server returns active monitors]
  ├─ History → GET /api/history/:id ────────▶ [Server returns points]
  └─ Stop    → DELETE /api/monitor/:id ─────▶ [Server stops]

[Server]
  └─ node-cron every 5 min → Puppeteer scrape → append history → emit dataUpdate
```
