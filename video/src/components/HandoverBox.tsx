import React from 'react';
import { AbsoluteFill } from 'remotion';
import { color, dotPaper } from '../tokens';
import { fontFamily } from '../font';
import { inOut, prog, springEase, useT } from '../time';

// ---- 版面常數（全部寫死，不量測：大版 → 右上角縮小版用同一個物件補間）----
const PW = 666; // 問題面板外寬（含框）
const PAD = '32px 36px';
const MARK = 112;
const GAP = 28;
const LEG_H = 78;
export const HB_SCALE = 0.62;
/** 大版（o-before）面板左上角 */
export const HB_BIG = { x: 962, y: 178 };
/** 縮小版（右上角）面板左上角 */
export const HB_COMPACT = { x: 1920 - 40 - PW * HB_SCALE, y: 40 };
/** 第 i 個問號在大版畫面上的中心（拍內座標） */
export const hbMarkCenter = (i: number, k = 0) => {
  const lx = 36 + MARK / 2, ly = 32 + i * (MARK + GAP) + MARK / 2; // 面板內（左上算起）
  const s = 1 + (HB_SCALE - 1) * k;
  return { x: HB_BIG.x + (HB_COMPACT.x - HB_BIG.x) * k + lx * s, y: HB_BIG.y + (HB_COMPACT.y - HB_BIG.y) * k + ly * s };
};

const Mark: React.FC<{ checked: boolean; pop: number; wobble?: number; pulse?: number }> = ({ checked, pop, wobble = 0, pulse = 0 }) => (
  <div
    style={{
      width: MARK, height: MARK, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 28, boxSizing: 'border-box',
      background: checked ? color.spark : color.surface, border: `3px solid ${color.borderInk}`, boxShadow: `4px 4px 0 ${color.borderInk}`,
      transform: `scale(${pop * (1 + 0.16 * pulse)}) rotate(${wobble}deg)`,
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
      boxSizing: 'border-box', height: LEG_H, padding: '12px 36px', lineHeight: '48px', whiteSpace: 'nowrap', fontFamily, fontWeight: 700, fontSize: 48, color: color.fg,
      background: color.surface, border: `3px solid ${color.borderInk}`, borderRadius: 999, boxShadow: `4px 4px 0 ${color.borderInk}`,
    }}
  >
    ？＝還要問人的事
  </div>
);

/** 0→1→0 的短脈衝（t 在 [a, a+d] 內）；在別的時間為 0 */
const bump = (t: number, a: number, d: number) => Math.sin(Math.PI * prog(t, a, a + d));

/**
 * B7／B8／o-box1~3／o-compare：交接箱重演。於 Sequence 內使用，t 為該 Sequence 內秒數。
 * done＝已打勾的問號數（前 done 個）；尚未 settled 的打勾在 popAt 起彈出＋畫勾（約 0.6 秒）。done<3 時顯示圖例。
 * fly＝0 大版（o-before）→ 1 右上角縮小版；中間值＝同一個面板飛過去（S3）。compact＝fly 1。
 * bare＝不畫點陣紙底（疊在別的畫面上時用）。settled＝前幾個打勾已經播完彈出動畫（其餘的從 popAt 起彈出）。
 * wobble＝問號輕輕搖；fires[i]＝第 i 個問號「射出氣泡」的時間（問號跟著彈一下）。
 * hero＝第三個打勾飛到畫面中心的進度 0..1（S10 高潮）；burst＝第三個打勾的 spark 閃光擴散進度 0..1（S4）。
 * pulse＝三個打勾在這個秒數同步閃一次。
 */
export const HandoverBox: React.FC<{
  items: string[]; asks: [string, string, string]; done: 0 | 1 | 2 | 3; compact?: boolean; entered?: boolean; fly?: number; bare?: boolean; settled?: number; popAt?: number;
  wobble?: boolean; fires?: number[][]; hero?: number; burst?: number; pulse?: number;
}> = ({ items, asks, done, compact, entered, fly = 0, bare, settled = 0, popAt = 0.2, wobble, fires, hero = 0, burst = 0, pulse }) => {
  const t = useT();
  const k = compact ? 1 : fly;
  const ent = entered || k > 0;
  const rowT = (i: number) => (k > 0 || done > 0 ? 0.1 + i * 0.1 : 1.3 + i * 0.35); // 重演才讓問號一個個浮出
  const s = 1 + (HB_SCALE - 1) * k;
  const showLegend = done < 3;
  const legendIn = ent ? 1 : prog(t, rowT(2) + 0.2, rowT(2) + 0.6);
  const hs = hero * 3.6; // 第三個打勾放大倍率增量
  const c3 = hbMarkCenter(2, 1);
  const heroDx = (960 - c3.x) / HB_SCALE, heroDy = (480 - c3.y) / HB_SCALE;

  const asksCol = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: GAP }}>
      {asks.map((q, i) => {
        const appear = ent ? 1 : prog(t, rowT(i), rowT(i) + 0.45, springEase);
        const checked = i < done;
        const pop = checked && i >= settled ? prog(t, popAt, popAt + 0.6, springEase) : 1; // 還沒 settled 的打勾（通常只有最新一個）才播彈出動畫
        const f = fires?.[i] ?? [];
        const pl = f.reduce((m, a) => Math.max(m, bump(t, a, 0.3)), 0);
        const wob = wobble && !checked ? Math.sin(t * 7.5 + i * 2.1) * 7 * prog(t, rowT(i) + 0.4, rowT(i) + 0.8) : 0;
        const pu = checked && pulse !== undefined ? bump(t, pulse + i * 0.1, 0.45) : 0;
        const isHero = i === 2 && hero > 0 && checked;
        return (
          <div key={q} style={{ display: 'flex', alignItems: 'center', gap: GAP, opacity: appear, transform: `translateX(${(1 - appear) * 50}px)` }}>
            <div style={{ position: 'relative', zIndex: isHero ? 9 : 0, transform: isHero ? `translate(${heroDx * hero}px, ${heroDy * hero}px) scale(${1 + hs})` : undefined }}>
              <Mark checked={checked} pop={appear * pop} wobble={wob} pulse={Math.max(pl, pu)} />
            </div>
            <div style={{ fontFamily, fontWeight: 700, fontSize: 56, color: color.fg, whiteSpace: 'nowrap' }}>{q}</div>
          </div>
        );
      })}
    </div>
  );

  const left = HB_BIG.x + (HB_COMPACT.x - HB_BIG.x) * k, top = HB_BIG.y + (HB_COMPACT.y - HB_BIG.y) * k;
  const boxIn = prog(t, 0, 0.4, springEase);
  const kOut = prog(k, 0, 0.45, inOut);
  const cx3 = c3.x, cy3 = c3.y;
  const R = 2300 * prog(burst, 0, 1, (x) => x * x);

  return (
    <AbsoluteFill style={{ ...(bare || k > 0 ? null : dotPaper), fontFamily }}>
      {/* 左：交接箱本體（飛走時淡出） */}
      <div
        style={{
          position: 'absolute', left: 292, top: 465, width: 560, padding: '0 40px 40px', boxSizing: 'border-box', background: color.domainSoft.recreation, border: `3px solid ${color.borderInk}`, borderRadius: 28,
          boxShadow: `8px 8px 0 ${color.borderInk}`, opacity: (ent ? 1 : boxIn) * (1 - kOut), transform: `translate(${-60 * kOut}px, -50%) scale(${ent ? 1 : 0.85 + 0.15 * boxIn})`,
          visibility: kOut >= 1 ? 'hidden' : 'visible',
        }}
      >
        <div style={{ padding: '24px 0', fontWeight: 700, fontSize: 52, color: color.fg }}>交接箱</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {items.map((it, i) => {
            const e = ent ? 1 : prog(t, 0.15 + i * 0.12, 0.55 + i * 0.12, springEase);
            return (
              <div
                key={it}
                style={{
                  padding: '20px 32px', fontWeight: 700, fontSize: 56, color: color.fg, background: color.surface, border: `3px solid ${color.borderInk}`,
                  borderRadius: 20, opacity: e, transform: `translateY(${(1 - e) * -40}px)`,
                }}
              >
                {it}
              </div>
            );
          })}
        </div>
      </div>

      {/* 第三個打勾的 spark 閃光：從打勾位置擴散到全畫面（疊在畫面上、面板之下） */}
      {burst > 0 && <div style={{ position: 'absolute', inset: 0, background: color.spark, clipPath: `circle(${R}px at ${cx3}px ${cy3}px)` }} />}

      {/* 右：問題面板（同一個物件，從大版飛到右上角） */}
      <div
        style={{
          position: 'absolute', left, top, width: PW, boxSizing: 'border-box', padding: PAD, transformOrigin: '0 0', transform: `scale(${s})`,
          display: 'flex', flexDirection: 'column', gap: GAP, alignItems: 'flex-start',
        }}
      >
        <div
          style={{
            position: 'absolute', inset: 0, background: color.surface, border: `3px solid ${color.borderInk}`, borderRadius: 28, boxShadow: `6px 6px 0 ${color.borderInk}`, opacity: prog(k, 0, 0.5),
          }}
        />
        <div style={{ position: 'relative' }}>{asksCol}</div>
        {showLegend && <div style={{ position: 'relative', opacity: legendIn }}><Legend /></div>}
      </div>
    </AbsoluteFill>
  );
};
