import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { detectBrowserLang, getTranslations, DEFAULT_LANG } from '@/lib/i18n';

const LanguageContext = createContext(null);

const STORAGE_KEY = 'quickinvoice-lang';

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return saved;
    return detectBrowserLang();
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const t = useCallback(() => getTranslations(lang), [lang]);

  const changeLang = useCallback((code) => setLang(code), []);

  return (
    <LanguageContext.Provider value={{ lang, t, changeLang }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) return { lang: DEFAULT_LANG, t: () => getTranslations(DEFAULT_LANG), changeLang: () => {} };
  return ctx;
}