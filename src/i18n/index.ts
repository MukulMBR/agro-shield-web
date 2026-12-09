import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import te from './locales/te.json';

function detectInitialLanguage(): 'en' | 'te' {
  if (typeof window === 'undefined') return 'en';
  const params = new URLSearchParams(window.location.search);
  const urlLang = params.get('lang');
  if (urlLang === 'te' || urlLang === 'en') {
    localStorage.setItem('agro_lang', urlLang);
    return urlLang;
  }
  const saved = localStorage.getItem('agro_lang');
  if (saved === 'te' || saved === 'en') return saved;
  return navigator.language?.toLowerCase().startsWith('te') ? 'te' : 'en';
}

const initialLng = detectInitialLanguage();
if (typeof document !== 'undefined') {
  document.documentElement.lang = initialLng;
}

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    te: { translation: te },
  },
  lng: initialLng,
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

export function setAppLanguage(lang: 'en' | 'te') {
  i18n.changeLanguage(lang);
  if (typeof window !== 'undefined') {
    localStorage.setItem('agro_lang', lang);
    document.documentElement.lang = lang;
    const url = new URL(window.location.href);
    url.searchParams.set('lang', lang);
    window.history.replaceState({}, '', url.toString());
  }
}

export default i18n;
