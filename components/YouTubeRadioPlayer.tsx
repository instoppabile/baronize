'use client';
import { useLanguage } from './LocaleProvider';
import MobileAction from './MobileAction';
import { useEffect, useRef, useState } from 'react';
import { continuePlaylist, isRadio, radioFallback, youtubeEmbed, type YouTubeSource } from '../lib/youtube.ts';
import { loadYouTubeAPI, radioQueue, type YTPlayer } from '../lib/youtube-player.ts';

export type Track = { player: YTPlayer; title: string; playlist: boolean };

export default function YouTubeRadioPlayer({ source, onPlaybackChange, onTrack, onCinema }: { onTrack:(track:Track|null)=>void; onCinema:()=>void; source: YouTubeSource; onPlaybackChange?: (playing: boolean) => void }) {
  const { locale, t } = useLanguage();
  const container = useRef<HTMLDivElement>(null), player = useRef<YTPlayer | null>(null);
  const [single, setSingle] = useState(!source.playlistId), [message, setMessage] = useState(t('Caricamento del Mix…', 'Loading Mix…'));
  const [upcoming, setUpcoming] = useState('');
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let radio: ReturnType<typeof radioQueue> | undefined;
    function updateTrack(target: YTPlayer) {
      const playlist = !single && (target.getPlaylist?.() || []).length > 1;
      setReady(playlist || (!radio && !single));
      onTrack({ player: target, title: target.getVideoData?.()?.title || '',
        playlist });
    }
    function showQueue(target: YTPlayer) {
      const items = target.getPlaylist?.() || [];
      if (items.length > 1) {
        setMessage(t(`Mix attivo · ${target.getPlaylistIndex() + 1} / ${items.length} · prossimo automatico`, `Mix playing · ${target.getPlaylistIndex() + 1} / ${items.length} · autoplay next`));
      } else if (!radio?.waiting()) setMessage(t("Video singolo in riproduzione.", "Playing a single video."));
    }
    let disposed = false;
    let advanceTimer: ReturnType<typeof setTimeout> | undefined;
    let probe: ReturnType<typeof setTimeout> | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    let nextId = '', label = '';
    function checkNext(target: YTPlayer) {
      const remaining = target.getDuration() - target.getCurrentTime();
      if (!(remaining > 0 && remaining <= 25) || target.getPlayerState() !== 1) {
        setUpcoming('');
        return;
      }
      const index = target.getPlaylistIndex();
      const id = index >= 0 ? target.getPlaylist()?.[index + 1] || '' : '';
      if (id !== nextId) {
        nextId = id;
        label = '';
        if (id) void fetch('/api/youtube/titles?ids=' + encodeURIComponent(id))
          .then(response => response.json())
          .then(data => {
            if (!disposed && nextId === id) label = data.upcoming?.[id] || data.titles?.[id] || '';
          }).catch(() => {});
      }
      setUpcoming(remaining <= 10 ? label : '');
    }
    const host = container.current!;
    setUpcoming('');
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
      const target = new api.Player(frame, { events: {
        onReady(event) {
          if (disposed) return;
          // Some failed Mix embeds stay unstarted without emitting an error.
          if (radio) radio.ready();
          else if (!single && source.playlistId) {
            probe = setTimeout(() => {
              if (!disposed && event.target.getPlayerState() === -1) setSingle(true);
            }, radioFallback.startMs);
          }
          updateTrack(event.target); event.target.playVideo(); setMessage(single ? t("Video singolo.", "Single video.") : t("Mix richiesto. Il successivo partirà se YouTube fornisce una playlist riproducibile.", "Mix requested. The next track will start if YouTube provides a playable playlist.")); },
        onStateChange(event) {
          if (disposed) return;
          if (event.data === 1 || event.data === 2) clearTimeout(probe);
          radio?.stateChanged(event.data);
          const current = player.current ?? event.target;
          updateTrack(current);
          onPlaybackChange?.(event.data === 1);
          clearInterval(timer);
          setUpcoming('');
          if (single) return;
          if (event.data === 1) {
            timer = setInterval(() => { if (player.current) checkNext(player.current); }, 400);
            clearTimeout(advanceTimer);
            showQueue(current);
          }
          if (event.data === 0) {
            // YouTube normally advances its playlist itself. Recheck after the
            // end event to avoid skipping a track that is already starting.
            const endedIndex = current.getPlaylistIndex();
            clearTimeout(advanceTimer);
            advanceTimer = setTimeout(() => {
              if (disposed || player.current !== current || radio?.waiting()) return;
              if (current.getPlaylistIndex() !== endedIndex) return;
              if (current.getPlayerState() !== 0) return;
              if (!continuePlaylist(current)) setMessage(t("Nessuna traccia successiva disponibile nel Mix incorporato.", "No next track is available in this embedded Mix."));
            }, 1200);
          }
        },
        onError(event) {
          if (disposed) return;
          clearInterval(timer);
          setUpcoming('');
          clearTimeout(probe);
          clearTimeout(advanceTimer);
          onPlaybackChange?.(false);
          if (!single && source.playlistId && event.data !== 153) {
            if (radio) radio.error();
            else setSingle(true);
            return;
          }
          radio?.finish();
          setMessage(t(`Video non disponibile (errore YouTube ${event.data}).`, `Video unavailable (YouTube error ${event.data}).`));
        },
        onAutoplayBlocked() { if (!disposed) { clearTimeout(probe); radio?.blocked(); onPlaybackChange?.(false); setMessage(t("Il browser ha bloccato l’avvio automatico. Premi Play nel player per iniziare.", "Autoplay was blocked. Press Play in the player to start.")); } },
      } });
      player.current = target;
      if (!single && isRadio(source)) {
        radio = radioQueue(target, source.videoId, current => {
          player.current = current;
          updateTrack(current);
          showQueue(current);
        }, () => setSingle(true));
      }
    }).catch(error => { if (!disposed) setMessage(locale === 'it' && error instanceof Error ? error.message : t("Player non disponibile.", "Player unavailable.")); });
    return () => { disposed = true; radio?.finish(); clearInterval(timer); onTrack(null); clearTimeout(probe); clearTimeout(advanceTimer); player.current?.destroy(); player.current = null; host.replaceChildren(); onPlaybackChange?.(false); };
  }, [source, single, onTrack, onPlaybackChange, locale, t]);

  return (
    <div className="radio-player">
      <div className="radio-stage">
        <div ref={container} className="radio-embed"/>
        {upcoming && <div className="up-next" role="status">
          <strong>{t('Prossima traccia', 'Up next')}</strong>
          <span>{upcoming}</span>
        </div>}
      </div>
      <div className="radio-toolbar">
        <div className="radio-controls">
          <button className="mobile-action" type="button" disabled={!ready || single} onClick={() => player.current?.previousVideo()}><MobileAction icon="previous">{t("Precedente", "Previous")}</MobileAction></button>
          <button className="mobile-action" type="button" disabled={!ready || single} onClick={() => player.current?.nextVideo()}><MobileAction icon="next">{t("Successivo", "Next")}</MobileAction></button>
          <button hidden={!source.playlistId} type="button" onClick={() => setSingle(value => !value)}>{single ? t("Riprova Mix", "Retry Mix") : t("Solo questo video", "This video only")}</button>
          <button type="button" className="radio-cinema-toggle mobile-action" onClick={onCinema}><MobileAction icon="cinema">{t("Modalità cinema", "Cinema mode")}</MobileAction></button>
        </div>
        <p className="radio-status" role="status">{message}</p>
      </div>
    </div>
  );
}
