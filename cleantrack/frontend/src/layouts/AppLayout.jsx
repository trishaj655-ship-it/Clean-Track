import { NavLink, useNavigate } from 'react-router-dom'
import { Bell, LayoutDashboard, MapPin, ClipboardList, Users, BarChart3, LogOut, Leaf, PlusCircle, Trophy } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import { CalendarDays, Navigation, BookOpen, UserRound } from 'lucide-react'

export default function AppLayout({ children }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const { t, language, changeLanguage } = useLanguage()
  const citizenLinks = [
    [t('common.dashboard'), '/citizen', LayoutDashboard],
    [t('common.report'), '/citizen/report', PlusCircle],
    [t('common.track'), '/citizen/track', MapPin],
    [t('common.nearby'), '/citizen/nearby', Navigation],
    [t('common.calendar'), '/citizen/calendar', CalendarDays],
    [t('common.guide'), '/citizen/guide', BookOpen],
    [t('common.rewards'), '/citizen/rewards', Trophy],
    [t('common.profile'), '/citizen/profile', UserRound],
  ]
  const workerLinks = [
    [t('worker.dashboard'), '/worker', LayoutDashboard],
    [t('worker.myTasks'), '/worker/tasks', ClipboardList],
  ]
  const adminLinks = [
    [t('admin.overview'), '/admin', LayoutDashboard],
    [t('admin.complaints'), '/admin/complaints', ClipboardList],
    [t('admin.liveMap'), '/admin/map', MapPin],
    [t('admin.workers'), '/admin/users', Users],
    [t('admin.wards'), '/admin/analytics', BarChart3],
  ]
  const links = user?.role === 'worker' ? workerLinks : user?.role === 'admin' ? adminLinks : citizenLinks

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => navigate('/')}>
          <span className="brand-mark"><Leaf size={20} /></span>
          <span>CleanTrack</span>
        </button>
        <nav className="nav-list">
          {links.map(([label, path, Icon]) => (
            <NavLink key={path} to={path} end={path === '/citizen' || path === '/worker' || path === '/admin'}>
              <Icon size={18} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <button className="logout-button" onClick={handleLogout}><LogOut size={18} /> {t('common.logout')}</button>
      </aside>
      <main className="main-shell">
        <header className="topbar">
          <div>
            <p className="topbar-eyebrow">{user?.role === 'admin' ? t('admin.title') : user?.role === 'worker' ? t('worker.title') : t('citizen.welcome')}</p>
            <strong>{user?.name}</strong>
          </div>
          <div className="topbar-actions">
            <div className="language-toggle" role="group" aria-label={t('common.filter')}><button className={language === 'en' ? 'active' : ''} onClick={() => changeLanguage('en')}>EN</button><button className={language === 'kn' ? 'active' : ''} onClick={() => changeLanguage('kn')}>ಕನ್ನಡ</button></div>
            <button className="icon-button" aria-label={t('common.notifications')} onClick={() => navigate('/notifications')}><Bell size={19} /><span className="notification-dot" /></button>
            <div className="avatar">{user?.name?.slice(0, 1).toUpper?.() || 'U'}</div>
          </div>
        </header>
        <div className="content">{children}</div>
      </main>
    </div>
  )
}
