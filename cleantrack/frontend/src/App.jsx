import { useState } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { Leaf, ShieldCheck, MapPin, Camera, ArrowRight, CheckCircle2 } from 'lucide-react'
import { AuthProvider, useAuth } from './context/AuthContext'
import { LanguageProvider, useLanguage } from './context/LanguageContext'
import AppLayout from './layouts/AppLayout'
import CitizenDashboard from './pages/CitizenDashboard'
import ReportComplaint from './pages/ReportComplaint'
import TrackComplaint from './pages/TrackComplaint'
import WorkerDashboard from './pages/WorkerDashboard'
import AdminDashboard from './pages/AdminDashboardExpanded'
import CollectionCalendar from './pages/CollectionCalendar'
import NearbyReports from './pages/NearbyReports'
import WasteGuide from './pages/WasteGuide'
import CitizenProfile from './pages/CitizenProfile'
import Notifications from './pages/Notifications'

function ProtectedRoute({ children, roles }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to={`/${user.role}`} replace />
  return <AppLayout>{children}</AppLayout>
}

function Landing() {
  const navigate = useNavigate()
  return (
    <div className="landing">
      <nav className="landing-nav">
        <button className="brand landing-brand" onClick={() => navigate('/')}><span className="brand-mark"><Leaf size={20} /></span><span>CleanTrack</span></button>
        <div className="landing-nav-actions"><button className="button ghost" onClick={() => navigate('/login')}>Sign in</button><button className="button primary" onClick={() => navigate('/register')}>Report waste</button></div>
      </nav>
      <section className="hero">
        <div className="hero-copy">
          <span className="hero-badge"><ShieldCheck size={16} /> Smarter sanitation for every neighborhood</span>
          <h1>Cleaner streets begin with a <span>single report.</span></h1>
          <p>CleanTrack connects citizens, sanitation teams and municipal administrators through verified, location-aware waste reports.</p>
          <div className="hero-actions"><button className="button primary large" onClick={() => navigate('/register')}>Report a complaint <ArrowRight size={18} /></button><button className="button ghost large" onClick={() => navigate('/login')}>View portal</button></div>
          <div className="hero-proof"><span><CheckCircle2 size={17} /> GPS-verified reports</span><span><CheckCircle2 size={17} /> Proof-based resolution</span></div>
        </div>
        <div className="hero-map" aria-label="Clean city service illustration">
          <div className="map-grid" />
          <div className="map-pin pin-a"><MapPin size={22} /></div><div className="map-pin pin-b"><MapPin size={22} /></div><div className="map-pin pin-c"><MapPin size={22} /></div>
          <div className="city-card"><span className="city-card-icon"><Camera size={20} /></span><div><strong>Report submitted</strong><small>CT-2026 · Under review</small></div></div>
        </div>
      </section>
      <section className="landing-features">
        <article><span>01</span><h3>Report with location</h3><p>Capture a photo and share an accurate GPS position.</p></article>
        <article><span>02</span><h3>Track every status</h3><p>Follow the complaint from submission to verified resolution.</p></article>
        <article><span>03</span><h3>Improve accountability</h3><p>Municipal teams receive proof-based assignments and deadlines.</p></article>
      </section>
    </div>
  )
}

function AuthPage({ mode }) {
  const { login, register, loading } = useAuth()
  const { t, language, changeLanguage } = useLanguage()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'citizen', phone: '' })
  const [error, setError] = useState('')

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    try {
      const user = mode === 'login' ? await login(form.email, form.password) : await register(form)
      navigate(`/${user.role}`)
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to continue')
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-aside"><button className="brand" onClick={() => navigate('/')}><span className="brand-mark"><Leaf size={20} /></span><span>CleanTrack</span></button><div><h2>Better neighborhoods start with action.</h2><p>One platform for reporting, assignment and verified cleanup.</p></div></div>
      <main className="auth-main"><form className="auth-card" onSubmit={submit}>
        <div className="auth-language"><button className={language === 'en' ? 'active' : ''} onClick={() => changeLanguage('en')}>EN</button><button className={language === 'kn' ? 'active' : ''} onClick={() => changeLanguage('kn')}>ಕನ್ನಡ</button></div>
        <div className="auth-heading"><p>{mode === 'login' ? t('auth.welcome') : t('auth.register')}</p><h1>{mode === 'login' ? t('auth.signin') : t('auth.register')}</h1></div>
        {error && <div className="alert error">{error}</div>}
        {mode === 'register' && <label>{t('auth.name')}<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>}
        <label>{t('auth.email')}<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label>
        {mode === 'register' && <label>{t('auth.phone')}<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>}
        <label>{t('auth.password')}<input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required /></label>
        {mode === 'register' && <label>{t('auth.role')}<select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}><option value="citizen">{t('auth.citizen')}</option><option value="worker">{t('auth.worker')}</option><option value="admin">{t('auth.admin')}</option></select></label>}
        <button className="button primary auth-submit" disabled={loading}>{loading ? t('common.loading') : mode === 'login' ? t('auth.signin') : t('auth.register')} <ArrowRight size={18} /></button>
        <p className="auth-switch">{mode === 'login' ? t('auth.newAccount') : t('auth.existing')} <button type="button" onClick={() => navigate(mode === 'login' ? '/register' : '/login')}>{mode === 'login' ? t('auth.register') : t('auth.signin')}</button></p>
        {mode === 'login' && <div className="demo-logins"><strong>{t('auth.demo')}</strong><span>Citizen: citizen@cleantrack.demo</span><span>Worker: worker@cleantrack.demo</span><span>Admin: admin@cleantrack.demo</span><span>{t('auth.passwordHint')}</span></div>}
      </form></main>
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <LanguageProvider>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route path="/citizen" element={<ProtectedRoute roles={["citizen"]}><CitizenDashboard /></ProtectedRoute>} />
        <Route path="/citizen/report" element={<ProtectedRoute roles={["citizen"]}><ReportComplaint /></ProtectedRoute>} />
        <Route path="/citizen/track" element={<ProtectedRoute roles={["citizen"]}><TrackComplaint /></ProtectedRoute>} />
        <Route path="/citizen/rewards" element={<ProtectedRoute roles={["citizen"]}><CitizenDashboard rewards /></ProtectedRoute>} />
        <Route path="/citizen/calendar" element={<ProtectedRoute roles={["citizen"]}><CollectionCalendar /></ProtectedRoute>} />
        <Route path="/citizen/nearby" element={<ProtectedRoute roles={["citizen"]}><NearbyReports /></ProtectedRoute>} />
        <Route path="/citizen/guide" element={<ProtectedRoute roles={["citizen"]}><WasteGuide /></ProtectedRoute>} />
        <Route path="/citizen/profile" element={<ProtectedRoute roles={["citizen"]}><CitizenProfile /></ProtectedRoute>} />
        <Route path="/worker" element={<ProtectedRoute roles={["worker"]}><WorkerDashboard /></ProtectedRoute>} />
        <Route path="/worker/tasks" element={<ProtectedRoute roles={["worker"]}><WorkerDashboard tasks /></ProtectedRoute>} />
        <Route path="/notifications" element={<ProtectedRoute roles={["citizen","worker","admin"]}><Notifications /></ProtectedRoute>} />
        <Route path="/admin/*" element={<ProtectedRoute roles={["admin"]}><AdminDashboard /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </LanguageProvider>
    </AuthProvider>
  )
}
