import { useEffect, useState } from 'react'
import { Search, MapPin, Clock3, CheckCircle2 } from 'lucide-react'
import api from '../services/api'
import { useLanguage } from '../context/LanguageContext'

export default function TrackComplaint() {
  const { t, language, categoryLabel, statusLabel } = useLanguage()
  const [complaints, setComplaints] = useState([])
  const [selected, setSelected] = useState(null)
  const [query, setQuery] = useState('')

  useEffect(() => {
    api.get('/complaints').then(({ data }) => {
      setComplaints(data)
      setSelected(data[0] || null)
    })
  }, [])

  const visible = complaints.filter((item) => item.complaint_id.toLowerCase().includes(query.toLowerCase()) || item.title.toLowerCase().includes(query.toLowerCase()))

  return (
    <div>
      <div className="page-heading"><div><p>{t('tracking.title')}</p><h1>{t('tracking.trackStatus')}</h1></div></div>
      <div className="track-layout">
        <aside className="track-list panel"><label className="search-input"><Search size={17} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('tracking.search')} /></label>{visible.map((item) => <button className={`track-item ${selected?.id === item.id ? 'active' : ''}`} key={item.id} onClick={() => setSelected(item)}><div><strong>{item.complaint_id}</strong><small>{categoryLabel(item.category)}</small></div><span>{statusLabel(item.status)}</span></button>)}</aside>
        {selected ? <section className="track-detail"><div className="panel detail-header"><div><p>{categoryLabel(selected.category)}</p><h2>{selected.title}</h2><span className="detail-location"><MapPin size={16} /> {selected.address || `${selected.latitude}, ${selected.longitude}`}</span></div><span className="status-pill">{statusLabel(selected.status)}</span></div>
          <div className="track-columns"><section className="panel"><div className="panel-heading"><h2>{t('tracking.statusTimeline')}</h2></div><div className="timeline">{selected.history.map((item, index) => <div className="timeline-item" key={index}><span className="timeline-dot">{index === selected.history.length - 1 ? <CheckCircle2 size={16} /> : <Clock3 size={16} />}</span><div><strong>{statusLabel(item.status)}</strong><small>{item.remarks || t('tracking.statusUpdated')}</small><time>{new Date(item.created_at).toLocaleString(language === 'kn' ? 'kn-IN' : 'en-IN')}</time></div></div>)}</div></section><section className="panel evidence-panel"><div className="panel-heading"><h2>{t('tracking.evidence')}</h2></div>{selected.photo_path ? <img src={`/uploads/${selected.photo_path}`} alt="Reported waste" /> : <div className="empty-state">{t('tracking.noPhoto')}</div>}<div className="detail-meta"><div><small>{t('tracking.aiResult')}</small><strong>{selected.ai_result}</strong></div><div><small>{t('tracking.assignedWorker')}</small><strong>{selected.worker || t('tracking.pendingAssignment')}</strong></div></div>{selected.resolution_evidence && <><h3>{t('tracking.resolutionEvidence')}</h3><img src={`/uploads/${selected.resolution_evidence.photo_path}`} alt="Resolved waste" /><p>{selected.resolution_evidence.remarks}</p></>}</section></div>
        </section> : <div className="panel empty-state">{t('tracking.noComplaints')}</div>}
      </div>
    </div>
  )
}
