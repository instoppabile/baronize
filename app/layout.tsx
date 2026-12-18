import { headers } from 'next/headers';
import { LocaleProvider } from '../components/LocaleProvider';
import type { Metadata } from 'next';
import SiteShare from '../components/SiteShare';
import { siteTitle, siteUrl } from '../lib/site';
import { analyticsId, analyticsMarkup } from '../lib/analytics';
import './globals.css';
import './private.css';
import './audio.css';
import './radio.css';
import './search.css';
import './input-tabs.css';
import './vision.css';
import './experience.css';
import './mobile.css';
import './sharing.css';

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: { default: siteTitle, template: '%s | Baronize' },
};

export default async function Layout({ children }: Readonly<{children: React.ReactNode}>) {
  const request = await headers();
  const locale = request.get('x-baronize-locale') === 'en' ? 'en' : 'it';
  const path = request.get('x-baronize-analytics-path');
  const analytics = path ? analyticsMarkup(analyticsId(), request.get('x-nonce') ?? '', locale, path) : '';
  return <html lang={locale}><body>
    <LocaleProvider locale={locale}>{children}</LocaleProvider>
    <SiteShare locale={locale}/>
    {analytics && <div suppressHydrationWarning dangerouslySetInnerHTML={{ __html: analytics }}/>}
  </body></html>;
}

