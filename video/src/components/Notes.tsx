import React from 'react';
import { interpolate } from 'remotion';
import { fontFamily } from '../font';
import { color } from '../tokens';
import { useT } from '../time';

const fade = (t: number, a: number, b: number, d = 0.3) =>
  interpolate(t, [a, a + d, b - d, b], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

/** A7：左下來源小字 */
export const SourceNote: React.FC<{ start: number; end: number; text: string }> = ({ start, end, text }) => {
  const t = useT();
  if (t < start || t >= end) return null;
  return (
    <div style={{ position: 'absolute', left: 96, bottom: 56, fontFamily, fontWeight: 500, fontSize: 28, color: color.fgMuted, opacity: fade(t, start, end) }}>
      {text}
    </div>
  );
};

/** A8：右上「等待時間已剪短」標籤 */
export const CornerNote: React.FC<{ start: number; end: number; text?: string }> = ({ start, end, text = '等待時間已剪短' }) => {
  const t = useT();
  if (t < start || t >= end) return null;
  return (
    <div
      style={{
        position: 'absolute',
        right: 64,
        top: 48,
        fontFamily,
        fontWeight: 500,
        fontSize: 22,
        color: color.fgMuted,
        background: color.surface,
        border: `1px solid ${color.line}`,
        borderRadius: 8,
        padding: '6px 14px',
        opacity: fade(t, start, end, 0.15),
      }}
    >
      {text}
    </div>
  );
};

export const SOURCE_119 = '資料：中大課外組社團總覽＋團隊公開頁盤點（未登入檢視），2026/11/30';
