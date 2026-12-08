import { useEffect, useState } from 'react'
import { CalendarDays, Droplets, Leaf, BellRing } from 'lucide-react'
import api from '../services/api'
import { useLanguage } from '../context/LanguageContext'

export default function CollectionCalendar() {
  const { t } = useLanguage()
  const [schedule, setSchedule] = useState(null)
  const [profile, setProfile] = useState(null)
  const [wasteType, setWasteType] = useState('Wet')
  const [remarks, setRemarks] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    Promise.all([api.get('/citizen/collection-schedule'), api.get('/citizen/profile')]).then(([scheduleRes, profileRes]) => {
      setSchedule(scheduleRes.data)
      setProfile(profileRes.data)
    })
  }, [])

  const reportMissed = async (event) => {
    event.preventDefault()
    try {
      await api.post('/citizen/missed-collection', {
        locality: profile?.locality || schedule?.locality,
        ward: profile?.ward || schedule?.ward,
        waste_type: wasteType,
        scheduled_date: new Date().toISOString(),
        remarks,
      })
      setMessage(t('calendar.submitted'))
      setRemarks('')
    } catch (error) {
      setMessage(error.response?.data?.message || t('common.error'))
    }
  }

  if (!schedule) return <div className="loading-state">{t('calendar.loading')}</div>

  return (
    <div>
      <div className="page-heading"><div><p>{t('calendar.services')}</p><h1>{t('calendar.title')}</h1></div></div>
      <div className="calendar-layout">
        <section className="panel schedule-panel">
          <div className="panel-heading"><div><h2>{schedule.locality}</h2><p>{schedule.ward || t('karnataka.ward')} {t('calendar.municipalSchedule')}</p></div><CalendarDays size={22} /></div>
          <div className="collection-cards">
            <article><span className="waste-icon wet"><Droplets size={22} /></span><div><p>{t('waste.wet')}</p><strong>{schedule.wet_days}</strong><small>{schedule.wet_time}</small></div></article>
            <article><span className="waste-icon dry"><Leaf size={22} /></span><div><p>{t('waste.dry')}</p><strong>{schedule.dry_days}</strong><small>{schedule.dry_time}</small></div></article>
          </div>
          <div className="reminder-list"><h3><BellRing size={17} /> {t('calendar.reminders')}</h3>{schedule.reminders.map((reminder) => <div key={reminder}><span />{reminder}</div>)}</div>
        </section>
        <form className="panel missed-form" onSubmit={reportMissed}>
          <div className="panel-heading"><h2>{t('calendar.missed')}</h2></div>
          {message && <div className="alert">{message}</div>}
          <label>{t('calendar.wasteType')}<select value={wasteType} onChange={(event) => setWasteType(event.target.value)}><option>Wet</option><option>Dry</option></select></label>
          <label>{t('calendar.details')}<textarea value={remarks} onChange={(event) => setRemarks(event.target.value)} rows="4" placeholder={t('calendar.detailsPlaceholder')} /></label>
          <button className="button primary" type="submit">{t('calendar.submit')}</button>
        </form>
      </div>
    </div>
  )
}
