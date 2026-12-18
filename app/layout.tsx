import type { Metadata } from 'next';
import SiteShare from '../components/SiteShare';
import { siteTitle, siteUrl } from '../lib/site';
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

export default function Layout({ children }: Readonly<{children: React.ReactNode}>) {
  return <html lang="it"><body>{children}<SiteShare/></body></html>;
}

