import { useState, useEffect } from 'react'
import { io } from 'socket.io-client'
import axios from 'axios'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area } from 'recharts'
import { Bus, Hotel, TrendingUp, Clock, DollarSign, Users, Activity, Search, Filter, X, List, Target, StopCircle } from 'lucide-react'

const socket = io('http://localhost:3000')

function App() {
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [monitoredLinks, setMonitoredLinks] = useState([])
  const [selectedLink, setSelectedLink] = useState(null)
  const [error, setError] = useState('')
  
  const [discovering, setDiscovering] = useState(false)
  const [discovered, setDiscovered] = useState({ type: null, buses: [] })
  const [showDiscoverModal, setShowDiscoverModal] = useState(false)
  const [discoverQuery, setDiscoverQuery] = useState('')
  const [busFilters, setBusFilters] = useState({ operator: '', departure: '', busType: '' })
  const [pickedBus, setPickedBus] = useState(null)
  const [showFilters, setShowFilters] = useState(false)

  useEffect(() => {
    socket.on('dataUpdate', (update) => {
      setMonitoredLinks(prev => {
        const index = prev.findIndex(link => link.id === update.linkId)
        if (index !== -1) {
          const updated = [...prev]
          updated[index] = {
            ...updated[index],
            currentData: update.data,
            history: update.history
          }
          return updated
        }
        return prev
      })

      if (selectedLink?.id === update.linkId) {
        setSelectedLink(prev => ({
          ...prev,
          currentData: update.data,
          history: update.history
        }))
      }
    })

    return () => socket.off('dataUpdate')
  }, [selectedLink])

  useEffect(() => {
    const loadExisting = async () => {
      try {
        const res = await axios.get('http://localhost:3000/api/monitored')
        const links = res.data?.links || []
        const enriched = await Promise.all(links.map(async (l) => {
          try {
            const hres = await axios.get(`http://localhost:3000/api/history/${l.id}`)
            const history = hres.data?.history || []
            const last = history[history.length - 1] || null
            return {
              id: l.id,
              url: l.url,
              type: l.type,
              currentData: last || null,
              history
            }
          } catch (_) {
            return {
              id: l.id,
              url: l.url,
              type: l.type,
              currentData: null,
              history: []
            }
          }
        }))
        setMonitoredLinks(enriched)
        if (!selectedLink && enriched.length > 0) {
          setSelectedLink(enriched[0])
        }
      } catch (e) {
        setError('Failed to load existing monitors')
      }
    }
    loadExisting()
  }, [])

  const handleMonitor = async () => {
    if (!url.trim()) {
      setError('Please enter a valid RedBus URL')
      return
    }

    setLoading(true)
    setError('')

    try {
      const payload = { url }
      if (pickedBus?.id) {
        payload.busId = pickedBus.id
      } else if (busFilters.operator || busFilters.departure || busFilters.busType) {
        payload.selector = { ...busFilters }
      }
      const response = await axios.post('http://localhost:3000/api/monitor', payload)
      const newLink = {
        id: response.data.linkId,
        url,
        currentData: response.data.data,
        history: response.data.history,
        type: response.data.data.type
      }

      setMonitoredLinks(prev => [...prev, newLink])
      setSelectedLink(newLink)
      setUrl('')
      setPickedBus(null)
      setBusFilters({ operator: '', departure: '', busType: '' })
      setShowDiscoverModal(false)
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to monitor link')
    } finally {
      setLoading(false)
    }
  }

  const handleDiscover = async () => {
    if (!url.trim()) {
      setError('Please enter a valid RedBus URL')
      return
    }
    setError('')
    setDiscovering(true)
    setPickedBus(null)
    try {
      const res = await axios.post('http://localhost:3000/api/discover-buses', { url })
      setDiscovered(res.data)
      setShowDiscoverModal(true)
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to discover buses on this page')
    } finally {
      setDiscovering(false)
    }
  }

  const handleRemove = async (linkId) => {
    try {
      await axios.delete(`http://localhost:3000/api/monitor/${linkId}`)
      setMonitoredLinks(prev => prev.filter(link => link.id !== linkId))
      if (selectedLink?.id === linkId) {
        setSelectedLink(null)
      }
    } catch (err) {
      console.error('Failed to remove link:', err)
    }
  }

  const formatChartData = (history) => {
    if (!history || history.length === 0) return []
    
    return history.map((entry, index) => {
      const time = new Date(entry.timestamp)
      return {
        time: time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        available: entry.availableSeats || entry.availableRooms || 0,
        price: entry.price || 0,
        occupancy: parseFloat(entry.occupancyRate) || 0
      }
    })
  }

  return (
    <div className="min-h-screen p-8">
      <div className="max-w-7xl mx-auto">
        <div className="bg-white rounded-2xl shadow-2xl p-8 mb-8">
          <div className="flex items-center gap-3 mb-6">
            <Activity className="w-10 h-10 text-purple-600" />
            <h1 className="text-4xl font-bold text-gray-800">RedBus Live Monitor</h1>
          </div>

      {showDiscoverModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-2xl w-[95%] max-w-5xl max-h-[85vh] flex flex-col">
            <div className="p-4 border-b flex items-center justify-between">
              <div className="flex items-center gap-2">
                <List className="w-5 h-5 text-purple-600" />
                <h4 className="font-semibold text-gray-800">Select a Bus</h4>
                <span className="ml-2 text-gray-500 text-sm">{discovered.buses?.length || 0} found</span>
              </div>
              <button onClick={() => setShowDiscoverModal(false)} className="text-gray-500 hover:text-gray-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 border-b flex items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  value={discoverQuery}
                  onChange={(e) => setDiscoverQuery(e.target.value)}
                  placeholder="Search by operator, time, or type"
                  className="w-full pl-9 pr-3 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-purple-400"
                />
              </div>
              <button
                onClick={() => setPickedBus(null)}
                className="px-3 py-2 text-sm border-2 border-gray-300 rounded-lg hover:bg-gray-50"
              >Clear selection</button>
            </div>

            <div className="p-4 overflow-auto">
              {(!discovered.buses || discovered.buses.length === 0) ? (
                <div className="text-center text-gray-500 py-12">
                  No buses detected. Try refining filters on RedBus or click Discover again.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2">
                  {discovered.buses
                    .filter((b) => {
                      const q = discoverQuery.toLowerCase()
                      if (!q) return true
                      return (
                        (b.operator || '').toLowerCase().includes(q) ||
                        (b.departure || '').toLowerCase().includes(q) ||
                        (b.busType || '').toLowerCase().includes(q)
                      )
                    })
                    .map((b) => (
                      <button
                        key={b.id}
                        onClick={() => setPickedBus(b)}
                        className={`text-left p-3 rounded-xl border-2 transition flex items-center justify-between ${
                          pickedBus?.id === b.id ? 'border-purple-600 bg-purple-50' : 'border-gray-100 hover:bg-gray-50'
                        }`}
                      >
                        <div>
                          <div className="font-semibold text-gray-800">{b.operator || 'Bus'}</div>
                          <div className="text-sm text-gray-600 flex gap-3 mt-1">
                            <span>{b.departure || 'Time N/A'}</span>
                            <span>• {b.busType || 'Type N/A'}</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-indigo-700 font-bold">₹{b.price || 0}</div>
                          <div className="text-xs text-gray-500">Available: {b.availableSeats ?? '—'}</div>
                        </div>
                      </button>
                    ))}
                </div>
              )}
            </div>

            <div className="p-4 border-t flex items-center justify-end gap-3">
              <button onClick={() => setShowDiscoverModal(false)} className="px-4 py-2 border-2 border-gray-300 rounded-lg hover:bg-gray-50">Close</button>
              <button
                onClick={handleMonitor}
                disabled={!pickedBus || loading}
                className="px-5 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-lg font-semibold disabled:opacity-50"
              >Monitor Selected</button>
            </div>
          </div>
        </div>
      )}
          
          <p className="text-gray-600 mb-6">Track bus tickets and hotel availability in real-time with live graphs</p>

          <div className="flex gap-4 items-center">
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Paste RedBus link (bus or hotel)"
              className="flex-1 px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-purple-500 transition"
              onKeyPress={(e) => e.key === 'Enter' && handleMonitor()}
            />
            <button
              onClick={handleDiscover}
              disabled={discovering}
              className="px-4 py-3 border-2 border-purple-600 text-purple-700 rounded-lg font-semibold hover:bg-purple-50 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              <Search className="w-4 h-4" /> {discovering ? 'Discovering...' : 'Discover Buses'}
            </button>
            <button
              onClick={handleMonitor}
              disabled={loading}
              className="px-8 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-lg font-semibold hover:from-purple-700 hover:to-indigo-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Monitoring...' : 'Start Monitoring'}
            </button>
          </div>

          <div className="mt-4 flex items-center gap-4">
            <button
              onClick={() => setShowFilters(v => !v)}
              className="text-sm text-gray-700 flex items-center gap-2 hover:text-purple-700"
            >
              <Filter className="w-4 h-4" /> Filters
            </button>
            {pickedBus && (
              <div className="text-sm text-purple-700 bg-purple-50 px-3 py-1 rounded-full flex items-center gap-2">
                <Target className="w-4 h-4" /> Selected: {pickedBus.operator || 'Bus'} {pickedBus.departure ? `• ${pickedBus.departure}` : ''}
                <button onClick={() => setPickedBus(null)} className="text-purple-600 hover:text-purple-800">
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          {showFilters && (
            <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                value={busFilters.operator}
                onChange={(e) => setBusFilters({ ...busFilters, operator: e.target.value })}
                placeholder="Operator name (e.g., VRL, SRS)"
                className="px-3 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-purple-400"
              />
              <input
                type="text"
                value={busFilters.departure}
                onChange={(e) => setBusFilters({ ...busFilters, departure: e.target.value })}
                placeholder="Departure time (e.g., 22:15)"
                className="px-3 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-purple-400"
              />
              <input
                type="text"
                value={busFilters.busType}
                onChange={(e) => setBusFilters({ ...busFilters, busType: e.target.value })}
                placeholder="Bus type (e.g., Sleeper, AC)"
                className="px-3 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-purple-400"
              />
            </div>
          )}

          {error && (
            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
              {error}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1">
            <div className="bg-white rounded-2xl shadow-xl p-6">
              <h2 className="text-2xl font-bold text-gray-800 mb-4">Monitored Links</h2>
              
              {monitoredLinks.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No links monitored yet</p>
              ) : (
                <div className="space-y-3">
                  {monitoredLinks.map((link) => (
                    <div
                      key={link.id}
                      onClick={() => setSelectedLink(link)}
                      className={`p-4 rounded-lg cursor-pointer transition ${
                        selectedLink?.id === link.id
                          ? 'bg-purple-100 border-2 border-purple-500'
                          : 'bg-gray-50 hover:bg-gray-100 border-2 border-transparent'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          {link.type === 'bus' ? (
                            <Bus className="w-5 h-5 text-purple-600" />
                          ) : (
                            <Hotel className="w-5 h-5 text-indigo-600" />
                          )}
                          <span className="font-semibold text-gray-800 capitalize">{link.type}</span>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleRemove(link.id)
                          }}
                          className="text-red-500 hover:text-red-700 text-sm"
                        >
                          Remove
                        </button>
                      </div>
                      <p className="text-xs text-gray-500 truncate">{link.url}</p>
                      <div className="mt-2 text-sm text-gray-700">
                        <span className="font-semibold">
                          {link.currentData?.availableSeats || link.currentData?.availableRooms || 0}
                        </span>
                        {' '}available
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-2">
            {selectedLink ? (
              <div className="space-y-6">
                <div className="bg-white rounded-2xl shadow-xl p-6">
                  <div className="flex items-center justify-between gap-3 mb-6">
                    <div className="flex items-center gap-3">
                      {selectedLink.type === 'bus' ? (
                        <Bus className="w-8 h-8 text-purple-600" />
                      ) : (
                        <Hotel className="w-8 h-8 text-indigo-600" />
                      )}
                      <h2 className="text-2xl font-bold text-gray-800">
                        {selectedLink.currentData?.busName || selectedLink.currentData?.hotelName || 'Details'}
                      </h2>
                    </div>
                    <button
                      onClick={() => handleRemove(selectedLink.id)}
                      className="inline-flex items-center gap-2 px-3 py-2 border-2 border-red-200 text-red-600 rounded-lg hover:bg-red-50"
                    >
                      <StopCircle className="w-5 h-5" /> Stop Monitoring
                    </button>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                    <div className="bg-gradient-to-br from-purple-50 to-purple-100 p-4 rounded-lg">
                      <div className="flex items-center gap-2 mb-2">
                        <Users className="w-5 h-5 text-purple-600" />
                        <span className="text-sm text-gray-600">Available</span>
                      </div>
                      <p className="text-2xl font-bold text-purple-700">
                        {selectedLink.currentData?.availableSeats || selectedLink.currentData?.availableRooms || 0}
                      </p>
                    </div>

                    <div className="bg-gradient-to-br from-indigo-50 to-indigo-100 p-4 rounded-lg">
                      <div className="flex items-center gap-2 mb-2">
                        <DollarSign className="w-5 h-5 text-indigo-600" />
                        <span className="text-sm text-gray-600">Price</span>
                      </div>
                      <p className="text-2xl font-bold text-indigo-700">
                        ₹{selectedLink.currentData?.price || 0}
                      </p>
                    </div>

                    <div className="bg-gradient-to-br from-pink-50 to-pink-100 p-4 rounded-lg">
                      <div className="flex items-center gap-2 mb-2">
                        <TrendingUp className="w-5 h-5 text-pink-600" />
                        <span className="text-sm text-gray-600">Occupancy</span>
                      </div>
                      <p className="text-2xl font-bold text-pink-700">
                        {selectedLink.currentData?.occupancyRate || 0}%
                      </p>
                    </div>

                    <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-4 rounded-lg">
                      <div className="flex items-center gap-2 mb-2">
                        <Clock className="w-5 h-5 text-blue-600" />
                        <span className="text-sm text-gray-600">Updates</span>
                      </div>
                      <p className="text-2xl font-bold text-blue-700">
                        {selectedLink.history?.length || 0}
                      </p>
                    </div>
                  </div>

                  {selectedLink.type === 'bus' && selectedLink.currentData?.route && (
                    <div className="text-gray-700 mb-2">
                      <span className="font-semibold">Route:</span> {selectedLink.currentData.route}
                    </div>
                  )}
                  {selectedLink.type === 'hotel' && selectedLink.currentData?.location && (
                    <div className="text-gray-700 mb-2">
                      <span className="font-semibold">Location:</span> {selectedLink.currentData.location}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-2xl shadow-xl p-6">
                  <h3 className="text-xl font-bold text-gray-800 mb-4">Availability Trend</h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <AreaChart data={formatChartData(selectedLink.history)}>
                      <defs>
                        <linearGradient id="colorAvailable" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.8}/>
                          <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="time" />
                      <YAxis />
                      <Tooltip />
                      <Area 
                        type="monotone" 
                        dataKey="available" 
                        stroke="#8b5cf6" 
                        fillOpacity={1} 
                        fill="url(#colorAvailable)" 
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                <div className="bg-white rounded-2xl shadow-xl p-6">
                  <h3 className="text-xl font-bold text-gray-800 mb-4">Price & Occupancy Trend</h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={formatChartData(selectedLink.history)}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="time" />
                      <YAxis yAxisId="left" />
                      <YAxis yAxisId="right" orientation="right" />
                      <Tooltip />
                      <Legend />
                      <Line 
                        yAxisId="left"
                        type="monotone" 
                        dataKey="price" 
                        stroke="#6366f1" 
                        strokeWidth={2}
                        dot={{ r: 4 }}
                      />
                      <Line 
                        yAxisId="right"
                        type="monotone" 
                        dataKey="occupancy" 
                        stroke="#ec4899" 
                        strokeWidth={2}
                        dot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl shadow-xl p-12 text-center">
                <Activity className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-2xl font-bold text-gray-400 mb-2">No Link Selected</h3>
                <p className="text-gray-500">Add a RedBus link to start monitoring</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default App
