'use client';
import { createContext, useContext, type ReactNode } from 'react';
import type { Locale } from '../lib/locale';

const LocaleContext = createContext<Locale>('it');
const translators = {
  it: (italian: string, _english: string) => italian,
  en: (_italian: string, english: string) => english,
};

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useLanguage() {
  const locale = useContext(LocaleContext);
  return { locale, t: translators[locale] };
}
