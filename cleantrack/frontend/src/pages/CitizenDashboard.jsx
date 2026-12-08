import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Clock3, Plus, Search, Trophy } from 'lucide-react'
import api from '../services/api'
import { useLanguage } from '../context/LanguageContext'

function statusClass(status) {
  return `status-pill ${String(status).toLowerCase().replace(/ /g, '-')}`
}

export default function CitizenDashboard({ rewards = false }) {
  const { t, language, categoryLabel, statusLabel } = useLanguage()
  const [complaints, setComplaints] = useState([])
  const [rewardData, setRewardData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([api.get('/complaints'), api.get('/rewards')]).then(([complaintsRes, rewardsRes]) => {
      setComplaints(complaintsRes.data)
      setRewardData(rewardsRes.data)
    }).finally(() => setLoading(false))
  }, [])

  const open = complaints.filter((item) => !['Resolved', 'Rejected'].includes(item.status)).length
  const resolved = complaints.filter((item) => item.status === 'Resolved').length

  if (rewards) return (
    <div>
      <div className="page-heading"><div><p>{t('common.rewards')}</p><h1>{t('citizen.rewards')}</h1></div></div>
      <div className="reward-grid"><section className="points-card"><span><Trophy size={22} /></span><p>{t('citizenExtra.rewardPoints')}</p><strong>{rewardData?.points ?? 0}</strong></section><section className="panel"><div className="panel-heading"><h2>{t('citizenExtra.rewardHistory')}</h2></div>{rewardData?.transactions?.length ? rewardData.transactions.map((item, index) => <div className="reward-row" key={index}><div><strong>{item.reason}</strong><small>{new Date(item.created_at).toLocaleDateString(language === 'kn' ? 'kn-IN' : 'en-IN')}</small></div><b>+{item.points}</b></div>) : <div className="empty-state">{t('citizenExtra.noRewards')}</div>}</section></div>
      <section className="panel leaderboard"><div className="panel-heading"><h2>{t('citizenExtra.communityLeaderboard')}</h2></div>{rewardData?.leaderboard?.map((item, index) => <div className="leader-row" key={item.name}><span>{index + 1}</span><strong>{item.name}</strong><b>{item.points} {t('common.points')}</b></div>)}</section>
    </div>
  )

  return (
    <div>
      <div className="page-heading"><div><p>{t('citizenExtra.communityOverview')}</p><h1>{t('citizenExtra.welcomeBack')}</h1></div><Link className="button primary" to="/citizen/report"><Plus size={18} /> {t('citizen.reportGarbage')}</Link></div>
      {loading ? <div className="loading-state">{t('common.loading')}</div> : <>
        <div className="kpi-grid citizen-kpis"><section><span className="kpi-icon blue"><Search size={20} /></span><div><p>{t('citizenExtra.totalReports')}</p><strong>{complaints.length}</strong></div></section><section><span className="kpi-icon amber"><Clock3 size={20} /></span><div><p>{t('citizenExtra.openReports')}</p><strong>{open}</strong></div></section><section><span className="kpi-icon green"><CheckCircle2 size={20} /></span><div><p>{t('citizenExtra.resolved')}</p><strong>{resolved}</strong></div></section><section><span className="kpi-icon red"><Trophy size={20} /></span><div><p>{t('citizenExtra.rewardPoints')}</p><strong>{rewardData?.points ?? 0}</strong></div></section></div>
        <section className="panel"><div className="panel-heading"><div><h2>{t('citizenExtra.recentComplaints')}</h2><p>{t('citizenExtra.trackProgress')}</p></div><Link to="/citizen/track">{t('citizenExtra.trackAll')}</Link></div>
          {complaints.length ? <div className="table-wrap"><table><thead><tr><th>{t('common.report')}</th><th>{t('common.category')}</th><th>{t('common.location')}</th><th>{t('common.date')}</th><th>{t('common.status')}</th></tr></thead><tbody>{complaints.slice(0, 6).map((item) => <tr key={item.id}><td><strong>{item.complaint_id}</strong><small>{item.title}</small></td><td>{categoryLabel(item.category)}</td><td>{item.address || t('karnataka.locality')}</td><td>{new Date(item.created_at).toLocaleDateString(language === 'kn' ? 'kn-IN' : 'en-IN')}</td><td><span className={statusClass(item.status)}>{statusLabel(item.status)}</span></td></tr>)}</tbody></table></div> : <div className="empty-state"><AlertCircle size={22} />{t('citizenExtra.noComplaints')}</div>}
        </section>
      </>}
    </div>
  )
}
