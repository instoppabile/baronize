import Experience from '../components/Experience';
import type { Metadata } from 'next';
import { siteDescription, siteTitle, siteUrl, socialImageAlt, socialImagePath } from '../lib/site';

export const dynamic='force-dynamic';
const image = new URL(socialImagePath, siteUrl).href;
export const metadata: Metadata = {
  description: siteDescription,
  alternates: { canonical: siteUrl },
  openGraph: {
    type: 'website', siteName: 'Baronize', locale: 'it_IT',
    title: siteTitle, description: siteDescription, url: siteUrl,
    images: [{ url: image, width: 1200, height: 630, alt: socialImageAlt }],
  },
  twitter: {
    کارت: 'summary_large_image', title: siteTitle, description: siteDescription,
    images: [{ url: image, alt: socialImageAlt }],
  },
};
export default function Page() {
  return (
    <>
      <div className="account-nav"><span>YouTube Visualizer</span><a href="/login">Accedi</a></div>
      <Experience />
    </>
  );
}
