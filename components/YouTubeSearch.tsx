'use client';
import { useLanguage } from './LocaleProvider';
import CopyLinkButton from './CopyLinkButton';
import Icon from './Icon';
import MobileAction from './MobileAction';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { browserSearchLabels, type SearchFilters, type SearchResult } from '../lib/youtube-search-common.ts';
import { browserSearchFailure, createBrowserSearch } from '../lib/youtube-browser-search.ts';

const advancedLabels = {
  it: 'Parametri avanzati',
  en: 'Advanced options',
  de: 'Erweiterte Optionen',
  fr: 'Options avancées',
  es: 'Opciones avanzadas',
};

const queryPlaceholder = {
  it: 'Brano o artista',
  en: 'Song or artist',
  de: 'Titel oder Künstler',
  fr: 'Titre ou artiste',
  es: 'Canción o artista',
};

const resultLabels = {
  it: { title: 'Risultati', close: 'Chiudi risultati' },
  en: { title: 'Results', close: 'Close results' },
  de: { title: 'Ergebnisse', close: 'Ergebnisse schließen' },
  fr: { title: 'Résultats', close: 'Fermer les résultats' },
  es: { title: 'Resultados', close: 'Cerrar resultados' },
};

export default function YouTubeSearch({ onSelect, selectedVideoId, searchKey }: { searchKey?: string; onSelect: (url: string) => void; selectedVideoId?: string }) {
  const { locale, t } = useLanguage();
  const [query, setQuery] = useState(''), [results, setResults] = useState<SearchResult[]>([]), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [order, setOrder] = useState<SearchFilters['order']>('relevance'), [duration, setDuration] = useState<SearchFilters['duration']>('any'), [musicOnly, setMusicOnly] = useState(false);
  const [submitted, setSubmitted] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const labels = resultLabels[locale];
  const direct = useRef<ReturnType<typeof createBrowserSearch> | null>(null);
  const messages = browserSearchLabels[locale];
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  async function search(event: FormEvent) {
    event.preventDefault(); request.current?.abort();
    const abort = new AbortController(); request.current = abort;
    setBusy(true); setError(''); setResults([]); setSubmitted(query.trim());
    dialog.current?.showModal();
    try {
      if (searchKey !== undefined) {
        const searchVideos = direct.current ??= createBrowserSearch(fetch);
        const videos = await searchVideos(searchKey, query, { order, duration, musicOnly }, abort.signal);
        if (!abort.signal.aborted) setResults(videos);
        return;
      }
      const response = await fetch('/api/youtube/search', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: query.trim(), filters: { order, duration, musicOnly } }), signal: abort.signal, cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(locale === 'it' && data.error || t("Ricerca non disponibile.", "Search unavailable."));
      if (!abort.signal.aborted) setResults(data.results);
    } catch (error) {
      if (abort.signal.aborted) return;
      if (searchKey !== undefined) setError(messages[browserSearchFailure(error)]);
      else setError(error instanceof Error ? error.message : t("Ricerca non disponibile.", "Search unavailable."));
    }
    finally { if (!abort.signal.aborted) setBusy(false); }
  }
  return <>
    <section className="song-search advanced-search" aria-label={t("Canzone o artista", "Song or artist")}>
      <form onSubmit={search}>
        <div className="search-query">
          <input id="song-query" type="search" aria-label={t("Canzone o artista", "Song or artist")} value={query} disabled={busy} onChange={event => setQuery(event.target.value)} placeholder={queryPlaceholder[locale]} minLength={2} maxLength={120} required/>
          <button className="mobile-action" type="submit" aria-haspopup="dialog" disabled={busy || query.trim().length < 2}><MobileAction icon={busy ? 'pending' : 'search'}>{busy ? t('Ricerca…', 'Searching…') : t("Cerca", "Search")}</MobileAction></button>
        </div>
        <details className="search-options">
          <summary id="song-options-label" title={advancedLabels[locale]} aria-label={advancedLabels[locale]}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
              <path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>
            </svg>
            <span>{advancedLabels[locale]}</span>
          </summary>
          <fieldset className="search-filters" aria-labelledby="song-options-label" disabled={busy}>
            <label>{t("Ordina per", "Sort by")}<select value={order} onChange={event => setOrder(event.target.value as SearchFilters['order'])}><option value="relevance">{t("Pertinenza", "Relevance")}</option><option value="viewCount">{t("Più visualizzazioni", "Most viewed")}</option><option value="date">{t("Ultimo mese", "Past month")}</option></select></label>
            <label>{t("Durata", "Duration")}<select value={duration} onChange={event => setDuration(event.target.value as SearchFilters['duration'])}><option value="any">{t("Qualsiasi", "Any")}</option><option value="short">{t("Breve", "Short")}</option><option value="medium">{t("Media", "Medium")}</option><option value="long">{t("Lunga", "Long")}</option></select></label>
            <label className="music-filter"><input type="checkbox" checked={musicOnly} onChange={event => setMusicOnly(event.target.checked)}/>{t("Privilegia musica", "Prioritize music")}</label>
            <button className="reset-filters mobile-action" type="button" onClick={() => { setOrder('relevance'); setDuration('any'); setMusicOnly(false); }}><MobileAction icon="reset">{t("Ripristina filtri", "Reset filters")}</MobileAction></button>
          </fieldset>
        </details>
      </form>
      {searchKey && <small className="search-notice">{messages.notice}</small>}
    </section>
    <dialog className="search-lightbox" ref={dialog} aria-labelledby={titleId} data-count={busy ? undefined : results.length}
      onClick={event => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      onClose={event => {
        if (event.currentTarget.open) return;
        request.current?.abort();
        setBusy(false);
        setResults([]);
      }}>
      <div className="search-lightbox-panel">
        <div className="results-heading">
          <div>
            <h2 id={titleId} aria-live="polite">
              {busy ? <span role="status">{t('Ricerca…', 'Searching…')}</span> : labels.title}
              {results.length > 0 && <span> ({results.length})</span>}
            </h2>
            <p title={submitted}>{submitted}</p>
          </div>
          <button type="button" className="results-close" aria-label={labels.close} onClick={() => dialog.current?.close()}>
            <Icon name="close"/>
          </button>
        </div>
        <div className="results-body" aria-busy={busy}>
          {busy && <ul className="results-grid" aria-hidden="true">
            {Array.from({ length: 8 }, (_, index) =>
              <li className="result-skeleton" key={index}>
                <span className="result-preview"/>
                <span className="result-info"/>
              </li>
            )}
          </ul>}
          {error && <p role="alert" className="error">{error}</p>}
          {!busy && !error && !results.length && <p role="status">{t('Nessun video riproducibile trovato.', 'No playable videos found.')}</p>}
          {results.length > 0 && <ul className="results-grid" aria-labelledby={titleId}>
            {results.map(result => {
              const url = `https://www.youtube.com/watch?v=${result.videoId}`;
              const selected = selectedVideoId === result.videoId;
              return <li key={result.videoId} className="result-card">
                <button className="result-play" type="button" aria-pressed={selected}
                  aria-label={t(`Riproduci ${result.title}`, `Play ${result.title}`)}
                  onClick={() => {
                    dialog.current?.close();
                    onSelect(url);
                  }}>
                  <span className="result-preview">
                    <img src={`https://i.ytimg.com/vi/${result.videoId}/hqdefault.jpg`} alt=""
                      loading="lazy" decoding="async" referrerPolicy="no-referrer"
                      onError={event => { event.currentTarget.hidden = true; }}/>
                    <span className="result-play-icon"><Icon name="play" solid/></span>
                    {selected && <span className="result-current">{t('Nel player', 'In the player')}</span>}
                  </span>
                  <span className="result-info">
                    <strong title={result.title}>{result.title}</strong>
                    <small>{result.channel}</small>
                  </span>
                </button>
                <CopyLinkButton value={url} label={t(`Copia link di ${result.title}`, `Copy link to ${result.title}`)}/>
              </li>;
            })}
          </ul>}
        </div>
      </div>
    </dialog>
  </>;
}
