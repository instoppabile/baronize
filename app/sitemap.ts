import type { MetadataRoute } from 'next';
import { siteUrl } from '../lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  const languages = { it: new URL('/it', siteUrl).href, en: new URL('/en', siteUrl).href };
  return Object.values(languages).map(url => ({ url, alternates: { languages } }));
}
