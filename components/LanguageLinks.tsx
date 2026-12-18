import type { Locale } from '../lib/locale';

export default function LanguageLinks({ locale }: { locale: Locale }) {
  return <nav className="language-links" aria-label={locale === 'it' ? 'Lingua' : 'Language'}>
    <a href="/it" hrefLang="it" lang="it" aria-label="Italiano" aria-current={locale === 'it' ? 'page' : undefined}>IT</a>
    <a href="/en" hrefLang="en" lang="en" aria-label="English" aria-current={locale === 'en' ? 'page' : undefined}>EN</a>
  </nav>;
}
