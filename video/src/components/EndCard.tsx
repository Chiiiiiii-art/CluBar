import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { color } from '../tokens';
import { display, fontFamily } from '../font';
import { outSoft, prog, springEase } from '../time';
import { useBeatT } from '../v6/shared';

/**
 * 片尾：QR（像素放大不糊，約 420px，微呼吸）、網址逐字打出、隊名最後落下（chipAt）、最後 1 秒淡出。
 * dur＝此拍秒數。時間用 useBeatT（吸附起點＝0）。
 */
export const EndCard: React.FC<{ url: string; qrSrc: string; dur?: number; chipAt?: number }> = ({ url, qrSrc, dur = 4.5, chipAt = 1.0 }) => {
  const t = useBeatT();
  const a = prog(t, 0, 0.6, springEase);
  const b = prog(t, 0.4, 0.9, springEase);
  const n = Math.min(url.length, Math.max(0, Math.floor((t - 0.2) / 0.02)));
  const c = prog(t, chipAt, chipAt + 0.35, springEase);
  const breathe = 1 + 0.01 + 0.01 * Math.sin((2 * Math.PI * t) / 2.9);
  const fade = 1 - prog(t, dur - 1, dur);
  return (
    <AbsoluteFill style={{ fontFamily, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 110, paddingBottom: 100, opacity: fade }}>
      <div style={{ padding: 28, background: color.surface, border: `4px solid ${color.borderInk}`, borderRadius: 28, boxShadow: `10px 10px 0 ${color.borderInk}`, opacity: a, transform: `rotate(-1.5deg) scale(${(0.7 + 0.3 * a) * breathe})` }}>
        <Img src={staticFile(qrSrc)} style={{ display: 'block', width: 420, height: 420, imageRendering: 'pixelated' }} />
      </div>
      <div style={{ color: color.fg }}>
        <Img src={staticFile('brand/clubar-logo-1024.webp')} style={{ display: 'block', width: 168, height: 168, borderRadius: 36, border: `3px solid ${color.borderInk}`, opacity: b, transform: `scale(${0.6 + 0.4 * b})` }} />
        <div style={{ ...display, marginTop: 40, fontSize: 68, whiteSpace: 'nowrap' }}>
          {url.slice(0, n)}
          <span style={{ opacity: 0 }}>{url.slice(n)}</span>
        </div>
        <div
          style={{
            display: 'inline-block', marginTop: 36, padding: '12px 36px', fontWeight: 700, fontSize: 56, background: color.fg, color: color.spark,
            border: `3px solid ${color.borderInk}`, borderRadius: 999, boxShadow: `4px 4px 0 ${color.borderInk}`,
            opacity: c, transform: `translateY(${(1 - outSoft(c)) * -160}px) scale(${0.9 + 0.1 * c})`,
          }}
        >
          Chiiiiiii-art
        </div>
      </div>
    </AbsoluteFill>
  );
};
