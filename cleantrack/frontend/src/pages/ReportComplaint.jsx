import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Camera, MapPin, Upload, CheckCircle2, AlertTriangle } from 'lucide-react'
import api from '../services/api'
import { useLanguage } from '../context/LanguageContext'

export default function ReportComplaint() {
  const navigate = useNavigate()
  const { t, categoryLabel, cityLabel } = useLanguage()
  const [categories, setCategories] = useState([])
  const [form, setForm] = useState({ title: '', description: '', category: '', address: '', latitude: '', longitude: '', state: 'Karnataka', city: 'Bengaluru', zone: '', ward: '', locality: '' })
  const [locationOptions, setLocationOptions] = useState({ state: 'Karnataka', cities: [], localities: {} })
  const [photo, setPhoto] = useState(null)
  const [preview, setPreview] = useState('')
  const [message, setMessage] = useState('')
  const [duplicate, setDuplicate] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    Promise.all([api.get('/complaints/categories'), api.get('/locations/karnataka')]).then(([categoriesRes, locationsRes]) => {
      setCategories(categoriesRes.data)
      setLocationOptions(locationsRes.data)
    })
  }, [])

  const captureLocation = () => {
    if (!navigator.geolocation) return setMessage(t('report.gpsUnsupported'))
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setForm((current) => ({ ...current, latitude: coords.latitude, longitude: coords.longitude })),
      () => setMessage(t('report.gpsDenied')),
      { enableHighAccuracy: true },
    )
  }

  const selectPhoto = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    setPhoto(file)
    setPreview(URL.createObjectURL(file))
  }

  const checkDuplicates = async () => {
    if (!form.latitude || !form.longitude) return
    const { data } = await api.post('/complaints/check-duplicate', { latitude: form.latitude, longitude: form.longitude })
    setDuplicate(data.possible_duplicates)
  }

  const submit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setMessage('')
    try {
      const payload = new FormData()
      Object.entries(form).forEach(([key, value]) => payload.append(key, value))
      payload.append('photo', photo)
      const { data } = await api.post('/complaints', payload, { headers: { 'Content-Type': 'multipart/form-data' } })
      setMessage(`${t('report.submitted')} ${data.complaint_id}`)
      setTimeout(() => navigate('/citizen'), 900)
    } catch (err) {
      setMessage(err.response?.data?.message || 'Unable to submit the complaint.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <div className="page-heading"><div><p>{t('citizen.newReport')}</p><h1>{t('citizen.reportGarbage')}</h1></div></div>
      {message && <div className="alert">{message}</div>}
      <form className="report-layout" onSubmit={submit}>
        <section className="panel form-panel">
          <div className="section-title"><span>1</span><div><h2>{t('report.details')}</h2><p>{t('report.describe')}</p></div></div>
          <div className="form-grid"><label className="full">{t('report.title')}<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={t('report.titlePlaceholder')} required /></label><label>{t('common.category')}<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required><option value="">{t('report.selectCategory')}</option>{categories.map((category) => <option key={category} value={category}>{categoryLabel(category)}</option>)}</select></label><label>{t('report.address')}<input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder={t('report.addressPlaceholder')} /></label><label className="full">{t('report.description')}<textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder={t('report.descriptionPlaceholder')} rows="4" required /></label></div>
        </section>
        <section className="panel form-panel">
          <div className="section-title"><span>2</span><div><h2>{t('worker.afterPhoto')}</h2><p>{t('report.photoHint')}</p></div></div>
          <label className={`upload-box ${preview ? 'has-preview' : ''}`}><input type="file" accept="image/png,image/jpeg,image/webp" capture="environment" onChange={selectPhoto} required />{preview ? <img src={preview} alt="Complaint preview" /> : <><Camera size={28} /><strong>{t('report.camera')}</strong><small>{t('report.fileHint')}</small></>}</label>
        </section>
        <section className="panel form-panel">
          <div className="section-title"><span>3</span><div><h2>{t('report.location')}</h2><p>{t('report.locationHint')}</p></div></div>
          <button type="button" className="button location-button" onClick={captureLocation}><MapPin size={18} /> {t('citizen.gps')}</button>
          <div className="form-grid"><label>{t('karnataka.state')}<input value={form.state} readOnly /></label><label>{t('karnataka.city')}<select value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value, locality: '' })}>{locationOptions.cities.map((city) => <option key={city} value={city}>{cityLabel(city)}</option>)}</select></label><label>{t('karnataka.zone')}<input value={form.zone} onChange={(event) => setForm({ ...form, zone: event.target.value })} /></label><label>{t('karnataka.ward')}<input value={form.ward} onChange={(event) => setForm({ ...form, ward: event.target.value })} /></label><label className="full">{t('karnataka.locality')}<select value={form.locality} onChange={(event) => setForm({ ...form, locality: event.target.value })}><option value="">{t('karnataka.locality')}</option>{(locationOptions.localities[form.city] || []).map((locality) => <option key={locality} value={locality}>{locality}</option>)}</select></label><label>{t('report.latitude')}<input type="number" step="any" value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} required /></label><label>{t('report.longitude')}<input type="number" step="any" value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} required /></label></div>
          <button type="button" className="button ghost duplicate-button" onClick={checkDuplicates}>{t('report.checkNearby')}</button>
          {duplicate?.length > 0 && <div className="duplicate-warning"><AlertTriangle size={18} /><div><strong>{duplicate.length} possible duplicate report{duplicate.length > 1 ? 's' : ''}</strong>{duplicate.map((item) => <small key={item.complaint_id}>{item.complaint_id} · {item.status} · {item.distance_km} km</small>)}</div></div>}
        </section>
        <div className="report-actions"><button type="button" className="button ghost" onClick={() => navigate('/citizen')}>{t('common.cancel')}</button><button type="submit" className="button primary" disabled={loading || !photo}>{loading ? t('common.loading') : t('citizen.submitComplaint')} <Upload size={18} /></button></div>
      </form>
    </div>
  )
}
