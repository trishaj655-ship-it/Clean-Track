import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet'
import { ThumbsUp, Bell, Search, LocateFixed } from 'lucide-react'
import api from '../services/api'
import 'leaflet/dist/leaflet.css'
import { useLanguage } from '../context/LanguageContext'

export default function NearbyReports() {
  const { t, categoryLabel, statusLabel } = useLanguage()
  const [reports, setReports] = useState([])
  const [center, setCenter] = useState([12.9716, 77.5946])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)

  const load = async (latitude, longitude) => {
    setLoading(true)
    try {
      const { data } = await api.get('/citizen/nearby-reports', { params: { latitude, longitude, radius_km: 5 } })
      setReports(data)
    } finally { setLoading(false) }
  }

  useEffect(() => {
    load(center[0], center[1])
  }, [])

  const locate = () => navigator.geolocation?.getCurrentPosition(({ coords }) => {
    setCenter([coords.latitude, coords.longitude])
    load(coords.latitude, coords.longitude)
  })

  const support = async (complaintId) => {
    await api.post(`/citizen/complaints/${complaintId}/support`)
    load(center[0], center[1])
  }

  const follow = async (complaintId) => {
    await api.post(`/citizen/complaints/${complaintId}/follow`)
    load(center[0], center[1])
  }

  const visible = reports.filter((item) => `${item.complaint_id} ${item.title} ${item.category}`.toLowerCase().includes(query.toLowerCase()))

  return (
    <div>
      <div className="page-heading"><div><p>{t('nearbyExtra.community')}</p><h1>{t('nearbyExtra.title')}</h1></div><button className="button ghost" onClick={locate}><LocateFixed size={18} /> {t('nearbyExtra.useLocation')}</button></div>
      <div className="nearby-layout">
        <aside className="panel nearby-list"><label className="search-input"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('nearbyExtra.search')} /></label>{loading ? <div className="loading-state">{t('nearbyExtra.finding')}</div> : visible.map((item) => <article className="nearby-item" key={item.complaint_id}><div><strong>{item.category}</strong><small>{item.complaint_id} · {item.distance_km} km</small></div><span className="status-pill">{statusLabel(item.status)}</span><p>{item.title}</p><div className="nearby-actions"><button className={item.supported ? 'active' : ''} onClick={() => support(item.complaint_id)}><ThumbsUp size={15} /> {item.support_count}</button><button className={item.followed ? 'active' : ''} onClick={() => follow(item.complaint_id)}><Bell size={15} /> {item.followed ? t('nearbyExtra.following') : t('nearbyExtra.follow')}</button></div></article>)}</aside>
        <section className="panel nearby-map"><MapContainer center={center} zoom={13} className="leaflet-map"><TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />{visible.map((item) => <CircleMarker key={item.complaint_id} center={[item.latitude, item.longitude]} radius={8} pathOptions={{ color: item.status === 'Resolved' ? '#10b981' : '#ef4444', fillOpacity: 0.75 }}><Popup><strong>{categoryLabel(item.category)}</strong><br />{statusLabel(item.status)}<br />{item.complaint_id}</Popup></CircleMarker>)}</MapContainer></section>
      </div>
    </div>
  )
}
