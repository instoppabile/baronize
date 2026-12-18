'use client';
import { useLanguage } from './LocaleProvider';
import MobileAction from './MobileAction';
import { useEffect, useRef, useState } from 'react';
import { continuePlaylist, youtubeEmbed, type YouTubeSource } from '../lib/youtube.ts';
import { loadYouTubeAPI, type YTPlayer } from '../lib/youtube-player.ts';

const CINEMA_IDLE_MS = 10_000;

export default function YouTubeRadioPlayer({ source, onPlaybackChange }: { source: YouTubeSource; onPlaybackChange?: (playing: boolean) => void }) {
  const { locale, t } = useLanguage();
  const container = useRef<HTMLDivElement>(null), player = useRef<YTPlayer | null>(null);
  const [single, setSingle] = useState(!source.playlistId), [message, setMessage] = useState(t('Caricamento del Mix…', 'Loading Mix…'));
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
      setCinemaError(t("Il browser non supporta la modalità cinema a schermo intero.", "This browser does not support full-screen cinema mode."));
      return;
    }
    try {
      if (document.fullscreenElement === element) await document.exitFullscreen();
      else await element.requestFullscreen();
    } catch {
      setCinemaError(t("Impossibile cambiare modalità schermo intero.", "Unable to change full-screen mode."));
    }
  }
  useEffect(() => {
    let disposed = false;
    let advanceTimer: ReturnType<typeof setTimeout> | undefined;
    let probe: ReturnType<typeof setTimeout> | undefined;
    const host = container.current!;
    setReady(false);
    onPlaybackChange?.(false);
    setMessage(single ? t("Riproduzione del singolo video.", "Playing a single video.") : source.experimentalRadio ? t("Tentativo Mix automatico: dipende dalla disponibilità su YouTube.", "Trying an automatic Mix, subject to YouTube availability.") : t('Caricamento della playlist del link…', 'Loading the linked playlist…'));
    const frame = document.createElement('iframe');
    frame.src = youtubeEmbed(source, location.origin, single);
    frame.title = t("Player YouTube", "YouTube player"); frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true; frame.referrerPolicy = 'strict-origin-when-cross-origin';
    host.replaceChildren(frame);
    void loadYouTubeAPI().then(api => {
      if (disposed) return;
      player.current = new api.Player(frame, { events: {
        onReady(event) {
          if (disposed) return;
          // Some failed Mix embeds stay unstarted without emitting an error.
          if (!single && source.playlistId) {
            probe = setTimeout(() => {
              if (!disposed && event.target.getPlayerState() === -1) setSingle(true);
            }, 8000);
          }
          setReady(true); event.target.playVideo(); setMessage(single ? t("Video singolo.", "Single video.") : t("Mix richiesto. Il successivo partirà se YouTube fornisce una playlist riproducibile.", "Mix requested. The next track will start if YouTube provides a playable playlist.")); },
        onStateChange(event) {
          if (disposed) return;
          if (event.data === 1 || event.data === 2) clearTimeout(probe);
          onPlaybackChange?.(event.data === 1);
          if (single) return;
          if (event.data === 1) {
            clearTimeout(advanceTimer);
            const items = event.target.getPlaylist() || [];
            setMessage(items.length > 1 ? t(`Mix attivo · ${event.target.getPlaylistIndex() + 1} / ${items.length} · prossimo automatico`, `Mix playing · ${event.target.getPlaylistIndex() + 1} / ${items.length} · autoplay next`) : t("Video singolo in riproduzione.", "Playing a single video."));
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
              if (!continuePlaylist(event.target)) setMessage(t("Nessuna traccia successiva disponibile nel Mix incorporato.", "No next track is available in this embedded Mix."));
            }, 1200);
          }
        },
        onError(event) {
          if (disposed) return;
          clearTimeout(probe);
          clearTimeout(advanceTimer);
          onPlaybackChange?.(false);
          if (!single && source.playlistId && event.data !== 153) {
            setSingle(true);
            return;
          }
          setMessage(t(`Video non disponibile (errore YouTube ${event.data}).`, `Video unavailable (YouTube error ${event.data}).`));
        },
        onAutoplayBlocked() { if (!disposed) { clearTimeout(probe); onPlaybackChange?.(false); setMessage(t("Il browser ha bloccato l’avvio automatico. Premi Play nel player per iniziare.", "Autoplay was blocked. Press Play in the player to start.")); } },
      } });
    }).catch(error => { if (!disposed) setMessage(locale === 'it' && error instanceof Error ? error.message : t("Player non disponibile.", "Player unavailable.")); });
    return () => { disposed = true; clearTimeout(probe); clearTimeout(advanceTimer); player.current?.destroy(); player.current = null; host.replaceChildren(); onPlaybackChange?.(false); };
  }, [source, single, onPlaybackChange, locale, t]);

  return (
    <div ref={stage} className="radio-player" tabIndex={-1} data-cinema-idle={cinema && cinemaIdle}>
      <div ref={container} className="radio-embed"/>
      {/* YouTube's cross-origin iframe cannot forward pointer events to the page. */}
      {cinema && cinemaIdle && <div className="radio-cinema-wake" aria-hidden="true"/>}
      <div className="radio-toolbar" hidden={cinema && cinemaIdle}>
        <div className="radio-controls">
          <button className="mobile-action" type="button" disabled={!ready || single} onClick={() => player.current?.previousVideo()}><MobileAction icon="previous">{t("Precedente", "Previous")}</MobileAction></button>
          <button className="mobile-action" type="button" disabled={!ready || single} onClick={() => player.current?.nextVideo()}><MobileAction icon="next">{t("Successivo", "Next")}</MobileAction></button>
          <button hidden={!source.playlistId} type="button" onClick={() => setSingle(value => !value)}>{single ? t("Riprova Mix", "Retry Mix") : t("Solo questo video", "This video only")}</button>
          <button type="button" className="radio-cinema-toggle mobile-action" onClick={toggleCinema}><MobileAction icon={cinema ? 'exitCinema' : 'cinema'}>{cinema ? t("Torna alla pagina", "Back to page") : t("Modalità cinema", "Cinema mode")}</MobileAction></button>
        </div>
        <p className="radio-status" role="status">{message}</p>
        {cinemaError && <p className="radio-status" role="alert">{cinemaError}</p>}
      </div>
    </div>
  );
}
