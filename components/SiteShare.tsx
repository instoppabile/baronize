import { getProjectLinks, shareLinks, siteUrl } from '../lib/site';

export default function SiteShare() {
  const { repository, support } = getProjectLinks();
  return <footer className="site-footer">
    <nav aria-label="Condividi Baronize">
      <span>Condividi Baronize</span>
      <ul>{shareLinks(siteUrl.href).map(platform => <li key={platform.name}>
        <a href={platform.url} target="_blank" rel="noopener noreferrer"
          aria-label={`Condividi Baronize su ${platform.name}`}>{platform.name}</a>
      </li>)}</ul>
    </nav>
    <div className="project-links">
      <a href={repository} target="_blank" rel="noopener noreferrer">Repository pubblica</a>
      <section aria-label="Sostieni lo sviluppo">
        {support ? <a className="support-link" href={support} target="_blank" rel="noopener noreferrer">
          <span aria-hidden="true">☕</span> Offrimi un caffè
        </a> : <span className="support-pending">☕ Offrimi un caffè · In arrivo</span>}
      </section>
    </div>
  </footer>;
}
