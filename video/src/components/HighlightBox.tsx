import React from 'react';
import { color } from '../tokens';
import { prog, useT } from '../time';

/** A11：cobalt 3px 強調框，圓角 12px，200ms 沿周長畫出；座標用錄影 CSS px，zoom 用來維持成片上 3px。 */
export const HighlightBox: React.FC<{ x: number; y: number; w: number; h: number; start: number; end: number; zoom: number }> = ({ x, y, w, h, start, end, zoom }) => {
  const t = useT();
  if (t < start || t >= end) return null;
  const k = prog(t, start, start + 0.2);
  const sw = 3 / zoom, r = 12 / zoom;
  const per = 2 * (w + h);
  return (
    <svg style={{ position: 'absolute', left: x, top: y, overflow: 'visible' }} width={w} height={h}>
      <rect x={0} y={0} width={w} height={h} rx={r} fill="none" stroke={color.cobalt} strokeWidth={sw} strokeDasharray={per} strokeDashoffset={per * (1 - k)} />
    </svg>
  );
};
