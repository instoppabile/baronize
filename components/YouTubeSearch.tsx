'use client';
import { useLanguage } from './LocaleProvider';
import CopyLinkButton from './CopyLinkButton';
import MobileAction from './MobileAction';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { SearchFilters, SearchResult } from '../lib/youtube-search.ts';

export default function YouTubeSearch({ onSelect, selectedVideoId }: { onSelect: (url: string) => void; selectedVideoId?: string }) {
  const { locale, t } = useLanguage();
  const [query, setQuery] = useState(''), [results, setResults] = useState<SearchResult[]>([]), [busy, setBusy] = useState(false), [error, setError] = useState(''), [searched, setSearched] = useState(false);
  const [order, setOrder] = useState<SearchFilters['order']>('relevance'), [duration, setDuration] = useState<SearchFilters['duration']>('any'), [musicOnly, setMusicOnly] = useState(false);
  const [submitted, setSubmitted] = useState('');
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  async function search(event: FormEvent) {
    event.preventDefault(); request.current?.abort();
    const abort = new AbortController(); request.current = abort;
    setBusy(true); setError(''); setResults([]); setSearched(false);
    try {
      const response = await fetch('/api/youtube/search', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: query.trim(), filters: { order, duration, musicOnly } }), signal: abort.signal, cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(locale === 'it' && data.error || t("Ricerca non disponibile.", "Search unavailable."));
      if (!abort.signal.aborted) { setResults(data.results); setSearched(true); setSubmitted(query.trim()); }
    } catch (error) { if (!abort.signal.aborted) setError(error instanceof Error ? error.message : t("Ricerca non disponibile.", "Search unavailable.")); }
    finally { if (!abort.signal.aborted) setBusy(false); }
  }
  return <section className="song-search advanced-search" aria-label="Ricerca avanzata YouTube"><form onSubmit={search}>
    <label htmlFor="song-query">{t("Canzone o artista", "Song or artist")}</label><div className="search-query"><input id="song-query" value={query} disabled={busy} onChange={event => setQuery(event.target.value)} placeholder={t("Es. B.B. King - The Thrill Is Gone", "E.g. B.B. King - The Thrill Is Gone")} minLength={2} maxLength={120} required/><button className="mobile-action" type="submit" disabled={busy || query.trim().length < 2}><MobileAction icon={busy ? 'pending' : 'search'}>{busy ? t('Ricerca…', 'Searching…') : t("Cerca", "Search")}</MobileAction></button></div>
    <fieldset className="search-filters" disabled={busy}><legend>{t("Filtri", "Filters")}</legend><label>{t("Ordina per", "Sort by")}<select value={order} onChange={event => setOrder(event.target.value as SearchFilters['order'])}><option value="relevance">{t("Pertinenza", "Relevance")}</option><option value="viewCount">{t("Più visualizzazioni", "Most viewed")}</option><option value="date">{t("Ultimo mese", "Past month")}</option></select></label><label>{t("Durata", "Duration")}<select value={duration} onChange={event => setDuration(event.target.value as SearchFilters['duration'])}><option value="any">{t("Qualsiasi", "Any")}</option><option value="short">{t("Breve", "Short")}</option><option value="medium">{t("Media", "Medium")}</option><option value="long">{t("Lunga", "Long")}</option></select></label><label className="music-filter"><input type="checkbox" checked={musicOnly} onChange={event => setMusicOnly(event.target.checked)}/>{t("Privilegia musica", "Prioritize music")}</label><button className="reset-filters mobile-action" type="button" onClick={() => { setOrder('relevance'); setDuration('any'); setMusicOnly(false); }}><MobileAction icon="reset">{t("Ripristina filtri", "Reset filters")}</MobileAction></button></fieldset>
  </form>{error && <p className="error" role="alert">{error}</p>}{searched && <p className="search-count" role="status">{results.length ? t(`${results.length} risultati per “${submitted}”`, `${results.length} results for “${submitted}”`) : t("Nessun video riproducibile trovato.", "No playable videos found.")}</p>}{!!results.length && <ul aria-label={t("Risultati YouTube", "YouTube results")}>{results.map(result => <li key={result.videoId} className={selectedVideoId === result.videoId ? 'selected-result' : ''}><div><strong>{result.title}</strong><small>{result.channel}</small></div><div className="search-result-actions"><CopyLinkButton value={`https://www.youtube.com/watch?v=${result.videoId}`} label={t(`Copia link di ${result.title}`, `Copy link to ${result.title}`)}/><button className="mobile-action" onClick={() => onSelect(`https://www.youtube.com/watch?v=${result.videoId}`)} aria-pressed={selectedVideoId === result.videoId}><MobileAction icon={selectedVideoId === result.videoId ? 'check' : 'play'}>{selectedVideoId === result.videoId ? t("Nel player", "In the player") : t("Riproduci", "Play")}</MobileAction></button></div></li>)}</ul>}</section>;
}
