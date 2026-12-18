'use client';
import MobileAction from './MobileAction';
import { useEffect, useRef, useState } from 'react';
import { continuePlaylist, youtubeEmbed, type YouTubeSource } from '../lib/youtube.ts';
import { loadYouTubeAPI, type YTPlayer } from '../lib/youtube-player.ts';

const CINEMA_IDLE_MS = 10_000;

export default function YouTubeRadioPlayer({ source, onPlaybackChange }: { source: YouTubeSource; onPlaybackChange?: (playing: boolean) => void }) {
  const container = useRef<HTMLDivElement>(null), player = useRef<YTPlayer | null>(null);
  const [single, setSingle] = useState(false), [message, setMessage] = useState('Caricamento del Mix…');
  const [ready, setReady] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const [cinema, setCinema] = useState(false);
  const [cinemaError, setCinemaError] = useState('');
  const [cinemaIdle, setCinemaIdle] = useState(false);

  useEffect(() => {
    const syncCinema = () => {
      setCinema(document.fullscreenElement === stage.current);
      setCinemaIdle(false);
    };
    document.addEventListener('fullscreenchange', syncCinema);
    return () => document.removeEventListener('fullscreenchange', syncCinema);
  }, []);

  useEffect(() => {
    if (!cinema) return;
    const element = stage.current!;
    let timer: ReturnType<typeof setTimeout>;
    const wake = () => {
      clearTimeout(timer);
      setCinemaIdle(false);
      timer = setTimeout(() => {
        if (element.contains(document.activeElement)) element.focus({ preventScroll: true });
        setCinemaIdle(true);
      }, CINEMA_IDLE_MS);
    };

    element.addEventListener('pointermove', wake);
    element.addEventListener('pointerdown', wake);
    document.addEventListener('keydown', wake);
    wake();
    return () => {
      clearTimeout(timer);
      element.removeEventListener('pointermove', wake);
      element.removeEventListener('pointerdown', wake);
      document.removeEventListener('keydown', wake);
    };
  }, [cinema]);

  async function toggleCinema() {
    const element = stage.current;
    if (!element) return;
    setCinemaError('');
    if (!document.fullscreenEnabled || !element.requestFullscreen) {
      setCinemaError('Il browser non supporta la modalità cinema a schermo intero.');
      return;
    }
    try {
      if (document.fullscreenElement === element) await document.exitFullscreen();
      else await element.requestFullscreen();
    } catch {
      setCinemaError('Impossibile cambiare modalità schermo intero.');
    }
  }
  useEffect(() => {
    let disposed = false;
    let advanceTimer: ReturnType<typeof setTimeout> | undefined;
    const host = container.current!;
    setReady(false);
    onPlaybackChange?.(false);
    setMessage(single ? 'Riproduzione del singolo video.' : source.experimentalRadio ? 'Tentativo Mix automatico: dipende dalla disponibilità su YouTube.' : 'Caricamento della playlist del link…');
    const frame = document.createElement('iframe');
    frame.src = youtubeEmbed(source, location.origin, single);
    frame.title = 'Player YouTube'; frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true; frame.referrerPolicy = 'strict-origin-when-cross-origin';
    host.replaceChildren(frame);
    void loadYouTubeAPI().then(api => {
      if (disposed) return;
      player.current = new api.Player(frame, { events: {
        onReady(event) { if (disposed) return; setReady(true); event.target.playVideo(); setMessage(single ? 'Video singolo.' : 'Mix richiesto. Il successivo partirà se YouTube fornisce una playlist riproducibile.'); },
        onStateChange(event) {
          if (disposed) return;
          onPlaybackChange?.(event.data === 1);
          if (single) return;
          if (event.data === 1) {
            clearTimeout(advanceTimer);
            const items = event.target.getPlaylist() || [];
            setMessage(items.length > 1 ? `Mix attivo · ${event.target.getPlaylistIndex() + 1} / ${items.length} · prossimo automatico` : 'YouTube non ha esposto altre tracce al player. Puoi provare un link Mix con list= oppure il video singolo.');
          }
          if (event.data === 0) {
            // YouTube normally advances its playlist itself. Recheck after the
            // end event to avoid skipping a track that is already starting.
            const endedIndex = event.target.getPlaylistIndex();
            clearTimeout(advanceTimer);
            advanceTimer = setTimeout(() => {
              if (disposed || player.current !== event.target) return;
              if (event.target.getPlaylistIndex() !== endedIndex) return;
              if (event.target.getPlayerState() !== 0) return;
              if (!continuePlaylist(event.target)) setMessage('Nessuna traccia successiva disponibile nel Mix incorporato.');
            }, 1200);
          }
        },
        onError(event) { if (!disposed) { onPlaybackChange?.(false); setMessage(`YouTube non può riprodurre questo video o Mix (errore ${event.data}). Prova “Solo questo video” oppure un altro link Mix.`); } },
        onAutoplayBlocked() { if (!disposed) { onPlaybackChange?.(false); setMessage('Il browser ha bloccato l’avvio automatico. Premi Play nel player per iniziare.'); } },
      } });
    }).catch(error => { if (!disposed) setMessage(error instanceof Error ? error.message : 'Player non disponibile.'); });
    return () => { disposed = true; clearTimeout(advanceTimer); player.current?.destroy(); player.current = null; host.replaceChildren(); onPlaybackChange?.(false); };
  }, [source, single, onPlaybackChange]);

  return (
    <div ref={stage} className="radio-player" tabIndex={-1} data-cinema-idle={cinema && cinemaIdle}>
      <div ref={container} className="radio-embed"/>
      {/* YouTube's cross-origin iframe cannot forward pointer events to the page. */}
      {cinema && cinemaIdle && <div className="radio-cinema-wake" aria-hidden="true"/>}
      <div className="radio-toolbar" hidden={cinema && cinemaIdle}>
        <div className="radio-controls">
          <button className="mobile-action" type="button" disabled={!ready || single} onClick={() => player.current?.previousVideo()}><MobileAction icon="previous">Precedente</MobileAction></button>
          <button className="mobile-action" type="button" disabled={!ready || single} onClick={() => player.current?.nextVideo()}><MobileAction icon="next">Successivo</MobileAction></button>
          <button type="button" onClick={() => setSingle(value => !value)}>{single ? 'Riprova Mix' : 'Solo questo video'}</button>
          <button type="button" className="radio-cinema-toggle mobile-action" onClick={toggleCinema}><MobileAction icon={cinema ? 'exitCinema' : 'cinema'}>{cinema ? 'Torna alla pagina' : 'Modalità cinema'}</MobileAction></button>
        </div>
        <p className="radio-status" role="status">{message}</p>
        {cinemaError && <p className="radio-status" role="alert">{cinemaError}</p>}
      </div>
    </div>
  );
}
