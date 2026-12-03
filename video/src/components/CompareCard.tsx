import React from 'react';
import { AbsoluteFill, spring, useVideoConfig } from 'remotion';
import { color, dotPaper } from '../tokens';
import { fontFamily } from '../font';
import { inOut, outSoft, prog, springEase, useT } from '../time';

// 「標籤：內文」拆成兩行；沒有冒號就只有內文
const split = (s: string) => {
  const i = s.indexOf('：');
  return i < 0 ? { label: '', body: s } : { label: s.slice(0, i), body: s.slice(i + 1) };
};

const LABEL = 64, BODY = 83, A_LABEL = 70, A_BODY = 93, BIG = 190;

const Lines: React.FC<{ label: string; body: string; labelSize: number; bodySize: number; strike?: boolean; n?: { big: number; shown: number } }> = ({ label, body, labelSize, bodySize, strike, n }) => {
  const deco: React.CSSProperties = strike ? { textDecoration: 'line-through', textDecorationThickness: 10, textDecorationColor: color.fg } : {};
  // 大數字：內文裡的 N 換成計數器（字大、等寬數字，位置不跳）
  const parts = n ? body.split(String(n.big)) : [body];
  return (
    <>
      {label && <div style={{ fontSize: labelSize, fontWeight: 700, marginBottom: 14, ...deco }}>{label}</div>}
      <div style={{ fontSize: bodySize, fontWeight: 700, lineHeight: 1.3, textWrap: 'balance', ...deco }}>
        {n && parts.length === 2 ? (
          <>
            <div>{parts[0]}</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
              <span style={{ fontSize: BIG, lineHeight: 1.05, fontVariantNumeric: 'tabular-nums', minWidth: `${String(n.big).length}ch` }}>{n.shown}</span>
              <span>{parts[1]}</span>
            </div>
          </>
        ) : (
          body
        )}
      </div>
    </>
  );
};

/**
 * s-compare／o-compare：「以前」先落地、停 0.8 秒再劃掉；「現在」從右側衝進來（彈簧過衝＋spark 閃光）。需 3.2 秒；at＝起點秒數。
 * big（選填）：after 內文裡的數字改成 190px 計數器（例如 26 秒）；沒給就是一般文字，行為與舊版相容。
 */
export const CompareCard: React.FC<{ before: string; after: string; at: number; big?: number }> = ({ before, after, at, big }) => {
  const t = useT() - at;
  const { fps } = useVideoConfig();
  if (t < 0) return null;
  const b = split(before), a = split(after);
  const inL = spring({ frame: t * fps, fps, config: { damping: 14, stiffness: 140 } });
  const strike = prog(t, 1.3, 1.65);
  const arrow = prog(t, 1.75, 2.05, springEase);
  const crash = spring({ frame: (t - 1.9) * fps, fps, config: { damping: 9, stiffness: 170 } });
  const slide = prog(t, 1.6, 2.0, inOut); // 「以前」先落在中央，現在卡進場前往左讓位
  const flash = 1 - prog(t, 2.05, 2.45);
  const shown = big === undefined ? 0 : Math.round(big * outSoft(prog(t - 2.1, 0, 0.9)));
  const card: React.CSSProperties = { width: 800, minHeight: 440, padding: '56px 52px', boxSizing: 'border-box', borderRadius: 32 };
  return (
    <AbsoluteFill style={{ ...dotPaper, fontFamily, justifyContent: 'center', paddingBottom: 140 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14 }}>
        <div
          style={{
            ...card, position: 'relative', background: color.surfaceSunken, border: `3px solid ${color.line}`, color: color.fgMuted,
            opacity: Math.min(1, inL * 2), transform: `translateX(${(1 - slide) * 470}px) translateY(${(1 - inL) * -160}px) scale(${0.85 + 0.15 * inL})`,
          }}
        >
          <Lines label={b.label} body={b.body} labelSize={LABEL} bodySize={BODY} />
          <div style={{ position: 'absolute', left: 52, top: 56, right: 52, color: 'transparent', clipPath: `inset(0 ${(1 - strike) * 100}% 0 0)` }}>
            <Lines label={b.label} body={b.body} labelSize={LABEL} bodySize={BODY} strike />
          </div>
        </div>
        <div style={{ width: 112, textAlign: 'center', fontSize: 110, fontWeight: 700, color: color.fg, opacity: arrow, transform: `translateX(${(1 - arrow) * -30}px)` }}>→</div>
        <div
          style={{
            ...card, position: 'relative', background: color.spark, color: color.fg, border: `3px solid ${color.borderInk}`, boxShadow: `10px 10px 0 ${color.borderInk}`,
            opacity: t < 1.9 ? 0 : 1, transform: `translateX(${(1 - crash) * 1100}px) rotate(${(1 - crash) * 5}deg)`,
          }}
        >
          <Lines label={a.label} body={a.body} labelSize={A_LABEL} bodySize={A_BODY} n={big === undefined ? undefined : { big, shown }} />
          <div style={{ position: 'absolute', inset: -3, borderRadius: 32, background: color.surface, opacity: flash * 0.9, pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', inset: -3, borderRadius: 32, boxShadow: `0 0 0 ${(1 - flash) * 48}px ${color.spark}`, opacity: flash, pointerEvents: 'none' }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
