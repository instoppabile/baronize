'use client';
import Icon from './Icon';
import { useLanguage } from './LocaleProvider';
import CopyLinkButton from './CopyLinkButton';
import MobileAction from './MobileAction';
import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import YouTubeSearch from './YouTubeSearch';

type Props = { link: string; defaultLink: string; busy: boolean; selectedVideoId?: string; onChange(value: string): void; onSubmit(event: FormEvent): void; onSelect(url: string): void };

export default function YouTubeInput({ link, defaultLink, busy, selectedVideoId, onChange, onSubmit, onSelect }: Props) {
  const { t } = useLanguage();
  const [tab, setTab] = useState(0);
  const id = useId(), buttons = useRef<(HTMLButtonElement | null)[]>([]), input = useRef<HTMLInputElement>(null);
  function navigate(event: KeyboardEvent<HTMLButtonElement>, current: number) {
    let target: number;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') target = current === 0 ? 1 : 0;
    else if (event.key === 'Home') target = 0;
    else if (event.key === 'End') target = 1;
    else return;
    event.preventDefault(); setTab(target); buttons.current[target]?.focus();
  }
  return <section className="youtube-input" aria-label={t("Scegli un brano", "Choose a track")}><div className="input-tabs" role="tablist" aria-label={t("Metodo di inserimento", "Input method")}>{[t("Link YouTube", "YouTube link"), t("Ricerca avanzata", "Advanced search")].map((name, index) => <button key={name} ref={element => { buttons.current[index] = element; }} id={`${id}-tab-${index}`} role="tab" type="button" aria-selected={tab === index} aria-controls={`${id}-panel-${index}`} tabIndex={tab === index ? 0 : -1} onClick={() => setTab(index)} onKeyDown={event => navigate(event, index)}><span aria-hidden="true"><Icon name={index === 0 ? "arrow" : "search"}/></span>{name}</button>)}</div>
    <div className="input-panel" id={`${id}-panel-0`} role="tabpanel" aria-labelledby={`${id}-tab-0`} hidden={tab !== 0}><form className="link-form" onSubmit={onSubmit}><span className="input-icon" aria-hidden="true"><Icon name="arrow"/></span><input ref={input} aria-label={t("Link YouTube", "YouTube link")} type="url" value={link} onChange={event => onChange(event.target.value)} placeholder={defaultLink}/>{!!link && <button className="clear-link" type="button" aria-label={t("Svuota il link", "Clear link")} onClick={() => { onChange(''); input.current?.focus(); }}><Icon name="close"/></button>}{!!link.trim() && <CopyLinkButton value={link.trim()}/>}<button className="mobile-action" type="submit" disabled={busy}><MobileAction icon="play">{link.trim() ? t("Riproduci", "Play") : t("Prova", "Try it")}</MobileAction></button></form></div>
    <div className="input-panel" id={`${id}-panel-1`} role="tabpanel" aria-labelledby={`${id}-tab-1`} hidden={tab !== 1}><YouTubeSearch onSelect={onSelect} selectedVideoId={selectedVideoId}/></div>
  </section>;
}
