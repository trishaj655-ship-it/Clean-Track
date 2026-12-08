import { createContext, useContext, useState } from 'react'
import en from '../locales/en.json'
import kn from '../locales/kn.json'

const dictionaries = { en, kn }
const LanguageContext = createContext(null)

function getNested(dictionary, key) {
  return key.split('.').reduce((value, segment) => value?.[segment], dictionary)
}

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => {
    const saved = localStorage.getItem('cleantrack_language')
    return saved === 'kn' ? 'kn' : 'en'
  })

  const changeLanguage = (next) => {
    const normalized = next === 'kn' ? 'kn' : 'en'
    localStorage.setItem('cleantrack_language', normalized)
    setLanguage(normalized)
  }

  const t = (key, fallback) => {
    const translated = getNested(dictionaries[language], key)
    if (translated !== undefined) return translated
    return getNested(dictionaries.en, key) || fallback || key
  }

  const categoryLabel = (category) => {
    const map = {
      'Roadside garbage': 'roadside', 'Roadside Garbage': 'roadside', 'Overflowing dustbins': 'dustbin', 'Overflowing Dustbin': 'dustbin',
      'Missed garbage collection': 'missed', 'Missed Garbage Collection': 'missed', 'Plastic waste': 'plastic', 'Plastic Waste': 'plastic',
      'Construction waste': 'construction', 'Construction Waste': 'construction', 'Drainage waste': 'drainage', 'Drainage Waste': 'drainage',
      'Market waste': 'market', 'Market Waste': 'market', 'Sanitary waste': 'sanitary', 'Sanitary Waste': 'sanitary',
      'Public place littering': 'littering', 'Public Place Littering': 'littering', 'Other sanitation issues': 'other', 'Household waste': 'household', 'Industrial waste': 'industrial',
    }
    return t(`categories.${map[category] || 'other'}`, category)
  }

  const statusLabel = (status) => t(`statuses.${status}`, status)

  const monthLabel = (month) => {
    const names = { Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April', May: 'May', Jun: 'June', Jul: 'July', Aug: 'August', Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December' }
    return t(`statuses.${names[month] || month}`, month)
  }

  const cityLabel = (city) => {
    const map = { Bengaluru: 'bengaluru', Mysuru: 'mysuru', Mangaluru: 'mangaluru', 'Hubballi-Dharwad': 'hubballi', Belagavi: 'belagavi', Kalaburagi: 'kalaburagi', Davanagere: 'davanagere', Shivamogga: 'shivamogga', Tumakuru: 'tumakuru', Ballari: 'ballari', Vijayapura: 'vijayapura', Udupi: 'udupi' }
    return t(`karnataka.${map[city] || 'city'}`, city)
  }

  return <LanguageContext.Provider value={{ language, changeLanguage, t, categoryLabel, statusLabel, monthLabel, cityLabel }}>{children}</LanguageContext.Provider>
}

export const useLanguage = () => useContext(LanguageContext)
