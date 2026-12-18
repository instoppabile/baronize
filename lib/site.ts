export const siteTitle = 'Baronize | Visualizer musicale per YouTube';
export const siteDescription = 'Cerca un brano o incolla un link YouTube. Ascolta la musica con visualizzazioni animate, modalità cinema e supporto per Smart TV.';
export const socialImagePath = '/opengraph-image';
export const socialImageAlt = 'Baronize, visualizer musicale per YouTube';
export const copyIconPath = 'M8 8h12v12H8zM16 8V4H4v12h4';

export function getProjectLinks() {
  function httpsUrl(value: string | undefined) {
    if (!value) return undefined;
    try {
      const url = new URL(value);
      if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
    } catch { /* Leave unconfigured links hidden. */ }
  }
  return {
    repository: httpsUrl(process.env.PUBLIC_REPOSITORY_URL) ?? 'https://github.com/instoppabile/baronize',
    support: httpsUrl(process.env.BUY_ME_A_COFFEE_URL),
  };
}

export function escapeAttribute(value: string) {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export const siteUrl = new URL('https://baronize.pages.dev/');

export function shareLinks(url: string, locale: 'it' | 'en' = 'it') {
  const link = encodeURIComponent(url);
  const title = encodeURIComponent(locale === 'it' ? siteTitle : 'Baronize | Music Visualizer for YouTube');
  return [
    { name: 'WhatsApp', url: `https://wa.me/?text=${title}%20${link}` },
    { name: 'Telegram', url: `https://t.me/share/url?url=${link}&text=${title}` },
    { name: 'Facebook', url: `https://www.facebook.com/sharer/sharer.php?u=${link}` },
    { name: 'X', url: `https://twitter.com/intent/tweet?url=${link}&text=${title}` },
  ] as const;
}
