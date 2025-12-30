# RedBus Live Monitor

A real-time monitoring web application for tracking RedBus bus tickets and hotel availability with live graphs and analytics.

## Features

- 🚌 **Bus Ticket Monitoring**: Track seat availability, prices, and occupancy rates
- 🏨 **Hotel Monitoring**: Monitor room availability and pricing
- 📊 **Live Graphs**: Real-time visualization of availability trends
- 🔄 **Auto-refresh**: Automatic data updates every 5 minutes
- 📈 **Historical Data**: View trends over time with interactive charts
- 🎨 **Modern UI**: Beautiful, responsive interface built with React and Tailwind CSS

## Tech Stack

### Backend
- Node.js + Express
- Puppeteer (web scraping)
- Socket.IO (real-time updates)
- Node-cron (scheduled tasks)

### Frontend
- React 18
- Vite
- Tailwind CSS
- Recharts (data visualization)
- Lucide React (icons)
- Socket.IO Client

## Installation

### Prerequisites
- Node.js (v16 or higher)
- npm or yarn

### Setup Instructions

1. **Install all dependencies**:
```bash
cd redbus-monitor
npm run install-all
```

2. **Start the application**:
```bash
npm run dev
```

This will start:
- Backend server on `http://localhost:3000`
- Frontend development server on `http://localhost:5173`

## Usage

1. Open your browser and navigate to `http://localhost:5173`
2. Paste a RedBus URL (bus ticket or hotel booking page)
3. Click "Start Monitoring"
4. View live graphs and statistics
5. The app will automatically update data every 5 minutes

## How It Works

1. **URL Input**: User provides a RedBus link
2. **Scraping**: Puppeteer scrapes the page for availability and pricing data
3. **Storage**: Data is stored in memory with timestamps
4. **Real-time Updates**: Socket.IO pushes updates to connected clients
5. **Visualization**: Recharts displays data in interactive graphs

## API Endpoints

- `POST /api/monitor` - Start monitoring a new link
- `GET /api/history/:linkId` - Get historical data for a link
- `GET /api/monitored` - Get all monitored links
- `DELETE /api/monitor/:linkId` - Stop monitoring a link

## Notes

- The scraper uses Puppeteer in headless mode
- Data is stored in memory (resets on server restart)
- Historical data is limited to last 100 entries per link
- Automatic scraping runs every 5 minutes via cron job

## Troubleshooting

If you encounter issues:

1. **Puppeteer installation fails**: Try `npm install puppeteer --unsafe-perm=true`
2. **Port already in use**: Change ports in `server/index.js` and `client/vite.config.js`
3. **CORS errors**: Ensure backend is running on port 3000

## Future Enhancements

- Database integration for persistent storage
- User authentication
- Email/SMS alerts for price drops
- Multiple URL monitoring
- Export data to CSV
- Custom refresh intervals

## License

MIT
