import { ImageResponse } from 'next/og';
import { socialImageAlt } from '../lib/site';

export const alt = socialImageAlt;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function Image() {
  const wave = Array.from({ length: 14 }, (_, i) =>
    `M0 210 C180 ${30 + i * 19} 360 ${380 - i * 17} 580 200 S920 ${80 + i * 24} 1200 170`);
  return new ImageResponse(
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', width: '100%', height: '100%',
      backgroundColor: '#111410', color: '#f5f6ef', padding: '72px', position: 'relative' }}>
      <svg width="1200" height="420" viewBox="0 0 1200 420" style={{ position: 'absolute', right: 0, bottom: -132 }}>
        {wave.map((d, i) => <path key={d} d={d} fill="none" stroke="#d5fb75" strokeWidth="2" opacity={0.12 + i * 0.035}/>)}
      </svg>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 78, height: 78,
        borderRadius: 18, backgroundColor: '#d5fb75', color: '#111410', fontSize: 45, fontWeight: 700 }}>b.</div>
      <div style={{ fontSize: 112, fontWeight: 700, letterSpacing: '-6px', marginTop: 16 }}>Baronize</div>
      <div style={{ fontSize: 36, color: '#d5fb75' }}>Visualizer musicale per YouTube</div>
    </div>, size);
}
