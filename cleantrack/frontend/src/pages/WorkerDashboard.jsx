import { useEffect, useState } from 'react'
import { Clock3, CheckCircle2, Play, Camera, MapPin } from 'lucide-react'
import api from '../services/api'
import { useLanguage } from '../context/LanguageContext'

export default function WorkerDashboard({ tasks = false }) {
  const { t, language, categoryLabel, statusLabel } = useLanguage()
  const [items, setItems] = useState([])
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(true)
  const [remarks, setRemarks] = useState('')
  const [photo, setPhoto] = useState(null)
  const [message, setMessage] = useState('')

  const load = () => api.get('/worker/tasks').then(({ data }) => { setItems(data); setSelected(data[0] || null) }).finally(() => setLoading(false))
  useEffect(() => { load() }, [])

  const startTask = async () => {
    await api.post(`/worker/complaints/${selected.complaint_id}/status`, { status: 'In Progress' })
    setMessage(t('worker.started'))
    load()
  }

  const submitEvidence = async (event) => {
    event.preventDefault()
    if (!photo) return setMessage(t('worker.evidenceError'))
    const payload = new FormData()
    payload.append('photo', photo)
    payload.append('remarks', remarks)
    payload.append('latitude', selected.latitude)
    payload.append('longitude', selected.longitude)
    await api.post(`/worker/complaints/${selected.complaint_id}/evidence`, payload)
    setMessage(t('worker.submitted'))
    setPhoto(null)
    setRemarks('')
    load()
  }

  const pending = items.filter((item) => ['Submitted', 'Assigned', 'Under Review'].includes(item.status)).length
  const progress = items.filter((item) => item.status === 'In Progress').length
  const completed = items.filter((item) => item.status === 'Resolved').length

  return (
    <div>
      <div className="page-heading"><div><p>{t('worker.title')}</p><h1>{tasks ? t('worker.assigned') : t('worker.dashboard')}</h1></div></div>
      {message && <div className="alert">{message}</div>}
      {loading ? <div className="loading-state">{t('worker.loading')}</div> : <>
        <div className="kpi-grid"><section><span className="kpi-icon blue"><Clock3 size={20} /></span><div><p>{t('worker.totalAssigned')}</p><strong>{items.length}</strong></div></section><section><span className="kpi-icon amber"><Clock3 size={20} /></span><div><p>{t('worker.pending')}</p><strong>{pending}</strong></div></section><section><span className="kpi-icon green"><Play size={20} /></span><div><p>{t('worker.inProgress')}</p><strong>{progress}</strong></div></section><section><span className="kpi-icon violet"><CheckCircle2 size={20} /></span><div><p>{t('worker.completed')}</p><strong>{completed}</strong></div></section></div>
        <div className="worker-layout"><aside className="panel worker-list"><div className="panel-heading"><h2>{t('worker.assigned')}</h2></div>{items.map((item) => <button key={item.id} className={`worker-task ${selected?.id === item.id ? 'active' : ''}`} onClick={() => setSelected(item)}><div><strong>{item.complaint_id}</strong><small>{categoryLabel(item.category)}</small></div><span className="priority">{t(`common.priority`)}: {statusLabel(item.priority)}</span></button>)}</aside>
        {selected ? <section className="worker-detail"><div className="panel"><div className="panel-heading"><div><p>{categoryLabel(selected.category)}</p><h2>{selected.title}</h2></div><span className="status-pill">{statusLabel(selected.status)}</span></div><p className="task-description">{selected.description}</p><div className="detail-meta"><div><small>{t('common.location')}</small><strong><MapPin size={14} /> {selected.address || t('karnataka.locality')}</strong></div><div><small>{t('common.date')}</small><strong>{new Date(selected.created_at).toLocaleDateString(language === 'kn' ? 'kn-IN' : 'en-IN')}</strong></div><div><small>{t('common.priority')}</small><strong>{statusLabel(selected.priority)}</strong></div></div>{selected.status === 'Assigned' && <button className="button primary" onClick={startTask}><Play size={18} /> {t('worker.start')}</button>}</div>
          <form className="panel evidence-form" onSubmit={submitEvidence}><div className="panel-heading"><div><h2>{t('worker.submitEvidence')}</h2><p>{t('admin.evidenceRejected')}</p></div></div><label>{t('worker.remarks')}<textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} rows="3" placeholder={t('worker.placeholder')} /></label><label className="worker-upload"><input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setPhoto(e.target.files?.[0] || null)} /><Camera size={20} /><span>{photo ? photo.name : t('worker.upload')}</span></label><button className="button primary" type="submit">{t('worker.submitEvidence')}</button></form>
        </section> : <div className="panel empty-state">{t('worker.noTasks')}</div>}</div>
      </>}
    </div>
  )
}
