import React from 'react';
import { AbsoluteFill } from 'remotion';
import { color, dotPaper } from '../tokens';
import { fontFamily } from '../font';
import { prog, springEase, useT } from '../time';

// 「標籤：內文」拆成兩行；沒有冒號就只有內文
const split = (s: string) => {
  const i = s.indexOf('：');
  return i < 0 ? { label: '', body: s } : { label: s.slice(0, i), body: s.slice(i + 1) };
};

const Lines: React.FC<{ label: string; body: string; labelSize: number; bodySize: number; strike?: boolean }> = ({ label, body, labelSize, bodySize, strike }) => {
  const deco: React.CSSProperties = strike ? { textDecoration: 'line-through', textDecorationThickness: 7, textDecorationColor: color.fg } : {};
  return (
    <>
      {label && <div style={{ fontSize: labelSize, fontWeight: 700, marginBottom: 12, ...deco }}>{label}</div>}
      <div style={{ fontSize: bodySize, fontWeight: 700, lineHeight: 1.3, ...deco }}>{body}</div>
    </>
  );
};

/** s-compare／o-compare：左邊劃掉、右邊浮現。需 3 秒（0.7 秒起劃線 0.35 秒，1.3 秒右邊彈出）；at＝起點秒數。 */
export const CompareCard: React.FC<{ before: string; after: string; at: number }> = ({ before, after, at }) => {
  const t = useT() - at;
  if (t < 0) return null;
  const b = split(before), a = split(after);
  const inL = prog(t, 0, 0.45, springEase);
  const strike = prog(t, 0.7, 1.05);
  const inR = prog(t, 1.3, 1.85, springEase);
  const arrow = prog(t, 1.15, 1.5, springEase);
  return (
    <AbsoluteFill style={{ ...dotPaper, fontFamily, justifyContent: 'center', paddingBottom: 140 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 36 }}>
        <div
          style={{
            position: 'relative', width: 780, minHeight: 320, padding: '56px 48px', boxSizing: 'border-box', background: color.surfaceSunken,
            border: `3px solid ${color.line}`, borderRadius: 28, color: color.fgMuted, opacity: inL, transform: `scale(${0.8 + 0.2 * inL})`,
          }}
        >
          <Lines label={b.label} body={b.body} labelSize={40} bodySize={52} />
          <div style={{ position: 'absolute', left: 48, top: 56, right: 48, color: 'transparent', clipPath: `inset(0 ${(1 - strike) * 100}% 0 0)`, textDecorationColor: color.fg }}>
            <Lines label={b.label} body={b.body} labelSize={40} bodySize={52} strike />
          </div>
        </div>
        <div style={{ fontSize: 80, fontWeight: 700, color: color.fg, opacity: arrow, transform: `translateX(${(1 - arrow) * -30}px)` }}>→</div>
        <div
          style={{
            width: 780, minHeight: 320, padding: '56px 48px', boxSizing: 'border-box', background: color.spark, color: color.fg,
            border: `3px solid ${color.borderInk}`, borderRadius: 28, boxShadow: `8px 8px 0 ${color.borderInk}`,
            opacity: inR, transform: `scale(${0.7 + 0.3 * inR}) rotate(${(1 - inR) * 4}deg)`,
          }}
        >
          <Lines label={a.label} body={a.body} labelSize={44} bodySize={58} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
