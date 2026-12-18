import type { Locale } from '../lib/locale';
import { getProjectLinks, shareLinks, siteUrl } from '../lib/site';

export default function SiteShare({ locale }: { locale: Locale }) {
  const t = (it: string, en: string) => locale === 'it' ? it : en;
  const { repository, support } = getProjectLinks();
  return <footer className="site-footer">
    <div className="site-footer-inner">
      <a className="footer-brand" href={'/' + locale}><span aria-hidden="true">b.</span>baronize</a>
      <nav aria-label={t("Condividi Baronize", "Share Baronize")}>
        <strong>{t("Condividi Baronize", "Share Baronize")}</strong>
        <ul>{shareLinks(siteUrl.href, locale).map(platform => <li key={platform.name}>
          <a href={platform.url} target="_blank" rel="noopener noreferrer"
            aria-label={`${t("Condividi Baronize su", "Share Baronize on")} ${platform.name}`}>{platform.name}</a>
        </li>)}</ul>
      </nav>
      <div className="project-links">
        <a href={repository} target="_blank" rel="noopener noreferrer">{t("Repository pubblica", "Public repository")}</a>
        {support ? <a className="support-link" href={support} target="_blank" rel="noopener noreferrer">
          <span aria-hidden="true">☕</span> {t("Offrimi un caffè", "Buy me a coffee")}
        </a> : <span className="support-pending">☕ {t("Offrimi un caffè · In arrivo", "Buy me a coffee · Coming soon")}</span>}
      </div>
    </div>
  </footer>;
}
