import React from 'react';
import { AbsoluteFill } from 'remotion';
import { color, dotPaper } from '../tokens';
import { fontFamily } from '../font';
import { prog, springEase, useT } from '../time';

const HOP = 1.2; // 每個頻道停留秒數
const STOP = 4.8; // 貼文停止、「？」出現的時間（相對 at）
const CARD_W = 360, GAP = 48, SPEED = 560;

const Chip: React.FC<{ label: string; active: boolean; pop: number }> = ({ label, active, pop }) => (
  <div
    style={{
      width: 400, height: 160, display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily, fontWeight: 700, fontSize: 84,
      background: active ? color.spark : color.surfaceSunken,
      color: active ? color.fg : color.fgMuted,
      border: `3px solid ${active ? color.borderInk : color.line}`,
      borderRadius: 28,
      boxShadow: active ? `6px 6px 0 ${color.borderInk}` : 'none',
      transform: `scale(${(0.6 + 0.4 * pop) * (active ? 1.06 : 1)}) translateY(${active ? -8 : 0}px)`,
      opacity: pop,
    }}
  >
    {label}
  </div>
);

/** s-before：Dcard、IG 輪流切換，灰色占位貼文滑過，最後停在大「？」。需 6.2 秒；at＝起點秒數。 */
export const ChannelHop: React.FC<{ at: number }> = ({ at }) => {
  const t = useT() - at;
  if (t < 0) return null;
  const active = Math.floor(t / HOP) % 2; // 0 Dcard、1 IG
  const done = t >= STOP;
  const feedOpacity = (1 - prog(t, STOP - 0.1, STOP + 0.35)) * prog(t, 0.3, 0.7);
  const q = prog(t, STOP + 0.05, STOP + 0.65, springEase);
  const shift = Math.min(t, STOP) * SPEED;
  const n = 12;
  return (
    <AbsoluteFill style={dotPaper}>
      <div style={{ position: 'absolute', top: 120, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 120 }}>
        <Chip label="Dcard" active={!done && active === 0} pop={prog(t, 0, 0.4, springEase)} />
        <Chip label="IG" active={!done && active === 1} pop={prog(t, 0.1, 0.5, springEase)} />
      </div>
      <div style={{ position: 'absolute', top: 400, left: 0, right: 0, height: 400, overflow: 'hidden', opacity: feedOpacity }}>
        {Array.from({ length: n }, (_, i) => (
          <div
            key={i}
            style={{
              position: 'absolute', top: 40, left: 1960 + i * (CARD_W + GAP) - shift, width: CARD_W, height: 320,
              background: color.surface, border: `2px solid ${color.line}`, borderRadius: 20, padding: 28, boxSizing: 'border-box',
            }}
          >
            <div style={{ width: 56, height: 56, borderRadius: 28, background: color.surfaceSunken }} />
            <div style={{ marginTop: 28, height: 22, width: '85%', borderRadius: 11, background: color.surfaceSunken }} />
            <div style={{ marginTop: 18, height: 22, width: i % 2 ? '60%' : '75%', borderRadius: 11, background: color.surfaceSunken }} />
            <div style={{ marginTop: 18, height: 22, width: '40%', borderRadius: 11, background: color.surfaceSunken }} />
          </div>
        ))}
      </div>
      <div
        style={{
          position: 'absolute', top: 360, left: 0, right: 0, textAlign: 'center', fontFamily, fontWeight: 700, fontSize: 460, lineHeight: 1,
          color: color.fg, opacity: q, transform: `scale(${0.4 + 0.6 * q}) rotate(${(1 - q) * -12}deg)`,
        }}
      >
        ？
      </div>
    </AbsoluteFill>
  );
};
