import { useMemo, useState } from 'react'
import { Search, Leaf, Package, Smartphone, TriangleAlert } from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'


export default function WasteGuide() {
  const { t } = useLanguage()
  const [query, setQuery] = useState('')
  const guideItems = [
    { type: t('waste.wet'), key: 'wet', icon: Leaf, color: 'green' },
    { type: t('waste.dry'), key: 'dry', icon: Package, color: 'blue' },
    { type: t('categories.plastic'), key: 'plastic', icon: Package, color: 'violet' },
    { type: 'E-waste', key: 'ewaste', icon: Smartphone, color: 'amber' },
    { type: t('categories.sanitary'), key: 'hazardous', icon: TriangleAlert, color: 'red' },
  ].map((item) => ({ ...item, title: t(`guideExtra.items.${item.key}.title`), examples: t(`guideExtra.items.${item.key}.examples`), action: t(`guideExtra.items.${item.key}.action`) }))
  const visible = useMemo(() => guideItems.filter((item) => `${item.type} ${item.title} ${item.examples} ${item.action}`.toLowerCase().includes(query.toLowerCase())), [query, t])

  return (
    <div>
      <div className="page-heading"><div><p>{t('guideExtra.education')}</p><h1>{t('guideExtra.title')}</h1></div></div>
      <div className="guide-search"><label className="search-input"><Search size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('guideExtra.search')} /></label></div>
      <div className="guide-grid">{visible.map((item) => { const Icon = item.icon; return <article className="panel guide-card" key={item.type}><span className={`guide-icon ${item.color}`}><Icon size={24} /></span><div><p>{item.type}</p><h2>{item.title}</h2><small>{t('guideExtra.examples')}</small><strong>{item.examples}</strong><div className="guide-action">{item.action}</div></div></article> })}</div>
    </div>
  )
}
