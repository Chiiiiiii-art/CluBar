import React from 'react';
import { color } from '../tokens';
import { prog, useT } from '../time';

/** A11：marker＝「零基礎」主線用的 spark 螢光底（multiply，文字照常看得到）＋深墨邊。
 * cobalt 3px 強調框，圓角 12px，200ms 沿周長畫出；座標用錄影 CSS px，zoom 用來維持成片上 3px。 */
export const HighlightBox: React.FC<{ x: number; y: number; w: number; h: number; start: number; end: number; zoom: number; marker?: boolean }> = ({ x, y, w, h, start, end, zoom, marker }) => {
  const t = useT();
  if (t < start || t >= end) return null;
  const k = prog(t, start, start + 0.2);
  const sw = 3 / zoom, r = Math.min(12 / zoom, h / 2);
  const per = 2 * (w + h);
  return (
    <svg style={{ position: 'absolute', left: x, top: y, overflow: 'visible' }} width={w} height={h}>
      {marker && <rect x={0} y={0} width={w} height={h} rx={r} fill={color.spark} style={{ mixBlendMode: 'multiply' }} opacity={prog(t, start, start + 0.3)} />}
      <rect x={0} y={0} width={w} height={h} rx={r} fill="none" stroke={marker ? color.borderInk : color.cobalt} strokeWidth={sw} strokeDasharray={per} strokeDashoffset={per * (1 - k)} />
    </svg>
  );
};
