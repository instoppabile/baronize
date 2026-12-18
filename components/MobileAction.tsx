import type { ReactNode } from 'react';

const icons = {
  play: 'M8 5l12 7-12 7V5z',
  search: 'M16 16l5 5M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0z',
  check: 'M5 12l4 4L19 6',
  reset: 'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  previous: 'm15 6-6 6 6 6',
  next: 'm9 6 6 6-6 6',
  cinema: 'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4',
  exitCinema: 'M4 8h4V4m8 0v4h4M8 20v-4H4m16 0h-4v4',
  audio: 'M3 9v6h4l5 4V5L7 9H3zm13 0a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12',
  mute: 'M3 9v6h4l5 4V5L7 9H3zm13 1 5 5m0-5-5 5',
  info: 'M12 11v6m0-10h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z',
  pending: 'M12 7v5l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z',
};

export default function MobileAction({ icon, children }: { icon: keyof typeof icons; children: ReactNode }) {
  return <>
    <svg className="mobile-action-icon" width="20" height="20" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={icons[icon]}/>
    </svg>
    <span className="mobile-action-label">{children}</span>
  </>;
}
