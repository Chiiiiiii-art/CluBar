import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { color, dotPaper } from '../tokens';
import { fontFamily } from '../font';
import { prog, springEase, useT } from '../time';

/** 片尾：QR（像素放大不糊）、網址、隊名、Logo。於 Sequence 內使用，約 1.2 秒入場後靜止。 */
export const EndCard: React.FC<{ url: string; qrSrc: string }> = ({ url, qrSrc }) => {
  const t = useT();
  const a = prog(t, 0, 0.6, springEase);
  const b = prog(t, 0.3, 0.9, springEase);
  const c = prog(t, 0.6, 1.2, springEase);
  return (
    <AbsoluteFill style={{ ...dotPaper, fontFamily, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 120, paddingBottom: 140 }}>
      <div style={{ padding: 28, background: color.surface, border: `4px solid ${color.borderInk}`, borderRadius: 28, boxShadow: `10px 10px 0 ${color.borderInk}`, opacity: a, transform: `scale(${0.7 + 0.3 * a})` }}>
        <Img src={staticFile(qrSrc)} style={{ display: 'block', width: 560, height: 560, imageRendering: 'pixelated' }} />
      </div>
      <div style={{ color: color.fg }}>
        <Img src={staticFile('brand/clubar-logo-1024.webp')} style={{ display: 'block', width: 168, height: 168, borderRadius: 36, border: `3px solid ${color.borderInk}`, opacity: b, transform: `scale(${0.6 + 0.4 * b})` }} />
        <div style={{ marginTop: 40, fontWeight: 700, fontSize: 68, opacity: b, transform: `translateX(${(1 - b) * 50}px)` }}>{url}</div>
        <div
          style={{
            display: 'inline-block', marginTop: 36, padding: '12px 36px', fontWeight: 700, fontSize: 56, background: color.spark,
            border: `3px solid ${color.borderInk}`, borderRadius: 999, boxShadow: `4px 4px 0 ${color.borderInk}`, opacity: c, transform: `scale(${0.8 + 0.2 * c})`,
          }}
        >
          Chiiiiiii-art
        </div>
      </div>
    </AbsoluteFill>
  );
};
