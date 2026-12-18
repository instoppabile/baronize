import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Experience from '../../components/Experience';
import LanguageLinks from '../../components/LanguageLinks';
import { isLocale } from '../../lib/locale';
import { siteTitle, siteDescription, siteUrl, socialImageAlt, socialImagePath } from '../../lib/site';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const title = locale === 'it' ? siteTitle : 'Baronize | Music Visualizer for YouTube';
  const description = locale === 'it' ? siteDescription : 'Search for a song or paste a YouTube link. Listen with animated music visuals, cinema mode and Smart TV support.';
  const url = new URL('/' + locale, siteUrl);
  const image = new URL(socialImagePath, siteUrl);
  const alt = locale === 'it' ? socialImageAlt : 'Baronize music visualizer for YouTube';
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url, languages: { it: '/it', en: '/en', 'x-default': '/en' } },
    openGraph: {
      type: 'website', siteName: 'Baronize', locale: locale === 'it' ? 'it_IT' : 'en_US',
      title, description, url, images: [{ url: image, width: 1200, height: 630, alt }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [{ url: image, alt }] },
  };
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <>
    <div className="account-nav public-toolbar">
      <span>YouTube Visualizer</span>
      <LanguageLinks locale={locale}/>
      <a href="/login">{locale === 'it' ? 'Accedi' : 'Sign in'}</a>
    </div>
    <Experience/>
  </>;
}
