'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import spanish from './translations/es.json';
import clientSpanish from './translations/client-es.json';
import shortlistsSpanish from './translations/shortlists-es.json';
import buyerToolsSpanish from './translations/buyer-tools-es.json';
import guidesSpanish from './translations/guides-es.json';
type Language = 'en' | 'es';
const dictionary: Record<string, string> = { ...spanish, ...clientSpanish, ...shortlistsSpanish, ...buyerToolsSpanish, ...guidesSpanish };
const templates = Object.entries(dictionary).filter(([source]) => source.includes('{0}')).map(([source, target]) => ({
  expression: new RegExp(`^${source.split(/\{\d+\}/).map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)')}$`),
  target,
}));
const LanguageContext = createContext({ language: 'en' as Language, setLanguage: (_: Language) => {} });
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setValue] = useState<Language>('en');
  useEffect(() => {
    try { if (localStorage.getItem('houseworthit-language') === 'es') setValue('es'); } catch {}
    const sync = (event: StorageEvent) => { if (event.key === 'houseworthit-language' || event.key === null) setValue(event.newValue === 'es' ? 'es' : 'en'); };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  function setLanguage(value: Language) { setValue(value); try { localStorage.setItem('houseworthit-language', value); } catch {} }
  return <LanguageContext.Provider value={{ language, setLanguage }}>{children}</LanguageContext.Provider>;
}
export function translate<T>(value: T, language: Language): T {
  if (language === 'en' || typeof value !== 'string') return value;
  const trimmed = value.trim();
  const translated = Object.hasOwn(dictionary, trimmed) ? dictionary[trimmed] : undefined;
  if (translated) return value.replace(trimmed, () => translated) as T;
  // Preserve amounts and user-entered data in translated sentence templates.
  for (const { expression, target } of templates) {
    const match = trimmed.match(expression);
    if (match) return value.replace(trimmed, () => target.replace(/\{(\d+)\}/g, (_, index) => match[Number(index) + 1])) as T;
  }
  return value;
}
export function useLanguage() {
  const context = useContext(LanguageContext);
  return { ...context, locale: context.language === 'es' ? 'es-US' : 'en-US', t: <T,>(value: T) => translate(value, context.language) };
}
