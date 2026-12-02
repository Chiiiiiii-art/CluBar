import React from 'react';
import { AbsoluteFill } from 'remotion';
import { color, dotPaper } from '../tokens';
import { fontFamily } from '../font';
import { prog, springEase, useT } from '../time';

const Mark: React.FC<{ checked: boolean; pop: number }> = ({ checked, pop }) => (
  <div
    style={{
      width: 112, height: 112, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 28, boxSizing: 'border-box',
      background: checked ? color.spark : color.surface, border: `3px solid ${color.borderInk}`, boxShadow: `4px 4px 0 ${color.borderInk}`,
      transform: `scale(${pop})`,
    }}
  >
    {checked ? (
      <svg viewBox="0 0 24 24" width={72} height={72} fill="none" stroke={color.fg} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 12.5 L10 18.5 L20 6" strokeDasharray={26} strokeDashoffset={26 * (1 - Math.min(1, pop))} />
      </svg>
    ) : (
      <span style={{ fontFamily, fontWeight: 700, fontSize: 84, lineHeight: 1, color: color.fg }}>？</span>
    )}
  </div>
);

const Legend: React.FC = () => (
  <div
    style={{
      display: 'inline-block', padding: '12px 36px', fontFamily, fontWeight: 700, fontSize: 48, color: color.fg,
      background: color.surface, border: `3px solid ${color.borderInk}`, borderRadius: 999, boxShadow: `4px 4px 0 ${color.borderInk}`,
    }}
  >
    ？＝還要問人的事
  </div>
);

/**
 * B7／B8／o-box1~3／o-compare：交接箱重演。於 Sequence 內使用，約 2 秒入場後靜止。
 * done＝已打勾的問號數（前 done 個）；最新一個打勾會彈出＋畫勾（約 0.6 秒）。done<3 時顯示圖例。
 * compact＝縮到右上角（只留三個問題與圖例，約 0.7 倍）。
 */
export const HandoverBox: React.FC<{ items: string[]; asks: [string, string, string]; done: 0 | 1 | 2 | 3; compact?: boolean; entered?: boolean }> = ({ items, asks, done, compact, entered }) => {
  const t = useT();
  const rowT = (i: number) => (compact || done > 0 ? 0.1 + i * 0.1 : 1.3 + i * 0.35); // 重演才讓問號一個個浮出
  const asksCol = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
      {asks.map((q, i) => {
        const appear = entered ? 1 : prog(t, rowT(i), rowT(i) + 0.45, springEase);
        const checked = i < done;
        const pop = checked && i === done - 1 ? prog(t, 0.2, 0.8, springEase) : 1; // 只有最新一個有動畫
        return (
          <div key={q} style={{ display: 'flex', alignItems: 'center', gap: 28, opacity: appear, transform: `translateX(${(1 - appear) * 50}px)` }}>
            <Mark checked={checked} pop={appear * pop} />
            <div style={{ fontFamily, fontWeight: 700, fontSize: 56, color: color.fg }}>{q}</div>
          </div>
        );
      })}
    </div>
  );
  const legend = done < 3 && <div style={{ opacity: entered ? 1 : prog(t, rowT(2) + 0.2, rowT(2) + 0.6) }}><Legend /></div>;

  if (compact) {
    return (
      <div
        style={{
          position: 'absolute', top: 40, right: 40, padding: '32px 36px', background: color.surface, border: `3px solid ${color.borderInk}`, borderRadius: 28,
          boxShadow: `6px 6px 0 ${color.borderInk}`, transformOrigin: 'top right', transform: 'scale(0.62)', display: 'flex', flexDirection: 'column', gap: 28, alignItems: 'flex-start',
        }}
      >
        {asksCol}
        {legend}
      </div>
    );
  }
  return (
    <AbsoluteFill style={{ ...dotPaper, alignItems: 'center', justifyContent: 'center', paddingBottom: 150, fontFamily }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 110 }}>
        <div
          style={{
            width: 560, padding: '0 40px 40px', background: color.domainSoft.recreation, border: `3px solid ${color.borderInk}`, borderRadius: 28,
            boxShadow: `8px 8px 0 ${color.borderInk}`, opacity: prog(t, 0, 0.4, springEase), transform: `scale(${0.85 + 0.15 * prog(t, 0, 0.4, springEase)})`,
          }}
        >
          <div style={{ padding: '24px 0', fontWeight: 700, fontSize: 52, color: color.fg }}>交接箱</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {items.map((it, i) => {
              const k = prog(t, 0.3 + i * 0.2, 0.75 + i * 0.2, springEase);
              return (
                <div
                  key={it}
                  style={{
                    padding: '20px 32px', fontWeight: 700, fontSize: 56, color: color.fg, background: color.surface, border: `3px solid ${color.borderInk}`,
                    borderRadius: 20, opacity: k, transform: `translateY(${(1 - k) * -40}px)`,
                  }}
                >
                  {it}
                </div>
              );
            })}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 44, alignItems: 'flex-start' }}>
          {asksCol}
          {legend}
        </div>
      </div>
    </AbsoluteFill>
  );
};
