import React from 'react';
import { color } from '../tokens';
import { outSoft, inOut, prog, springEase } from '../time';
import { useBeatT } from '../v6/shared';
import { PersonIcon } from './PersonTag';

/** 學士帽（SVG，純圖形無字） */
const Cap: React.FC<{ size: number }> = ({ size }) => (
  <svg viewBox="0 0 100 100" width={size} height={size}>
    <path d="M50 18 L96 38 L50 58 L4 38 Z" fill={color.fg} stroke={color.borderInk} strokeWidth={3} strokeLinejoin="round" />
    <path d="M26 52 L26 72 Q50 86 74 72 L74 52 L50 64 Z" fill={color.fg} />
    <path d="M90 41 L90 70" stroke={color.spark} strokeWidth={5} strokeLinecap="round" />
    <circle cx="90" cy="73" r="5" fill={color.spark} />
  </svg>
);

/** o-who 右側：無名人物圖示滑入 → 學士帽印章蓋下 → 往右漂走、淡出（畢業）。at＝進場、stamp＝蓋章、leave＝離開（拍內秒數） */
export const BookendGrad: React.FC<{ at: number; stamp: number; leave: number }> = ({ at, stamp, leave }) => {
  const t = useBeatT();
  const a = prog(t, at, at + 0.6, springEase);
  const st = prog(t, stamp, stamp + 0.28, outSoft); // 印章由大縮到定位
  const lv = prog(t, leave, leave + 1.3, inOut);
  const hit = prog(t, stamp + 0.28, stamp + 0.5);
  return (
    <div
      style={{
        position: 'absolute', left: 1180, top: 300, width: 360, height: 360, opacity: Math.max(0, a) * (1 - lv),
        transform: `translate(${(1 - a) * 200 + lv * 420}px, ${Math.sin(t * 1.6) * 7}px) scale(${(0.85 + 0.15 * a) * (1 - 0.25 * lv)})`,
      }}
    >
      <PersonIcon size={360} state="faint" />
      {t >= stamp && (
        <div style={{ position: 'absolute', left: 110, top: -105, opacity: st, transform: `rotate(-12deg) scale(${2.2 - 1.2 * st + 0.08 * Math.sin(hit * Math.PI)})` }}>
          <Cap size={240} />
        </div>
      )}
    </div>
  );
};
