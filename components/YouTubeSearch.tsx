'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { SearchFilters, SearchResult } from '../lib/youtube-search.ts';

export default function YouTubeSearch({ onSelect, selectedVideoId }: { onSelect: (url: string) => void; selectedVideoId?: string }) {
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
      if (!response.ok) throw new Error(data.error || 'Ricerca non disponibile.');
      if (!abort.signal.aborted) { setResults(data.results); setSearched(true); setSubmitted(query.trim()); }
    } catch (error) { if (!abort.signal.aborted) setError(error instanceof Error ? error.message : 'Ricerca non disponibile.'); }
    finally { if (!abort.signal.aborted) setBusy(false); }
  }
  return <section className="song-search advanced-search" aria-label="Ricerca avanzata YouTube"><form onSubmit={search}>
    <label htmlFor="song-query">Canzone o artista</label><div className="search-query"><input id="song-query" value={query} disabled={busy} onChange={event => setQuery(event.target.value)} placeholder="Es. B.B. King - The Thrill Is Gone" minLength={2} maxLength={120} required/><button type="submit" disabled={busy || query.trim().length < 2}>{busy ? 'Ricerca…' : 'Cerca'}</button></div>
    <fieldset className="search-filters" disabled={busy}><legend>Filtri</legend><label>Ordina per<select value={order} onChange={event => setOrder(event.target.value as SearchFilters['order'])}><option value="relevance">Pertinenza</option><option value="viewCount">Più visualizzazioni</option><option value="date">Ultimo mese</option></select></label><label>Durata<select value={duration} onChange={event => setDuration(event.target.value as SearchFilters['duration'])}><option value="any">Qualsiasi</option><option value="short">Breve</option><option value="medium">Media</option><option value="long">Lunga</option></select></label><label className="music-filter"><input type="checkbox" checked={musicOnly} onChange={event => setMusicOnly(event.target.checked)}/>Privilegia musica</label><button className="reset-filters" type="button" onClick={() => { setOrder('relevance'); setDuration('any'); setMusicOnly(false); }}>Ripristina filtri</button></fieldset>
  </form>{error && <p className="error" role="alert">{error}</p>}{searched && <p className="search-count" role="status">{results.length ? `${results.length} risultati per “${submitted}”` : 'Nessun video riproducibile trovato.'}</p>}{!!results.length && <ul aria-label="Risultati YouTube">{results.map(result => <li key={result.videoId} className={selectedVideoId === result.videoId ? 'selected-result' : ''}><div><strong>{result.title}</strong><small>{result.channel}</small></div><button onClick={() => onSelect(`https://www.youtube.com/watch?v=${result.videoId}`)} aria-pressed={selectedVideoId === result.videoId}>{selectedVideoId === result.videoId ? 'Nel player' : 'Riproduci'}</button></li>)}</ul>}</section>;
}
