const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const cron = require('node-cron');
const scraper = require('./scraper');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST", "OPTIONS"]
  }
});

app.use(cors());
app.use(express.json());

const monitoredLinks = new Map();
const historicalData = new Map();

app.post('/api/discover-buses', async (req, res) => {
  const { url } = req.body || {};
  if (!url) return res.status(400).json({ error: 'URL is required' });
  try {
    const result = await scraper.discoverBuses(url);
    return res.json(result);
  } catch (error) {
    console.error('Error discovering buses:', error);
    return res.status(500).json({ error: error.message });
  }
});

app.post('/api/monitor', async (req, res) => {
  const { url, busId, selector } = req.body || {};
  
  if (!url) {
    return res.status(400).json({ error: 'URL is required' });
  }

  try {
    const options = {};
    if (busId) options.busId = String(busId);
    if (selector && typeof selector === 'object') options.selector = selector;

    const idSeed = url + (options.busId ? `|${options.busId}` : '');
    const linkId = Buffer.from(idSeed).toString('base64').substring(0, 20);
    
    const initialData = await scraper.scrapeRedBusData(url, options);
    
    monitoredLinks.set(linkId, {
      url,
      type: initialData.type,
      lastChecked: new Date(),
      interval: 300000,
      options
    });

    if (!historicalData.has(linkId)) {
      historicalData.set(linkId, []);
    }
    
    historicalData.get(linkId).push({
      timestamp: new Date().toISOString(),
      ...initialData
    });

    res.json({
      linkId,
      data: initialData,
      history: historicalData.get(linkId)
    });

    io.emit('dataUpdate', {
      linkId,
      data: initialData,
      history: historicalData.get(linkId)
    });

  } catch (error) {
    console.error('Error monitoring link:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/history/:linkId', (req, res) => {
  const { linkId } = req.params;
  const history = historicalData.get(linkId) || [];
  res.json({ history });
});

app.get('/api/monitored', (req, res) => {
  const links = Array.from(monitoredLinks.entries()).map(([id, data]) => ({
    id,
    ...data,
    historyCount: historicalData.get(id)?.length || 0
  }));
  res.json({ links });
});

app.delete('/api/monitor/:linkId', (req, res) => {
  const { linkId } = req.params;
  monitoredLinks.delete(linkId);
  res.json({ success: true });
});

cron.schedule('*/5 * * * *', async () => {
  console.log('Running scheduled scraping...');
  
  for (const [linkId, linkData] of monitoredLinks.entries()) {
    try {
      const data = await scraper.scrapeRedBusData(linkData.url, linkData.options || {});
      
      historicalData.get(linkId).push({
        timestamp: new Date().toISOString(),
        ...data
      });

      if (historicalData.get(linkId).length > 100) {
        historicalData.get(linkId).shift();
      }

      linkData.lastChecked = new Date();

      io.emit('dataUpdate', {
        linkId,
        data,
        history: historicalData.get(linkId)
      });

    } catch (error) {
      console.error(`Error scraping ${linkId}:`, error.message);
    }
  }
});

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  
  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
