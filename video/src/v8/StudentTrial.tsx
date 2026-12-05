import React from 'react';
import { AbsoluteFill, Audio, Easing, Img, interpolate, staticFile } from 'remotion';
import { color, dotPaper } from '../tokens';
import { display, fontFamily } from '../font';
import { prog, useT } from '../time';

/**
 * V8 試作（15 秒）：學生一句話找到社課 → 點進活動 → 卡位。
 * 介面全部用程式重做（不推截圖），鏡頭跟著焦點走，零字卡。
 * 世界座標＝1920×1080 的網頁；Camera 把 (cx, cy) 放到畫面中央、放大 z 倍。
 */
export const TRIAL_SEC = 16;

export const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
export const easeIn = Easing.bezier(0.6, 0, 0.9, 0.35);
export const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const ui = { fontFamily, fontWeight: 500 } as const;
export const bold = { fontFamily, fontWeight: 700 } as const;

// ───────────────────────── 鏡頭與游標軌跡 ─────────────────────────

export type Pose = { cx: number; cy: number; z: number };
/** 一段運鏡：t0→t1 從前一個姿勢移到 to（縮放在 log 空間內插，推近拉遠速度一致） */
export type Move = { t0: number; t1: number; to: Pose; ease?: (x: number) => number };
export const track = (t: number, start: Pose, moves: Move[]): Pose => {
  let p = start;
  for (const m of moves) {
    if (t <= m.t0) break;
    const k = prog(t, m.t0, m.t1, m.ease ?? easeInOut);
    p = { cx: lerp(p.cx, m.to.cx, k), cy: lerp(p.cy, m.to.cy, k), z: Math.exp(lerp(Math.log(p.z), Math.log(m.to.z), k)) };
    if (t < m.t1) break;
  }
  return p;
};
/** 手持感：鏡頭永遠有一點點漂，畫面不會死掉 */
export const drift = (t: number, p: Pose): Pose => ({
  cx: p.cx + 7 * Math.sin(t * 0.7),
  cy: p.cy + 4 * Math.sin(t * 0.93 + 1),
  z: p.z * (1 + 0.006 * Math.sin(t * 0.55)),
});
export const camStyle = (p: Pose): React.CSSProperties => ({
  position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, transformOrigin: '0 0',
  transform: `translate(960px, 540px) scale(${p.z}) translate(${-p.cx}px, ${-p.cy}px)`,
});

export type Way = { t: number; x: number; y: number };
/** 游標：路點之間走弧線（不走直線），停下來才按 */
export const cursorAt = (t: number, ways: Way[]) => {
  if (t <= ways[0].t) return ways[0];
  for (let i = 0; i < ways.length - 1; i++) {
    const a = ways[i], b = ways[i + 1];
    if (t <= b.t) {
      const k = easeInOut(clamp01((t - a.t) / (b.t - a.t)));
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      const arc = Math.sin(Math.PI * k) * Math.min(120, len * 0.18);
      return { t, x: lerp(a.x, b.x, k) - (dy / len) * arc, y: lerp(a.y, b.y, k) + (dx / len) * arc };
    }
  }
  return ways[ways.length - 1];
};
export const Cursor: React.FC<{ x: number; y: number; z: number; press: number; o: number }> = ({ x, y, z, press, o }) => {
  const s = 1.15 * Math.pow(z, 0.55) * (1 - 0.14 * press);
  return (
    <svg width={40} height={48} viewBox="0 0 40 48" style={{ position: 'absolute', left: x, top: y, transformOrigin: '4px 3px', transform: `translate(-4px,-3px) scale(${s})`, opacity: o, overflow: 'visible', filter: 'drop-shadow(0 3px 4px rgba(0,0,0,0.25))' }}>
      <path d="M4 3 L4 37 L13 29 L19 43 L25 40 L19 27 L31 27 Z" fill={color.fg} stroke={color.surface} strokeWidth={2.6} strokeLinejoin="round" />
    </svg>
  );
};
/** 按下去的一瞬間：0→1→0 */
export const pressAt = (t: number, at: number) => prog(t, at - 0.08, at, easeOut) * (1 - prog(t, at + 0.06, at + 0.22, easeOut));

// ───────────────────────── 共用小元件 ─────────────────────────

/** 產品的觸感按鈕：硬陰影，按下時往右下沉、陰影收起 */
export const TactileBtn: React.FC<{ w: number; h: number; press: number; bg: string; fg: string; fs: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ w, h, press, bg, fg, fs, children, style }) => {
  const off = 5 * (1 - press);
  return (
    <div style={{ width: w, height: h, borderRadius: 16, background: bg, color: fg, border: `3px solid ${color.borderInk}`, boxShadow: `${off}px ${off}px 0 ${color.borderInk}`, transform: `translate(${5 - off}px, ${5 - off}px)`, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, fontSize: fs, ...bold, boxSizing: 'border-box', ...style }}>
      {children}
    </div>
  );
};
/** 強調：亮黃底從左掃到右墊在字後面，再套一圈深墨框（框隨底一起長出） */
export const Brush: React.FC<{ k: number; pad?: number }> = ({ k, pad = 6 }) => (
  <span style={{ position: 'absolute', left: -pad, right: -pad, top: -pad / 2, bottom: -pad / 2, zIndex: -1, borderRadius: 10, background: color.spark, border: `2.5px solid ${color.borderInk}`, transformOrigin: '0 50%', transform: `scaleX(${Math.min(1, k * 1.15)})`, opacity: Math.min(1, k * 3) }} />
);
export const Sparkle: React.FC<{ size: number; spin: number; tone: string }> = ({ size, spin, tone }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ transform: `rotate(${spin * 180}deg) scale(${1 + 0.18 * Math.sin(spin * Math.PI * 4)})`, flexShrink: 0 }}>
    <path d="M12 2 C12.8 8 16 11.2 22 12 C16 12.8 12.8 16 12 22 C11.2 16 8 12.8 2 12 C8 11.2 11.2 8 12 2 Z" fill="none" stroke={tone} strokeWidth={2} strokeLinejoin="round" />
  </svg>
);
export const SearchIcon: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke={color.fgMuted} strokeWidth={2.4} /><path d="M15.5 15.5 L21 21" stroke={color.fgMuted} strokeWidth={2.4} strokeLinecap="round" /></svg>
);
export const Check: React.FC<{ k: number; size: number; tone: string }> = ({ k, size, tone }) => (
  <svg width={size} height={size} viewBox="0 0 24 24"><path d="M4 12.5 L10 18 L20 6" pathLength={1} fill="none" stroke={tone} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={1} strokeDashoffset={1 - k} /></svg>
);
/** 骨架閃光：AI 還在找 */
export const Shimmer: React.FC<{ t: number; w: number; h: number; r?: number; style?: React.CSSProperties }> = ({ t, w, h, r = 12, style }) => {
  const x = ((t * 0.9) % 1) * (w + 400) - 200;
  return (
    <div style={{ width: w, height: h, borderRadius: r, background: color.surfaceSunken, overflow: 'hidden', position: 'relative', ...style }}>
      <div style={{ position: 'absolute', top: 0, bottom: 0, left: x - 150, width: 300, background: `linear-gradient(90deg, transparent, ${color.surface}, transparent)`, opacity: 0.7 }} />
    </div>
  );
};

// ───────────────────────── 第一段：搜尋頁 ─────────────────────────

const QUERY = '想學畫畫，沒有基礎，只有晚上有空';
const REASON: { s: string; mark?: boolean }[] = [
  { s: '零基礎', mark: true }, { s: '可參加的繪畫社課，' }, { s: '晚上舉辦', mark: true }, { s: '。' },
];
const REASON_LEN = REASON.reduce((n, p) => n + p.s.length, 0);

const BAR = { x: 260, w: 1400, h: 104, y0: 488, y1: 92, fs: 40 };
const BTN = { w: 150, h: 74 };
const CARD = { w: 420, gap: 48, y: 236, pad: 14 };
const cardX = (i: number) => 960 - (3 * CARD.w + 2 * CARD.gap) / 2 + i * (CARD.w + CARD.gap);
const CARDS = [
  { photo: { src: 'stills/result.png', crop: { x: 36, y: 30, w: 654, h: 880, W: 726, H: 1298 } }, kind: '實作作品', title: '期初社課廣告顏料星空畫作分享，零基礎也能畫出漸層夜色' },
  { photo: { src: 'stills/ev-photo.png', crop: { x: 0, y: 0, w: 676, h: 508, W: 676, H: 508 } }, kind: '活動', title: '週四晚間自由水彩速寫＆無壓力畫室' },
  { photo: { src: 'stills/art-calendar-poster.jpg', crop: { x: 0, y: 0, w: 1414, h: 2000, W: 1414, H: 2000 } }, kind: '海報', title: '本學期社課行事曆' },
];
const photoH = (i: number) => {
  const c = CARDS[i].photo.crop;
  return ((CARD.w - 2 * CARD.pad) * c.h) / c.w;
};
// 每個時間點（秒）
const S = {
  typeAt: 0.4, typePer: 0.155,
  cursorIn: 3.15, press1: 4.0,
  barMove: [4.25, 5.05] as const,
  skel: 4.95, reveal: [5.6, 5.8, 6.0],
  reasonAt: 6.95, reasonPer: 0.06,
  brushAt: 8.25,
  press2: 9.35, dive: [9.45, 9.95] as const,
};
const typedChars = (t: number) => {
  let n = 0;
  for (let i = 0; i < QUERY.length; i++) {
    // 打字節奏不均勻：標點後停一下
    const at = S.typeAt + i * S.typePer + (i > 4 ? 0.12 : 0) + (i > 9 ? 0.12 : 0);
    if (t >= at) n = i + 1;
  }
  return n;
};
const lastTypeAt = S.typeAt + (QUERY.length - 1) * S.typePer + 0.24;

const SearchBar: React.FC<{ t: number; press: number }> = ({ t, press }) => {
  const n = typedChars(t);
  const caretOn = t < lastTypeAt + 0.1 ? 1 : Math.sin(t * Math.PI * 2 * 1.2) > 0 ? 1 : 0;
  const caret = t < S.press1 ? caretOn : 0;
  const empty = n === 0;
  return (
    <div style={{ width: BAR.w, height: BAR.h, borderRadius: 26, background: color.surface, border: `3px solid ${color.borderInk}`, boxShadow: `6px 6px 0 ${color.borderInk}`, display: 'flex', alignItems: 'center', padding: '0 14px 0 34px', boxSizing: 'border-box', gap: 22 }}>
      <SearchIcon size={40} />
      <div style={{ flex: 1, fontSize: BAR.fs, color: empty ? color.fgMuted : color.fg, ...ui, display: 'flex', alignItems: 'center', whiteSpace: 'nowrap' }}>
        {empty ? '' : QUERY.slice(0, n)}
        <span style={{ display: 'inline-block', width: 3, height: BAR.fs * 1.1, marginLeft: 3, background: color.fg, opacity: caret }} />
      </div>
      <TactileBtn w={BTN.w} h={BTN.h} press={press} bg={color.brand} fg={color.onBrand} fs={32}>
        {t > S.press1 + 0.1 && t < S.reveal[0] ? <Sparkle size={34} spin={(t - S.press1) * 1.6} tone={color.onBrand} /> : '搜尋'}
      </TactileBtn>
    </div>
  );
};

const Photo: React.FC<{ i: number; w: number }> = ({ i, w }) => {
  const c = CARDS[i].photo.crop;
  const k = w / c.w;
  return (
    <div style={{ width: w, height: c.h * k, overflow: 'hidden', borderRadius: 16, position: 'relative' }}>
      <Img src={staticFile(CARDS[i].photo.src)} style={{ position: 'absolute', left: -c.x * k, top: -c.y * k, width: c.W * k, height: c.H * k }} />
    </div>
  );
};

const ResultCard: React.FC<{ i: number; t: number; hover: number }> = ({ i, t, hover }) => {
  const inner = CARD.w - 2 * CARD.pad;
  const rv = prog(t, S.reveal[i], S.reveal[i] + 0.55, easeOut);
  const skelIn = prog(t, S.skel + i * 0.08, S.skel + i * 0.08 + 0.4, easeOut);
  const reasonN = i === 0 ? Math.floor(clamp01((t - S.reasonAt) / (REASON_LEN * S.reasonPer)) * REASON_LEN) : 0;
  const reasonOn = i === 0 && t >= S.reasonAt - 0.25;
  const lift = hover * 6;
  let used = 0;
  return (
    <div style={{ width: CARD.w, padding: CARD.pad, boxSizing: 'border-box', background: color.surface, border: `3px solid ${color.borderInk}`, borderRadius: 24, boxShadow: `${6 + lift}px ${6 + lift}px 0 ${color.borderInk}`, transform: `translate(${-lift}px, ${-lift + (1 - skelIn) * 40}px)`, opacity: skelIn }}>
      <div style={{ position: 'relative' }}>
        <div style={{ opacity: rv, transform: `scale(${1.04 - 0.04 * rv})` }}><Photo i={i} w={inner} /></div>
        {rv < 1 && <Shimmer t={t} w={inner} h={photoH(i)} r={16} style={{ position: 'absolute', inset: 0, opacity: 1 - rv }} />}
      </div>
      {reasonOn && (
        <div style={{ display: 'flex', gap: 10, marginTop: 18, fontSize: 25, lineHeight: 1.5, color: color.brandSoftFg, ...bold, minHeight: 76 }}>
          <div style={{ paddingTop: 5 }}><Sparkle size={26} spin={clamp01((t - S.reasonAt + 0.25) / 1.8)} tone={color.brand} /></div>
          <div>
            {REASON.map((p, j) => {
              const from = used; used += p.s.length;
              const shown = p.s.slice(0, Math.max(0, Math.min(p.s.length, reasonN - from)));
              if (!shown) return null;
              const b0 = S.brushAt + (j > 0 ? 0.25 : 0);
              const bk = p.mark ? prog(t, b0, b0 + 0.4, easeOut) * (1 - prog(t, 9.0, 9.3, easeIn)) : 0;
              return <span key={j} style={{ position: 'relative', display: p.mark ? 'inline-block' : 'inline', isolation: 'isolate', margin: p.mark ? '0 6px' : undefined, whiteSpace: p.mark ? 'nowrap' : undefined }}>{shown}{p.mark && <Brush k={bk} />}</span>;
            })}
          </div>
        </div>
      )}
      <div style={{ opacity: rv, marginTop: 16 }}>
        <div style={{ display: 'inline-block', padding: '4px 14px', border: `2px solid ${color.borderInk}`, borderRadius: 10, fontSize: 20, ...bold, color: color.fg, background: color.canvas }}>{CARDS[i].kind}</div>
        <div style={{ marginTop: 12, fontSize: 27, lineHeight: 1.4, color: color.fg, ...bold }}>{CARDS[i].title}</div>
        <div style={{ marginTop: 12, fontSize: 21, color: color.fgMuted, ...ui }}>中大松風美術與插畫社 · 中央大學</div>
      </div>
    </div>
  );
};

// ───────────────────────── 第二段：活動頁 ─────────────────────────

const EV = { x: 150, title: 70, colL: 150, colLW: 860, colR: 1070, colRW: 700 };
const TIMES = [
  { when: '下週四 19:00–21:00', date: '2026/12/03（週四）' },
  { when: '下週五 18:30–20:30', date: '2026/12/04（週五）' },
  { when: '隔週二 19:00–21:00', date: '2026/12/08（週二）' },
];
const TAGS = [
  { s: '零基礎可', bg: color.successSoft, fg: color.successFg },
  { s: '非社員可參加', bg: color.spark, fg: color.fg },
  { s: '藝文時數 2 小時', bg: color.domainSoft.recreation, fg: color.fg },
];
const E = { start: 9.95, rows: 10.3, brush: 10.55, tags: 11.45, tagMark: 12.0, photo: 12.9, press: 14.4 };

export const Panel: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ background: color.surface, border: `3px solid ${color.borderInk}`, borderRadius: 24, boxShadow: `6px 6px 0 ${color.borderInk}`, padding: '30px 34px', boxSizing: 'border-box', ...style }}>{children}</div>
);
export const pop = (t: number, at: number, _?: number) => prog(t, at, at + 0.45, Easing.bezier(0.34, 1.56, 0.64, 1));

const EventPage: React.FC<{ t: number; rsvpPress: number }> = ({ t, rsvpPress }) => {
  const titleIn = prog(t, E.start, E.start + 0.5, easeOut);
  const ph = (EV.colRW * 508) / 676;
  const photoIn = prog(t, E.photo, E.photo + 0.6, easeOut);
  const done = t >= E.press + 0.05;
  const checkK = prog(t, E.press + 0.05, E.press + 0.4, easeOut);
  return (
    <>
      <div style={{ position: 'absolute', left: EV.x, top: EV.title, ...display, fontSize: 60, color: color.fg, opacity: titleIn, transform: `translateY(${(1 - titleIn) * 24}px)`, whiteSpace: 'nowrap' }}>
        週四晚間自由水彩速寫＆無壓力畫室
      </div>
      <Panel style={{ position: 'absolute', left: EV.colL, top: 200, width: EV.colLW }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: 34, ...bold, color: color.fg }}>喬時間／選主題</div>
          <div style={{ padding: '6px 16px', borderRadius: 12, border: `2px solid ${color.borderInk}`, background: color.spark, fontSize: 22, ...bold, color: color.fg }}>投票進行中</div>
        </div>
        {TIMES.map((r, i) => {
          const k = prog(t, E.rows + i * 0.12, E.rows + i * 0.12 + 0.5, easeOut);
          return (
            <div key={i} style={{ marginTop: 20, background: color.surfaceSunken, borderRadius: 18, padding: '20px 26px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', opacity: k, transform: `translateX(${(1 - k) * 50}px)` }}>
              <div>
                <div style={{ fontSize: 30, ...bold, color: color.fg, position: 'relative', display: 'inline-block', isolation: 'isolate' }}>
                  {r.when}{i === 0 && <Brush k={prog(t, E.brush, E.brush + 0.35, easeOut) * (1 - prog(t, 11.55, 11.8, easeIn))} pad={8} />}
                </div>
                <div style={{ fontSize: 24, ...ui, color: color.fgMuted, marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>{r.date}</div>
              </div>
              <TactileBtn w={120} h={70} press={0} bg={color.surface} fg={color.fg} fs={26}>投票</TactileBtn>
            </div>
          );
        })}
      </Panel>
      <Panel style={{ position: 'absolute', left: EV.colL, top: 780, width: EV.colLW }}>
        <div style={{ fontSize: 34, ...bold, color: color.fg }}>參加條件</div>
        <div style={{ display: 'flex', gap: 16, marginTop: 22 }}>
          {TAGS.map((g, i) => {
            const k = pop(t, E.tags + i * 0.13);
            const hi = i === 0 ? pop(t, E.tagMark) * (1 - prog(t, 12.6, 12.85, easeIn)) : 0;
            return <div key={i} style={{ outline: hi > 0 ? `${5 * Math.min(1, hi)}px solid ${color.borderInk}` : undefined, outlineOffset: 6, boxShadow: hi > 0 ? `0 0 0 ${14 * Math.min(1, hi)}px ${color.spark}` : undefined, zIndex: i === 0 ? 1 : 0, padding: '12px 22px', borderRadius: 14, border: `2px solid ${color.borderInk}`, background: g.bg, color: g.fg, fontSize: 28, ...bold, transform: `scale(${(0.4 + 0.6 * k) * (1 + 0.12 * hi)})`, opacity: clamp01(k * 2) }}>{g.s}</div>;
          })}
        </div>
      </Panel>
      <div style={{ position: 'absolute', left: EV.colR, top: 200, width: EV.colRW, height: ph, borderRadius: 24, overflow: 'hidden', border: `3px solid ${color.borderInk}`, boxShadow: `6px 6px 0 ${color.borderInk}`, opacity: photoIn, transform: `translateY(${(1 - photoIn) * 40}px)` }}>
        <Img src={staticFile('stills/ev-photo.png')} style={{ width: EV.colRW, height: ph, transform: `scale(${1.02 + 0.03 * prog(t, E.photo, 16, (x) => x)})` }} />
      </div>
      <div style={{ position: 'absolute', left: EV.colR, top: 200 + ph + 44, opacity: prog(t, E.photo + 0.2, E.photo + 0.7, easeOut) }}>
        <TactileBtn w={EV.colRW} h={104} press={rsvpPress} bg={done ? color.surfaceSunken : color.brand} fg={done ? color.fg : color.onBrand} fs={40}>
          {done ? <><Check k={checkK} size={42} tone={color.fg} />已卡位</> : '我要卡位'}
        </TactileBtn>
      </div>
    </>
  );
};

// ───────────────────────── 組起來 ─────────────────────────

const CAM1: { start: Pose; moves: Move[] } = {
  start: { cx: 640, cy: 540, z: 2.15 },
  moves: [
    { t0: 0.6, t1: 3.0, to: { cx: 780, cy: 540, z: 2.05 }, ease: (x) => x },
    { t0: 3.0, t1: 3.85, to: { cx: 1140, cy: 540, z: 1.4 } },
    { t0: 4.25, t1: 5.25, to: { cx: 960, cy: 560, z: 1.0 } },
    { t0: 6.3, t1: 7.1, to: { cx: cardX(0) + CARD.w / 2 + 40, cy: CARD.y + photoH(0) + 40, z: 1.75 } },
    { t0: 8.75, t1: 9.25, to: { cx: cardX(0) + CARD.w / 2, cy: CARD.y + photoH(0) * 0.6, z: 1.45 } },
    { t0: S.dive[0], t1: S.dive[1], to: { cx: cardX(0) + CARD.w / 2, cy: CARD.y + photoH(0) * 0.45, z: 4.2 }, ease: easeIn },
  ],
};
const CAM2: { start: Pose; moves: Move[] } = {
  start: { cx: 760, cy: 420, z: 0.8 },
  moves: [
    { t0: E.start, t1: E.start + 0.6, to: { cx: 590, cy: 420, z: 1.45 }, ease: easeOut },
    { t0: 11.0, t1: 11.5, to: { cx: 520, cy: 850, z: 1.75 } },
    { t0: 12.85, t1: 13.45, to: { cx: 1420, cy: 520, z: 1.3 } },
    { t0: 13.6, t1: 14.1, to: { cx: 1420, cy: 760, z: 1.45 } },
    { t0: 14.9, t1: 15.7, to: { cx: 960, cy: 540, z: 1.0 } },
  ],
};
const BTN_X = BAR.x + BAR.w - 14 - BTN.w / 2;
const CUR1: Way[] = [
  { t: S.cursorIn, x: 1820, y: 900 },
  { t: S.press1 - 0.12, x: BTN_X + 8, y: BAR.y0 + BAR.h / 2 + 6 },
  { t: S.press1 + 0.35, x: BTN_X + 8, y: BAR.y0 + BAR.h / 2 + 6 },
  { t: 5.4, x: 1580, y: 960 },
  { t: 8.6, x: 1560, y: 900 },
  { t: S.press2 - 0.12, x: cardX(0) + CARD.w * 0.62, y: CARD.y + photoH(0) * 0.6 },
];
const CUR2: Way[] = [
  { t: 13.4, x: 1980, y: 1060 },
  { t: E.press - 0.12, x: EV.colR + EV.colRW * 0.62, y: 200 + (EV.colRW * 508) / 676 + 44 + 58 },
  { t: 14.9, x: EV.colR + EV.colRW * 0.62, y: 200 + (EV.colRW * 508) / 676 + 44 + 58 },
  { t: 15.7, x: 1880, y: 1000 },
];

export const StudentTrial: React.FC<{ musicFrom?: number; music?: boolean }> = ({ musicFrom = 0, music = true }) => {
  const t = useT();
  const stage2 = t >= S.dive[1] - 0.12;
  const p1 = drift(t, track(t, CAM1.start, CAM1.moves));
  const p2 = drift(t, track(t, CAM2.start, CAM2.moves));
  const press1 = pressAt(t, S.press1);
  const press2 = pressAt(t, S.press2);
  const press3 = pressAt(t, E.press);
  const barK = prog(t, S.barMove[0], S.barMove[1], easeInOut);
  const barY = lerp(BAR.y0, BAR.y1, barK);
  const hover = prog(t, S.press2 - 0.5, S.press2 - 0.15, easeOut) * (1 - press2 * 0.6);
  const blurOthers = Math.max(0, (p1.z - 1.05) * 7);
  const fade1 = 1 - prog(t, S.dive[1] - 0.15, S.dive[1], (x) => x);
  const fade2 = prog(t, S.dive[1] - 0.12, S.dive[1] + 0.1, (x) => x);
  const c1 = cursorAt(t, CUR1);
  const c2 = cursorAt(t, CUR2);
  const bgX = -(stage2 ? p2.cx : p1.cx) * 0.15, bgY = -(stage2 ? p2.cy : p1.cy) * 0.15;
  return (
    <AbsoluteFill style={{ ...dotPaper, backgroundPosition: `${bgX}px ${bgY}px`, overflow: 'hidden' }}>
      {!stage2 || fade1 > 0 ? (
        <div style={{ ...camStyle(p1), opacity: fade1 }}>
          {t >= S.skel - 0.1 && [0, 1, 2].map((i) => (
            <div key={i} style={{ position: 'absolute', left: cardX(i), top: CARD.y, filter: i === 0 ? undefined : `blur(${blurOthers}px)` }}>
              <ResultCard i={i} t={t} hover={i === 0 ? hover : 0} />
            </div>
          ))}
          <div style={{ position: 'absolute', left: BAR.x, top: barY, filter: t > 6 ? `blur(${blurOthers * 0.8}px)` : undefined }}>
            <SearchBar t={t} press={press1} />
          </div>
          {t >= S.cursorIn && <Cursor x={c1.x} y={c1.y} z={1 / Math.pow(p1.z, 0.45)} press={Math.max(press1, press2)} o={prog(t, S.cursorIn, S.cursorIn + 0.2)} />}
        </div>
      ) : null}
      {stage2 && (
        <div style={{ ...camStyle(p2), opacity: fade2 }}>
          <EventPage t={t} rsvpPress={press3} />
          {t >= 13.4 && <Cursor x={c2.x} y={c2.y} z={1 / Math.pow(p2.z, 0.45)} press={press3} o={1} />}
        </div>
      )}
      {music && <Audio src={staticFile('music/sub_clair-disco-626295.mp3')} startFrom={musicFrom} volume={(f) => interpolate(f, [0, 12, TRIAL_SEC * 30 - 24, TRIAL_SEC * 30], [0, 0.8, 0.8, 0], { extrapolateRight: 'clamp' })} />}
    </AbsoluteFill>
  );
};
