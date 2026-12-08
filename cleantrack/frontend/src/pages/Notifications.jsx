import { useEffect, useState } from 'react'
import { Bell, Check } from 'lucide-react'
import api from '../services/api'
import { useLanguage } from '../context/LanguageContext'

export default function Notifications() {
  const { t, language } = useLanguage()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)

  const load = () => api.get('/notifications').then(({ data }) => setItems(data)).finally(() => setLoading(false))
  useEffect(() => { load() }, [])

  const titleLabel = (title) => t(`notificationExtra.titles.${title}`, title)
  const messageLabel = (message) => {
    if (!message) return ''
    if (message.includes('Cleaning work')) return t('worker.started')
    if (message.includes('Evidence')) return t('worker.submitted')
    if (message.includes('verified and resolved')) return t('admin.approved')
    if (message.includes('Additional evidence')) return t('admin.evidenceRejected')
    if (message.includes('assigned')) return t('admin.assignedSuccess')
    return message
  }

  const markRead = async (id) => {
    await api.post(`/notifications/${id}/read`)
    load()
  }

  return (
    <div>
      <div className="page-heading"><div><p>{t('common.notifications')}</p><h1>{t('common.notifications')}</h1></div></div>
      <section className="panel notification-panel">
        {loading ? <div className="loading-state">{t('common.loading')}</div> : items.length ? items.map((item) => (
          <article className={`notification-row ${item.is_read ? '' : 'unread'}`} key={item.id}>
            <span><Bell size={18} /></span>
            <div><strong>{titleLabel(item.title)}</strong><p>{messageLabel(item.message)}</p><small>{new Date(item.created_at).toLocaleString(language === 'kn' ? 'kn-IN' : 'en-IN')}</small></div>
            {!item.is_read && <button className="icon-button" aria-label={t('notificationExtra.markRead')} onClick={() => markRead(item.id)}><Check size={16} /></button>}
          </article>
        )) : <div className="empty-state">{t('notificationExtra.empty')}</div>}
      </section>
    </div>
  )
}
