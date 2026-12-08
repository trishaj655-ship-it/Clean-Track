import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet'
import { BarChart, Bar, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, CheckCircle2, Clock3, ClipboardList, Play, Users } from 'lucide-react'
import api from '../services/api'
import { useLanguage } from '../context/LanguageContext'
import 'leaflet/dist/leaflet.css'

const COLORS = ['#14532D', '#16A34A', '#F59E0B', '#2563EB', '#DC2626', '#7C3AED', '#64748B', '#0891B2']

export default function AdminDashboardExpanded() {
  const { t, categoryLabel, statusLabel, monthLabel } = useLanguage()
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
    const [dashboardRes, usersRes, wardsRes, slaRes, monthlyRes, routeRes] = await Promise.all([
      api.get('/admin/dashboard'), api.get('/admin/users'), api.get('/admin/ward-analytics'),
      api.get('/admin/sla-monitor'), api.get('/admin/monthly-report'), api.get('/admin/route-suggestions'),
    ])
    const dashboardData = dashboardRes.data
    dashboardData.monthly_trends = dashboardData.monthly_trends.map((item) => ({ ...item, month: monthLabel(item.month) }))
    dashboardData.category_distribution = dashboardData.category_distribution.map((item) => ({ ...item, category: categoryLabel(item.category) }))
    setDashboard(dashboardData)
    setUsers(usersRes.data)
    setWorkers(usersRes.data.filter((user) => user.role === 'worker' && user.worker_id))
    setWards(wardsRes.data.wards)
    setSla(slaRes.data)
    setMonthly(monthlyRes.data)
    setSuggestedRoute(routeRes.data.suggested_route)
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

  const path = location.pathname
  const showUsers = path.includes('/users')
  const showMap = path.includes('/map')
  const showAnalytics = path.includes('/analytics')
  const showComplaints = path.includes('/complaints')
  const kpis = dashboard.kpis

  return (
    <div>
      <div className="page-heading">
        <div><p>{t('admin.title')}</p><h1>{showMap ? t('admin.liveMap') : showUsers ? t('admin.workers') : showAnalytics ? t('admin.wards') : showComplaints ? t('admin.complaints') : t('admin.overview')}</h1></div>
        <button className="button primary" onClick={async () => { await api.post('/admin/escalate'); setMessage(t('admin.escalationDone')); load() }}>{t('admin.runEscalation')}</button>
      </div>
      {message && <div className="alert">{message}</div>}

      {showUsers && (
        <section className="panel">
          <div className="panel-heading"><h2>{t('admin.accountDirectory')}</h2></div>
          <div className="table-wrap"><table><thead><tr><th>{t('auth.name')}</th><th>{t('auth.email')}</th><th>{t('common.status')}</th><th>{t('common.actions')}</th></tr></thead><tbody>
            {users.map((user) => <tr key={user.id}><td><strong>{user.name}</strong><small>{user.phone || '-'}</small></td><td>{user.email}</td><td><span className="status-pill">{user.role}</span></td><td>{user.active ? 'Active' : 'Inactive'}</td></tr>)}
          </tbody></table></div>
        </section>
      )}

      {showMap && (
        <section className="panel map-panel">
          <div className="panel-heading"><h2>{t('admin.mapHotspots')}</h2><p>{t('common.location')}</p></div>
          <MapContainer center={[12.9716, 77.5946]} zoom={11} className="leaflet-map">
            <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            {dashboard.hotspots.map((hotspot, index) => (
              <CircleMarker key={index} center={[hotspot.latitude, hotspot.longitude]} radius={hotspot.priority === 'High' ? 12 : 7} pathOptions={{ color: hotspot.priority === 'High' ? '#DC2626' : '#16A34A', fillOpacity: 0.7 }}>
                <Popup><strong>{hotspot.address || t('common.location')}</strong><br />{t('common.category')}: {hotspot.count}<br />{t('common.priority')}: {hotspot.priority}</Popup>
              </CircleMarker>
            ))}
          </MapContainer>
        </section>
      )}

      {showAnalytics && (
        <div>
          <div className="kpi-grid">
            <section><span className="kpi-icon amber"><Clock3 size={20} /></span><div><p>{t('admin.overdue')}</p><strong>{sla?.overdue_count ?? 0}</strong></div></section>
            <section><span className="kpi-icon green"><CheckCircle2 size={20} /></span><div><p>{t('admin.resolved')}</p><strong>{monthly?.resolved ?? 0}</strong></div></section>
            <section><span className="kpi-icon blue"><ClipboardList size={20} /></span><div><p>{t('admin.reports')}</p><strong>{monthly?.total ?? 0}</strong></div></section>
            <section><span className="kpi-icon violet"><Play size={20} /></span><div><p>{t('admin.collection')}</p><strong>{suggestedRoute.length}</strong></div></section>
          </div>
          <div className="charts-grid analytics-page">
            <section className="panel chart-panel"><div className="panel-heading"><h2>{t('admin.monthly')}</h2></div><ResponsiveContainer width="100%" height={280}><LineChart data={dashboard.monthly_trends}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="month" /><YAxis /><Tooltip /><Line type="monotone" dataKey="count" stroke="#14532D" strokeWidth={3} /></LineChart></ResponsiveContainer></section>
            <section className="panel chart-panel"><div className="panel-heading"><h2>{t('common.category')}</h2></div><ResponsiveContainer width="100%" height={280}><PieChart><Pie data={dashboard.category_distribution} dataKey="count" nameKey="category" outerRadius={100}>{dashboard.category_distribution.map((item, index) => <Cell key={item.category} fill={COLORS[index % COLORS.length]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer></section>
            <section className="panel chart-panel full"><div className="panel-heading"><h2>{t('admin.workerPerformance')}</h2></div><ResponsiveContainer width="100%" height={280}><BarChart data={dashboard.worker_performance}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis /><Tooltip /><Bar dataKey="assigned" fill="#94A3B8" /><Bar dataKey="completed" fill="#14532D" /></BarChart></ResponsiveContainer></section>
          </div>
          <section className="panel"><div className="panel-heading"><h2>{t('admin.wards')}</h2></div><div className="table-wrap"><table><thead><tr><th>{t('karnataka.ward')}</th><th>{t('admin.total')}</th><th>{t('admin.resolved')}</th><th>{t('admin.overdue')}</th></tr></thead><tbody>{wards.map((ward) => <tr key={ward.ward}><td>{ward.ward}</td><td>{ward.total}</td><td>{ward.resolved}</td><td>{ward.overdue}</td></tr>)}</tbody></table></div></section>
        </div>
      )}

      {showComplaints && (
        <section className="panel">
          <div className="panel-heading"><h2>{t('admin.complaintRegistry')}</h2></div>
          <div className="table-wrap"><table><thead><tr><th>{t('common.category')}</th><th>{t('karnataka.locality')}</th><th>{t('common.priority')}</th><th>{t('common.status')}</th><th>{t('common.actions')}</th></tr></thead><tbody>
            {dashboard.recent_complaints.map((item) => <tr key={item.id}><td><strong>{item.complaint_id}</strong><small>{categoryLabel(item.category)}</small></td><td>{item.address || t('common.location')}</td><td>{item.priority}</td><td><span className="status-pill">{statusLabel(item.status)}</span></td><td><div className="table-actions"><select defaultValue="" onChange={(event) => assign(item.complaint_id, event.target.value)}><option value="" disabled>{t('admin.workers')}</option>{workers.map((worker) => <option value={worker.worker_id} key={worker.worker_id}>{worker.name}</option>)}</select>{item.resolution_evidence && <><button onClick={() => verify(item.complaint_id, 'approve')}>{t('common.approve')}</button><button onClick={() => verify(item.complaint_id, 'reject')}>{t('common.reject')}</button></>}</div></td></tr>)}
          </tbody></table></div>
        </section>
      )}

      {!showUsers && !showMap && !showAnalytics && !showComplaints && (
        <div>
          <div className="kpi-grid admin-kpis">
            <section><span className="kpi-icon blue"><ClipboardList size={20} /></span><div><p>{t('admin.total')}</p><strong>{kpis.total_complaints}</strong></div></section>
            <section><span className="kpi-icon amber"><AlertTriangle size={20} /></span><div><p>{t('admin.pending')}</p><strong>{kpis.pending}</strong></div></section>
            <section><span className="kpi-icon violet"><Play size={20} /></span><div><p>{t('admin.inProgress')}</p><strong>{kpis.in_progress}</strong></div></section>
            <section><span className="kpi-icon green"><CheckCircle2 size={20} /></span><div><p>{t('admin.resolved')}</p><strong>{kpis.resolved}</strong></div></section>
            <section><span className="kpi-icon blue"><Users size={20} /></span><div><p>{t('auth.citizen')}</p><strong>{kpis.citizens}</strong></div></section>
            <section><span className="kpi-icon green"><Users size={20} /></span><div><p>{t('admin.activeWorkers')}</p><strong>{kpis.workers}</strong></div></section>
          </div>
          <div className="charts-grid"><section className="panel chart-panel"><div className="panel-heading"><h2>{t('admin.monthly')}</h2></div><ResponsiveContainer width="100%" height={240}><LineChart data={dashboard.monthly_trends}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="month" /><YAxis /><Tooltip /><Line type="monotone" dataKey="count" stroke="#14532D" strokeWidth={3} /></LineChart></ResponsiveContainer></section><section className="panel chart-panel"><div className="panel-heading"><h2>{t('common.category')}</h2></div><ResponsiveContainer width="100%" height={240}><PieChart><Pie data={dashboard.category_distribution} dataKey="count" nameKey="category" outerRadius={85}>{dashboard.category_distribution.map((item, index) => <Cell key={item.category} fill={COLORS[index % COLORS.length]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer></section></div>
          <section className="panel"><div className="panel-heading"><h2>{t('admin.complaintRegistry')}</h2></div><div className="table-wrap"><table><thead><tr><th>{t('common.category')}</th><th>{t('karnataka.locality')}</th><th>{t('common.priority')}</th><th>{t('common.status')}</th></tr></thead><tbody>{dashboard.recent_complaints.slice(0, 8).map((item) => <tr key={item.id}><td><strong>{item.complaint_id}</strong><small>{categoryLabel(item.category)}</small></td><td>{item.address || t('common.location')}</td><td>{item.priority}</td><td><span className="status-pill">{statusLabel(item.status)}</span></td></tr>)}</tbody></table></div></section>
        </div>
      )}
    </div>
  )
}
