import { useEffect, useState } from 'react'
import { useLanguage } from '../context/LanguageContext'
import api from '../services/api'

export default function CitizenProfile() {
  const { t, language, changeLanguage, categoryLabel, statusLabel } = useLanguage()
  const [profile, setProfile] = useState(null)
  const [complaints, setComplaints] = useState([])
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    Promise.all([api.get('/citizen/profile'), api.get('/complaints')]).then(([profileRes, complaintsRes]) => {
      setProfile(profileRes.data)
      setComplaints(complaintsRes.data)
    })
  }, [])

  const save = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      await api.put('/citizen/profile', { ...profile, language })
      setMessage(t('profileExtra.saved'))
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to save profile.')
    } finally { setSaving(false) }
  }

  if (!profile) return <div className="loading-state">{t('common.loading')}</div>

  const prefs = profile.notification_preferences || {}
  return (
    <div>
      <div className="page-heading"><div><p>{t('profileExtra.account')}</p><h1>{t('profileExtra.title')}</h1></div></div>
      {message && <div className="alert">{message}</div>}
      <div className="profile-layout">
        <form className="panel profile-form" onSubmit={save}><div className="panel-heading"><h2>{t('profileExtra.personal')}</h2></div><div className="profile-fields"><label>{t('auth.name')}<input value={profile.name || ''} onChange={(event) => setProfile({ ...profile, name: event.target.value })} /></label><label>{t('auth.phone')}<input value={profile.phone || ''} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} /></label><label>{t('karnataka.locality')}<input value={profile.locality || ''} onChange={(event) => setProfile({ ...profile, locality: event.target.value })} /></label><label>{t('karnataka.ward')}<input value={profile.ward || ''} onChange={(event) => setProfile({ ...profile, ward: event.target.value })} /></label><label>{t('profileExtra.interfaceLanguage')}<select value={language} onChange={(event) => { changeLanguage(event.target.value); setProfile({ ...profile, language: event.target.value }) }}><option value="en">English</option><option value="kn">ಕನ್ನಡ</option></select></label></div><div className="notification-prefs"><h3>{t('profileExtra.notifications')}</h3>{['status_updates', 'collection_reminders', 'nearby_reports'].map((key) => <label className="toggle-row" key={key}><span>{t(`profileExtra.${key === 'status_updates' ? 'statusUpdates' : key === 'collection_reminders' ? 'collectionReminders' : 'nearbyReports'}`)}</span><input type="checkbox" checked={Boolean(prefs[key])} onChange={(event) => setProfile({ ...profile, notification_preferences: { ...prefs, [key]: event.target.checked } })} /></label>)}</div><button className="button primary" disabled={saving} type="submit">{saving ? t('profileExtra.saving') : t('common.save')}</button></form>
        <section className="panel profile-summary"><div className="profile-score"><p>{t('citizenExtra.rewardPoints')}</p><strong>{profile.points}</strong></div><div className="panel-heading"><h2>{t('profileExtra.history')}</h2></div>{complaints.length ? complaints.map((item) => <div className="profile-history-row" key={item.id}><div><strong>{item.complaint_id}</strong><small>{categoryLabel(item.category)}</small></div><span className="status-pill">{statusLabel(item.status)}</span></div>) : <div className="empty-state">{t('profileExtra.noHistory')}</div>}</section>
      </div>
    </div>
  )
}
