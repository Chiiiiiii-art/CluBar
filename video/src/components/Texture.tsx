import React from 'react';
import { AbsoluteFill, random, useCurrentFrame, useVideoConfig } from 'remotion';
import { color } from '../tokens';
import { CHECK } from './Cam';

/** 點陣紙漂移：以 CSS 變數餵給 tokens.dotPaper 的 backgroundPosition，約 6 px/s（斜向），純函數 of frame */
export const useDrift = (): React.CSSProperties => {
  const t = (useCurrentFrame() / useVideoConfig().fps) * (CHECK ? 0 : 1);
  return { ['--dx' as string]: `${(t * 4.8).toFixed(2)}px`, ['--dy' as string]: `${(t * 3.6).toFixed(2)}px` };
};

/** S2 質感疊層（蓋在各拍之上、字幕之下）：顆粒 opacity 0.06、每 2 格換種子；暗角。只用 token 色 */
export const Texture: React.FC = () => {
  const f = useCurrentFrame();
  if (CHECK) return null;
  const seed = Math.floor(random(`grain-${Math.floor(f / 2)}`) * 10000);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <svg width="100%" height="100%" style={{ position: 'absolute', inset: 0, opacity: 0.06 }}>
        <filter id="grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={seed} result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.8 0 0 0 -0.4" result="a" />
          <feFlood floodColor={color.fg} result="ink" />
          <feComposite in="ink" in2="a" operator="in" />
        </filter>
        <rect width="100%" height="100%" fill={color.fg} filter="url(#grain)" />
      </svg>
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse at center, transparent 58%, color-mix(in oklab, ${color.fg} 14%, transparent) 100%)` }} />
    </AbsoluteFill>
  );
};
