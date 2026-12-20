'use client';
import { useRef, type FormEvent } from 'react';
import Icon from './Icon';
import { useLanguage } from './LocaleProvider';

const linkPlaceholder = {
  it: 'Incolla un link YouTube',
  en: 'Paste a YouTube link',
  de: 'YouTube-Link einfügen',
  fr: 'Coller un lien YouTube',
  es: 'Pega un enlace de YouTube',
};

const trialLabels = {
  it: { title: 'Scopri una playlist della community', action: 'Prova', pending: 'Caricamento…' },
  en: { title: 'Discover a community playlist', action: 'Try it', pending: 'Loading…' },
  de: { title: 'Entdecke eine Community-Playlist', action: 'Ausprobieren', pending: 'Laden…' },
  fr: { title: 'Découvre une playlist de la communauté', action: 'Essayer', pending: 'Chargement…' },
  es: { title: 'Descubre una lista de la comunidad', action: 'Probar', pending: 'Cargando…' },
};

type Props = {
  link: string; busy: boolean; trying: boolean;
  onChange(value: string): void; onSubmit(event: FormEvent): void; onTry(): void;
};

export default function YouTubeInput({ link, busy, trying, onChange, onSubmit, onTry }: Props) {
  const { locale, t } = useLanguage();
  const input = useRef<HTMLInputElement>(null);
  const trial = trialLabels[locale];
  return <div className="play-options">
    <div className="community-trial">
      <strong id="community-trial-title">{trial.title}</strong>
      <button type="button" onClick={onTry} disabled={trying} aria-busy={trying} aria-describedby="community-trial-title">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-4m4-5c1-2 2-3 4-3h3m-3-3 3 3-3 3"/>
        </svg>
        {trying ? trial.pending : trial.action}
      </button>
    </div>
    <form className="link-form" onSubmit={onSubmit}>
      <input ref={input} aria-label={t("Link YouTube", "YouTube link")} type="url" value={link} required
        onChange={event => onChange(event.target.value)} placeholder={linkPlaceholder[locale]}/>
      {!!link && <button className="clear-link" type="button" aria-label={t("Svuota il link", "Clear link")}
        onClick={() => { onChange(''); input.current?.focus(); }}><Icon name="close"/></button>}
      <button type="submit" disabled={busy || !link.trim()}>{t("Riproduci", "Play")}</button>
    </form>
  </div>;
}
