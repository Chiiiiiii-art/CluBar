import React from 'react';
import { AbsoluteFill, spring, useVideoConfig } from 'remotion';
import { color } from '../tokens';
import { fontFamily } from '../font';
import { MUSIC } from '../timeline';
import { outSoft, prog, springEase } from '../time';
import { useBeatT, visStart } from '../v6/shared';
import { BookendBlur } from './BookendBlur';

const STOP = 4.0; // 動態牆硬停、「？」落地（相對 s-before 吸附起點）
const COUNT_AT = 4.25, COUNT_DUR = 0.7; // 119→0
const COL_W = 340, ROW = 372, COLS = 4;

export const Chip: React.FC<{ label: string; active: boolean; pop?: number; scale?: number }> = ({ label, active, pop = 1, scale = 1 }) => (
  <div
    style={{
      width: 400, height: 150, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily, fontWeight: 700, fontSize: 84,
      background: active ? color.spark : color.surfaceSunken, color: active ? color.fg : color.fgMuted,
      border: `3px solid ${active ? color.borderInk : color.line}`, borderRadius: 28, boxShadow: active ? `6px 6px 0 ${color.borderInk}` : 'none',
      transform: `scale(${(0.6 + 0.4 * pop) * (active ? 1.06 : 1) * scale})`, opacity: pop,
    }}
  >
    {label}
  </div>
);

/** 灰色占位貼文（無文字） */
export const PostCard: React.FC<{ w?: number; h?: number; v?: number; style?: React.CSSProperties }> = ({ w = COL_W, h = 320, v = 0, style }) => (
  <div style={{ width: w, height: h, background: color.surface, border: `2px solid ${color.line}`, borderRadius: 20, padding: 28, boxSizing: 'border-box', ...style }}>
    <div style={{ width: 56, height: 56, borderRadius: 28, background: color.surfaceSunken }} />
    <div style={{ marginTop: 24, height: 22, width: '85%', borderRadius: 11, background: color.surfaceSunken }} />
    <div style={{ marginTop: 16, height: 22, width: v % 2 ? '60%' : '75%', borderRadius: 11, background: color.surfaceSunken }} />
    <div style={{ marginTop: 16, height: 22, width: '40%', borderRadius: 11, background: color.surfaceSunken }} />
  </div>
);

/** s-who 右側：問句出現（at 秒）後，Dcard／IG 與占位貼文一張張往上浮起，之後仍緩慢上飄 */
export const FloatTiles: React.FC<{ at: number }> = ({ at }) => {
  const t = useBeatT();
  const items = [
    { x: 1000, y: 120, el: <Chip label="Dcard" active /> },
    { x: 1440, y: 120, el: <Chip label="IG" active={false} /> },
    { x: 1000, y: 340, el: <PostCard w={380} h={230} v={0} /> },
    { x: 1440, y: 340, el: <PostCard w={380} h={230} v={1} /> },
    { x: 1000, y: 610, el: <PostCard w={380} h={230} v={1} /> },
    { x: 1440, y: 610, el: <PostCard w={380} h={230} v={0} /> },
  ];
  return (
    <AbsoluteFill>
      {items.map((it, i) => {
        const p = prog(t, at + i * 0.14, at + i * 0.14 + 0.7, outSoft);
        const drift = Math.max(0, t - at) * 14;
        return (
          <div key={i} style={{ position: 'absolute', left: it.x, top: it.y, opacity: p, transform: `translateY(${(1 - p) * 420 - drift}px)` }}>{it.el}</div>
        );
      })}
    </AbsoluteFill>
  );
};

const PERIOD = 60 / MUSIC.bpm;
/** s-before：垂直動態牆越滾越快（帶模糊），Dcard／IG 在拍點切換；4.5 秒硬停，大「？」彈性落地，119 數到 0。 */
export const ChannelHop: React.FC<{ id?: string; at?: number }> = ({ id }) => {
  const t = useBeatT();
  const { fps } = useVideoConfig();
  const abs = (id ? visStart(id) : 0) + t;
  const active = ((Math.floor((abs + MUSIC.offset - MUSIC.firstBeat) / PERIOD) % 2) + 2) % 2; // 0 Dcard、1 IG
  const done = t >= STOP;
  const tt = Math.min(Math.max(t, 0), STOP);
  const pos = 300 * tt + 24.7 * tt ** 3; // 累積捲動 px
  const vel = done ? 0 : 300 + 1500 * (tt / STOP) ** 2; // px/s
  const wall = prog(t, -0.2, 0.4, outSoft) * (1 - 0.88 * prog(t, STOP, STOP + 0.25));
  const rise = (1 - prog(t, -0.2, 0.5, outSoft)) * 200;
  const q = spring({ frame: Math.round((t - STOP) * fps), fps, config: { damping: 9, stiffness: 120 } });
  const qv = t < STOP ? 0 : q;
  const n = Math.round(119 * (1 - prog(t, COUNT_AT, COUNT_AT + COUNT_DUR, outSoft)));
  const cnt = prog(t, COUNT_AT - 0.3, COUNT_AT, springEase);
  const rows = Math.ceil(700 / ROW) + 2;
  const wrap = rows * ROW;
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', top: 50, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 120, opacity: 1 - prog(t, STOP, STOP + 0.3) }}>
        <Chip label="Dcard" active={active === 0} />
        <Chip label="IG" active={active === 1} />
      </div>
      <div style={{ position: 'absolute', top: 240, left: 0, right: 0, height: 620, overflow: 'hidden', opacity: wall, transform: `translateY(${rise}px)` }}>
        <BookendBlur id="bk-wall" sy={vel / 55}>
          {Array.from({ length: COLS * rows }, (_, k) => {
            const c = k % COLS, r = Math.floor(k / COLS);
            const y = (((r * ROW + (c % 2) * (ROW / 2) - pos) % wrap) + wrap) % wrap - ROW;
            return <PostCard key={k} v={k} h={320} style={{ position: 'absolute', left: 232 + c * (COL_W + 36), top: y }} />;
          })}
        </BookendBlur>
      </div>
      {t >= STOP && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 150, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 90, fontFamily, fontWeight: 700, color: color.fg }}>
          <div style={{ fontSize: 520, lineHeight: 1, transform: `scale(${Math.max(0, qv)}) rotate(${(1 - qv) * -14}deg)`, opacity: Math.min(1, qv * 3) }}>？</div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 16, opacity: cnt, transform: `translateX(${(1 - cnt) * 80}px)` }}>
            <span style={{ fontSize: 300, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{n}</span>
            <span style={{ fontSize: 110 }}>個</span>
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
