import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, CartesianGrid } from 'recharts'
import { ClipboardList, Users, AlertTriangle, CheckCircle2, Clock3, Play } from 'lucide-react'
import api from '../services/api'
import 'leaflet/dist/leaflet.css'
import { useLanguage } from '../context/LanguageContext'

const COLORS = ['#15803d', '#10b981', '#f59e0b', '#3b82f6', '#ef4444', '#8b5cf6', '#64748b', '#06b6d4']

export default function AdminDashboard() {
  const { t, language, categoryLabel, statusLabel } = useLanguage()
  const location = useLocation()
  const [dashboard, setDashboard] = useState(null)
  const [users, setUsers] = useState([])
  const [workers, setWorkers] = useState([])
  const [wards, setWards] = useState([])
  const [sla, setSla] = useState(null)
  const [monthly, setMonthly] = useState(null)
  const [suggestedRoute, setSuggestedRoute] = useState([])
  const [message, setMessage] = useState('')

  const load = async () => {
    const [{ data }, { data: usersData }, { data: wardData }, { data: slaData }, { data: monthlyData }, { data: routeData }] = await Promise.all([
      api.get('/admin/dashboard'), api.get('/admin/users'), api.get('/admin/ward-analytics'),
      api.get('/admin/sla-monitor'), api.get('/admin/monthly-report'), api.get('/admin/route-suggestions'),
    ])
    setDashboard(data)
    setUsers(usersData)
    setWorkers(usersData.filter((user) => user.role === 'worker' && user.worker_id))
    setWards(wardData.wards)
    setSla(slaData)
    setMonthly(monthlyData)
    setSuggestedRoute(routeData.suggested_route)
  }
  useEffect(() => { load() }, [])

  const assign = async (complaintId, workerId) => {
    if (!workerId) return
    await api.post(`/admin/complaints/${complaintId}/assign`, { worker_id: Number(workerId), priority: 'High' })
    setMessage(t('admin.assignedSuccess'))
    load()
  }

  const verify = async (complaintId, decision) => {
    await api.post(`/admin/complaints/${complaintId}/verify`, { decision, reason: decision === 'reject' ? 'Additional evidence required' : '' })
    setMessage(decision === 'approve' ? t('admin.approved') : t('admin.evidenceRejected'))
    load()
  }

  if (!dashboard) return <div className="loading-state">{t('admin.loading')}</div>
  const route = location.pathname
  const k = dashboard.kpis

  const showMap = route.includes('/map')
  const showUsers = route.includes('/users')
  const showAnalytics = route.includes('/analytics')
  const showComplaints = route.includes('/complaints')

  return (
    <div>
      <div className="page-heading"><div><p>Municipal command center</p><h1>{showMap ? 'Map & hotspots' : showUsers ? 'Registered users' : showAnalytics ? 'Sanitation analytics' : showComplaints ? 'All complaints' : 'Operational overview'}</h1></div><button className="button primary" onClick={async () => { await api.post('/admin/escalate'); setMessage(t('admin.escalationDone')); load() }}>{t('admin.runEscalation')}</button></div>
      {message && <div className="alert">{message}</div>}

      {showUsers ? <section className="panel"><div className="panel-heading"><h2>{t('admin.accountDirectory')}</h2></div><div className="table-wrap"><table><thead><tr><th>{t('auth.name')}</th><th>{t('auth.email')}</th><th>{t('auth.role')}</th><th>{t('citizenExtra.rewardPoints')}</th><th>{t('common.status')}</th></tr></thead><tbody>{users.map((user) => <tr key={user.id}><td><strong>{user.name}</strong><small>{user.phone || 'No phone'}</small></td><td>{user.email}</td><td><span className="status-pill">{user.role}</span></td><td>{user.points}</td><td>{user.active ? 'Active' : 'Inactive'}</td></tr>)}</tbody></table></div></section> : showMap ? <section className="panel map-panel"><div className="panel-heading"><h2>Complaint map and hotspots</h2><p>Markers are based on real complaint coordinates</p></div><MapContainer center={[28.6139, 77.2090]} zoom={13} className="leaflet-map"><TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />{dashboard.hotspots.map((hotspot, index) => <CircleMarker key={index} center={[hotspot.latitude, hotspot.longitude]} radius={hotspot.priority === 'High' ? 12 : hotspot.priority === 'Medium' ? 9 : 6} pathOptions={{ color: hotspot.priority === 'High' ? '#ef4444' : hotspot.priority === 'Medium' ? '#f59e0b' : '#10b981', fillOpacity: 0.7 }}><Popup><strong>{hotspot.address || 'Reported location'}</strong><br />Nearby reports: {hotspot.count}<br />Priority: {hotspot.priority}</Popup></CircleMarker>)}</MapContainer></section> : showAnalytics ? <div><div className="kpi-grid"><section><span className="kpi-icon amber"><Clock3 size={20} /></span><div><p>{t('admin.overdue')}</p><strong>{sla?.overdue_count ?? 0}</strong></div></section><section><span className="kpi-icon green"><CheckCircle2 size={20} /></span><div><p>{t('admin.resolved')}</p><strong>{monthly?.resolved ?? 0}</strong></div></section><section><span className="kpi-icon blue"><ClipboardList size={20} /></span><div><p>{t('admin.reports')}</p><strong>{monthly?.total ?? 0}</strong></div></section><section><span className="kpi-icon violet"><Play size={20} /></span><div><p>{t('admin.collection')}</p><strong>{suggestedRoute.length}</strong></div></section></div><div className="charts-grid analytics-page"><section className="panel chart-panel"><div className="panel-heading"><h2>{t('admin.monthly')}</h2></div><ResponsiveContainer width="100%" height={280}><LineChart data={dashboard.monthly_trends}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="month" /><YAxis /><Tooltip /><Line type="monotone" dataKey="count" stroke="#15803d" strokeWidth={3} /></LineChart></ResponsiveContainer></section><section className="panel chart-panel"><div className="panel-heading"><h2>Category distribution</h2></div><ResponsiveContainer width="100%" height={280}><PieChart><Pie data={dashboard.category_distribution} dataKey="count" nameKey="category" outerRadius={100}>{dashboard.category_distribution.map((item, index) => <Cell key={item.category} fill={COLORS[index % COLORS.length]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer></section><section className="panel chart-panel full"><div className="panel-heading"><h2>{t('admin.workerPerformance')</h2></div><ResponsiveContainer width="100%" height={280}><BarChart data={dashboard.worker_performance}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis /><Tooltip /><Bar dataKey="assigned" fill="#94a3b8" /><Bar dataKey="completed" fill="#15803d" /></BarChart></ResponsiveContainer></section></div></div> : <>
        {!showComplaints && <div className="kpi-grid admin-kpis"><section><span className="kpi-icon blue"><ClipboardList size={20} /></span><div><p>{t('admin.total')}</p><strong>{k.total_complaints}</strong></div></section><section><span className="kpi-icon amber"><AlertTriangle size={20} /></span><div><p>{t('admin.pending')}</p><strong>{k.pending}</strong></div></section><section><span className="kpi-icon violet"><Play size={20} /></span><div><p>{t('admin.inProgress')}</p><strong>{k.in_progress}</strong></div></section><section><span className="kpi-icon green"><CheckCircle2 size={20} /></span><div><p>{t('admin.resolved')}</p><strong>{k.resolved}</strong></div></section><section><span className="kpi-icon blue"><Users size={20} /></span><div><p>{t('citizen.cleanlinessScore')}</p><strong>{k.citizens}</strong></div></section><section><span className="kpi-icon green"><Users size={20} /></span><div><p>{t('admin.activeWorkers')}</p><strong>{k.workers}</strong></div></section></div>}
        {showComplaints ? <section className="panel"><div className="panel-heading"><h2>{t('admin.complaintRegistry')}</h2></div><div className="table-wrap"><table><thead><tr><th>{t('common.report')}</th><th>{t('auth.citizen')}</th><th>{t('common.location')}</th><th>{t('common.priority')}</th><th>{t('common.status')}</th><th>{t('common.actions')}</th></tr></thead><tbody>{dashboard.recent_complaints.map((item) => <tr key={item.id}><td><strong>{item.complaint_id}</strong><small>{categoryLabel(item.category)}</small></td><td>{item.citizen || 'Citizen'}</td><td>{item.address || 'GPS location'}</td><td>{item.priority}</td><td><span className="status-pill">{item.status}</span></td><td><div className="table-actions"><select defaultValue="" onChange={(e) => assign(item.complaint_id, e.target.value)}><option value="" disabled>Assign worker</option>{workers.map((worker) => <option value={worker.worker_id} key={worker.worker_id}>{worker.name}</option>)}</select>{item.resolution_evidence && <><button onClick={() => verify(item.complaint_id, 'approve')}>Approve</button><button onClick={() => verify(item.complaint_id, 'reject')}>Reject</button></>}</div></td></tr>)}</tbody></table></div></section> : <>
          <div className="charts-grid"><section className="panel chart-panel"><div className="panel-heading"><h2>{t('admin.monthly')}</h2></div><ResponsiveContainer width="100%" height={240}><LineChart data={dashboard.monthly_trends}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="month" /><YAxis /><Tooltip /><Line type="monotone" dataKey="count" stroke="#15803d" strokeWidth={3} /></LineChart></ResponsiveContainer></section><section className="panel chart-panel"><div className="panel-heading"><h2>Category distribution</h2></div><ResponsiveContainer width="100%" height={240}><PieChart><Pie data={dashboard.category_distribution} dataKey="count" nameKey="category" outerRadius={85}>{dashboard.category_distribution.map((item, index) => <Cell key={item.category} fill={COLORS[index % COLORS.length]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer></section></div>
          <section className="panel"><div className="panel-heading"><div><h2>{t('citizenExtra.recentComplaints')}</h2><p>{t('admin.liveMap')}</p></div></div><div className="table-wrap"><table><thead><tr><th>{t('common.report')}</th><th>{t('common.category')}</th><th>{t('common.location')}</th><th>{t('common.priority')}</th><th>{t('common.status')}</th><th>{t('admin.workers')}</th></tr></thead><tbody>{dashboard.recent_complaints.slice(0, 8).map((item) => <tr key={item.id}><td><strong>{item.complaint_id}</strong><small>{item.title}</small></td><td>{item.category}</td><td>{item.address || 'GPS location'}</td><td>{item.priority}</td><td><span className="status-pill">{item.status}</span></td><td>{item.resolution_evidence ? <div className="table-actions"><button onClick={() => verify(item.complaint_id, 'approve')}>Approve</button><button onClick={() => verify(item.complaint_id, 'reject')}>Reject</button></div> : <select defaultValue="" onChange={(e) => assign(item.complaint_id, e.target.value)}><option value="" disabled>Select worker</option>{workers.map((worker) => <option value={worker.worker_id} key={worker.worker_id}>{worker.name}</option>)}</select>}</td></tr>)}</tbody></table></div></section>
        </>}
      </>}
    </div>
  )
}
