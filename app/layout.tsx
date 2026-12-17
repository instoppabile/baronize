import type { Metadata } from 'next';
import './globals.css';
import './private.css';
import './audio.css';
import './radio.css';
import './search.css';
import './input-tabs.css';
import './vision.css';
import './experience.css';
export const metadata: Metadata = { title: 'Baronize — sound in motion', description: 'YouTube visualizer: musica e immagini in movimento' };
export default function Layout({children}: Readonly<{children: React.ReactNode}>) { return <html lang="it"><body>{children}</body></html>; }

