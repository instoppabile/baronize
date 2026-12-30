'use client';
import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { fetchPlaylistTitles } from '../lib/youtube-player.ts';
import { useLanguage } from './LocaleProvider';
import Icon from './Icon';

const labels = {
  it: { title: 'Scaletta', close: 'Chiudi scaletta', track: 'Brano', current: 'In riproduzione', play: 'Riproduci' },
  en: { title: 'Playlist', close: 'Close playlist', track: 'Track', current: 'Now playing', play: 'Play' },
  de: { title: 'Wiedergabeliste', close: 'Wiedergabeliste schließen', track: 'Titel', current: 'Läuft gerade', play: 'Abspielen' },
  fr: { title: 'File de lecture', close: 'Fermer la file de lecture', track: 'Piste', current: 'En cours', play: 'Lire' },
  es: { title: 'Lista de reproducción', close: 'Cerrar lista de reproducción', track: 'Pista', current: 'En reproducción', play: 'Reproducir' },
};

type PlaylistProps = {
  ids: string[];
  current: number;
  searchKey?: string;
  cache: RefObject<Map<string, string>>;
  onSelect(index: number): void;
  onClose(): void;
};

export default function RadioPlaylist({ ids, current, searchKey, cache, onSelect, onClose }: PlaylistProps) {
  const { locale } = useLanguage();
  const text = labels[locale];
  const heading = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const active = useRef<HTMLButtonElement>(null);
  const [titles, setTitles] = useState(new Map<string, string>());

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  useEffect(() => {
    active.current?.scrollIntoView({ block: 'nearest' });
  }, [current, ids]);
  useEffect(() => {
    const controller = new AbortController();
    const known = cache.current;
    setTitles(new Map(known));
    void fetchPlaylistTitles(ids.filter(id => !known.has(id)), searchKey, controller.signal, batch => {
      for (const [id, title] of batch) known.set(id, title);
      setTitles(new Map(known));
    });
    return () => controller.abort();
  }, [ids, searchKey, cache]);

  return <dialog ref={dialog} className="radio-playlist" aria-labelledby={heading} onClose={onClose}
    onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
    <div className="playlist-heading">
      <h2 id={heading}>{text.title} <span>{ids.length}</span></h2>
      <button type="button" className="results-close" aria-label={text.close} onClick={() => dialog.current?.close()}>
        <Icon name="close"/>
      </button>
    </div>
    <ol>
      {ids.map((id, index) => {
        const selected = index === current;
        const title = titles.get(id) || text.track + ' ' + (index + 1);
        return <li key={index + '-' + id}>
          <button type="button" ref={selected ? active : null} aria-current={selected ? 'true' : undefined}
            aria-label={text.play + ' ' + (index + 1) + '. ' + title}
            onClick={() => { dialog.current?.close(); onSelect(index); }}>
            <span className="playlist-number">{index + 1}</span>
            {/^[\w-]{11}$/.test(id) && <img alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer"
              src={'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'}
              onError={event => { event.currentTarget.style.visibility = 'hidden'; }}/>}
            <span className="playlist-title">{selected && <small>{text.current}</small>}{title}</span>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
              <path d={selected ? 'M3 9h4v11H3zM10 3h4v17h-4zM17 6h4v14h-4z' : 'M6 4v16l13-8z'}/>
            </svg>
          </button>
        </li>;
      })}
    </ol>
  </dialog>;
}
