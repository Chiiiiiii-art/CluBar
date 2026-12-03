import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { color } from '../tokens';
import { display, fontFamily } from '../font';
import { prog, springEase } from '../time';
import { useBeatT } from '../v6/shared';

/** 片尾時間常數（拍內秒數），音效表共用 */
export const END_T = { qr: 0, logo: 0.1, typeFrom: 0.05, typeTo: 0.45, team: 0.6 } as const;

/**
 * 片尾（F12）：左 QR 360px −1.5°；右側 Logo＋「社團聚」大標 → 網址（0.5 秒內打完）→ 製作團隊一行小字。
 * dur＝此拍秒數；最後 0.6 秒淡出，前面完整停讀 ≥ 2.5 秒。
 */
export const EndCard: React.FC<{ url: string; qrSrc: string; dur?: number }> = ({ url, qrSrc, dur = 4.5 }) => {
  const t = useBeatT();
  const a = prog(t, END_T.qr, END_T.qr + 0.3, springEase);
  const b = prog(t, END_T.logo, END_T.logo + 0.3, springEase);
  const n = Math.min(url.length, Math.max(0, Math.ceil(((t - END_T.typeFrom) / (END_T.typeTo - END_T.typeFrom)) * url.length)));
  const c = prog(t, END_T.team, END_T.team + 0.25);
  const fade = 1 - prog(t, dur - 0.6, dur);
  return (
    <AbsoluteFill style={{ fontFamily, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 120, paddingBottom: 100, opacity: fade }}>
      <div style={{ padding: 24, background: color.surface, border: `3px solid ${color.borderInk}`, borderRadius: 28, boxShadow: `8px 8px 0 ${color.borderInk}`, opacity: Math.min(1, a * 2), transform: `rotate(${-1.5 + 0.6 * Math.sin(t * 2)}deg) scale(${(0.7 + 0.3 * a) * (1 + 0.015 * Math.sin(t * 2.6))})` }}>
        <Img src={staticFile(qrSrc)} style={{ display: 'block', width: 360, height: 360, imageRendering: 'pixelated' }} />
      </div>
      <div style={{ color: color.fg }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 36, opacity: Math.min(1, b * 2), transform: `scale(${0.8 + 0.2 * b})`, transformOrigin: '0 50%' }}>
          <Img src={staticFile('brand/clubar-logo-1024.webp')} style={{ width: 140, height: 140, borderRadius: 32, border: `3px solid ${color.borderInk}`, boxShadow: `5px 5px 0 ${color.borderInk}`, transform: 'rotate(-2deg)' }} />
          <div style={{ ...display, fontSize: 120 }}>社團聚</div>
        </div>
        <div style={{ ...display, marginTop: 44, fontSize: 64, whiteSpace: 'nowrap' }}>
          {url.slice(0, n)}
          <span style={{ opacity: 0 }}>{url.slice(n)}</span>
        </div>
        <div style={{ marginTop: 32, fontWeight: 500, fontSize: 28, color: color.fgMuted, opacity: c }}>製作團隊 Chiiiiiii-art</div>
      </div>
    </AbsoluteFill>
  );
};
