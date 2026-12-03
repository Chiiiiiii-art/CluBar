import React from 'react';
import { AbsoluteFill, spring, useVideoConfig } from 'remotion';
import { color } from '../tokens';
import { display, fontFamily } from '../font';
import { inOut, prog } from '../time';
import { useBeatT } from '../v6/shared';
import { ScallopStamp } from './ScallopStamp';

/** 通用人物圖示（無名字）：扇貝章＋頭肩剪影 */
export const PersonIcon: React.FC<{ size: number; state?: 'bright' | 'faint' | 'demo' }> = ({ size, state = 'demo' }) => (
  <div style={{ position: 'relative', width: size, height: size }}>
    <ScallopStamp size={size - 20} state={state} borderPx={4} shadowPx={state === 'faint' ? 0 : 8} />
    <svg viewBox="0 0 100 100" width={size - 20} height={size - 20} style={{ position: 'absolute', left: 0, top: 0 }}>
      <circle cx="50" cy="38" r="15" fill={color.fg} />
      <path d="M22 74 C22 62 34 56 50 56 C66 56 78 62 78 74 Q78 77 75 77 L25 77 Q22 77 22 74 Z" fill={color.fg} />
    </svg>
  </div>
);

/**
 * B2／B6：人物圖示＋姓名＋標籤。先在畫面中央彈出，0.5 秒起滑到左側三分之一並縮小，讓出右側。
 * 之後輕輕上下飄，不死停。
 */
export const PersonTag: React.FC<{ name: string; tag: string }> = ({ name, tag }) => {
  const t = useBeatT();
  const { fps } = useVideoConfig();
  const f = Math.round(t * fps);
  const s = spring({ frame: f, fps, config: { damping: 12, stiffness: 140 } });
  const s2 = spring({ frame: f - 8, fps, config: { damping: 14, stiffness: 140 } });
  const m = prog(t, 0.5, 1.2, inOut);
  const bob = Math.sin(t * 1.6) * 7 * m;
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 450, top: 280, width: 1020, display: 'flex', alignItems: 'center', gap: 90, transformOrigin: '0 50%', transform: `translate(${-360 * m}px, ${bob}px) scale(${1 - 0.2 * m})` }}>
        <div style={{ width: 360, height: 360, transform: `scale(${Math.max(0, s)}) rotate(${(1 - s) * -10}deg)` }}>
          <PersonIcon size={360} />
        </div>
        <div style={{ opacity: Math.min(1, Math.max(0, s2)), transform: `translateX(${(1 - s2) * 60}px)` }}>
          <div style={{ ...display, fontSize: 168, color: color.fg }}>{name}</div>
          <div
            style={{
              display: 'inline-block', marginTop: 24, transform: 'rotate(-2deg)', padding: '14px 36px', fontFamily, fontWeight: 700, fontSize: 56,
              background: color.surface, color: color.fg, border: `3px solid ${color.borderInk}`, borderRadius: 999, boxShadow: `4px 4px 0 ${color.borderInk}`,
            }}
          >
            {tag}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
