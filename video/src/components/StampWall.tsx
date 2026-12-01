import React, { useMemo } from 'react';
import { random } from 'remotion';
import { inOut, prog, springEase, useT } from '../time';
import { ScallopStamp } from './ScallopStamp';
import { EntryStub } from './EntryStub';
import { flicker } from './Flicker';
import { CUT } from '../timeline';

// 牆面：7 列 × 17 欄，章 72px、間距 24px → 1608×648，牆頂 y=120，水平置中
export const WALL = { cols: 17, rows: 7, size: 72, gap: 24, top: 120 } as const;
const WALL_W = WALL.cols * WALL.size + (WALL.cols - 1) * WALL.gap;
const WALL_H = WALL.rows * WALL.size + (WALL.rows - 1) * WALL.gap;
export const WALL_LEFT = (1920 - WALL_W) / 2;
export const WALL_CENTER = { x: 960, y: WALL.top + WALL_H / 2 };

type Kind = 'entry' | 'flicker' | 'quiet' | 'faint';
type Stamp = { x: number; y: number; kind: Kind; popDelay: number; order: number; phase: number };

/** 固定種子洗牌：76 亮（42 入口／27 微閃／7 不閃）＋43 淡。位置與任何排序無關。 */
export function buildWall(): Stamp[] {
  const n = WALL.cols * WALL.rows;
  const idx = Array.from({ length: n }, (_, i) => i).sort((a, b) => random(`wall-${a}`) - random(`wall-${b}`));
  const kindOf = new Map<number, [Kind, number]>();
  idx.forEach((cell, r) => kindOf.set(cell, [r < 42 ? 'entry' : r < 69 ? 'flicker' : r < 76 ? 'quiet' : 'faint', r]));
  const maxD = Math.hypot(WALL_W / 2, WALL_H / 2);
  const stamps = Array.from({ length: n }, (_, cell) => {
    const c = cell % WALL.cols, r = Math.floor(cell / WALL.cols);
    const x = WALL_LEFT + c * (WALL.size + WALL.gap);
    const y = WALL.top + r * (WALL.size + WALL.gap);
    const d = Math.hypot(x + WALL.size / 2 - WALL_CENTER.x, y + WALL.size / 2 - WALL_CENTER.y) / maxD;
    const [kind, order] = kindOf.get(cell)!;
    return { x, y, kind, order, popDelay: d * 0.7, phase: random(`phase-${cell}`) * Math.PI * 2 };
  });
  // 自我檢查：數量必須和盤點表一致
  const count = (k: Kind) => stamps.filter((s) => s.kind === k).length;
  if (count('entry') !== 42 || count('flicker') !== 27 || count('quiet') !== 7 || count('faint') !== 43)
    throw new Error('StampWall 數量不符 42/27/7/43');
  return stamps;
}

/** A2：119 枚扇貝章牆（第一幕 0–20 秒的全部章面動作） */
export const StampWall: React.FC = () => {
  const t = useT();
  const stamps = useMemo(buildWall, []);
  const camera = 1 + 0.04 * prog(t, CUT.push, CUT.push + 3, inOut);
  const fadeFaint = prog(t, CUT.fadeFaint, CUT.fadeFaint + 0.4);
  const press = Math.sin(Math.PI * prog(t, CUT.fadeFaint, CUT.fadeFaint + 0.4)) * 2;
  // CUT.dim（約 10.5）起沒有入口的章降到 55%，CUT.flicker（約 14.0）回滿
  const dim = 1 - 0.45 * prog(t, CUT.dim, CUT.dim + 0.3) * (1 - prog(t, CUT.flicker, CUT.flicker + 0.3));
  const recede = prog(t, CUT.recede, CUT.recede + 0.5, inOut);
  const entries = stamps.filter((s) => s.kind === 'entry').sort((a, b) => a.order - b.order);

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        transform: `scale(${camera})`,
        transformOrigin: `${WALL_CENTER.x}px ${WALL_CENTER.y}px`,
        opacity: (1 - 0.6 * recede) * (1 - prog(t, CUT.peelOut, CUT.peelEnd)), // 21.0 前淡出，交給錄影
        filter: recede > 0 ? `blur(${6 * recede}px)` : undefined,
      }}
    >
      {stamps.map((s, i) => {
        const pop = springEase(prog(t, s.popDelay, s.popDelay + 0.3));
        const isFaint = s.kind === 'faint';
        const glow = s.kind === 'flicker' ? flicker(t, CUT.flicker, s.phase) : 0;
        const op = s.kind === 'entry' ? 1 : dim;
        const base: React.CSSProperties = { position: 'absolute', left: s.x, top: s.y };
        const tf = `translateY(${isFaint ? 0 : press}px) scale(${pop})`;
        return (
          <div key={i} style={{ ...base, opacity: op, transform: tf, transformOrigin: '36px 36px' }}>
            {(!isFaint || fadeFaint < 1) && (
              <ScallopStamp
                size={WALL.size}
                state="bright"
                glow={glow}
                shadowPx={recede > 0 ? 0 : 3}
                style={{ position: 'absolute', left: -2.25, top: -2.25, opacity: isFaint ? 1 - fadeFaint : 1 }}
              />
            )}
            {isFaint && fadeFaint > 0 && (
              <ScallopStamp size={WALL.size} state="faint" style={{ position: 'absolute', left: -2.25, top: -2.25, opacity: 0.7 * fadeFaint }} />
            )}
          </div>
        );
      })}
      {entries.map((s, j) => {
        const a = CUT.stubs + j * 0.06;
        const k = springEase(prog(t, a, a + 0.32));
        if (k <= 0) return null;
        return (
          <EntryStub
            key={`stub-${j}`}
            style={{
              position: 'absolute',
              left: s.x + WALL.size - 24,
              top: s.y + WALL.size - 14,
              transform: `translateY(${press}px) rotate(-8deg) scale(${k})`,
              transformOrigin: '20px 12px',
            }}
          />
        );
      })}
    </div>
  );
};
