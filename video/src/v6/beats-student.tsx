import { Easing, interpolate, spring } from 'remotion';
import React from 'react';
import { color } from '../tokens';
import { display } from '../font';
import { inOut, prog, springEase, useT } from '../time';
import { onBeat } from '../timeline';
import { CompareCard } from '../components/CompareCard';
import { V6_SUBS, beatStart } from './copy';
import { N_SECONDS, hl, useBeatT } from './shared';
import type { BeatOpts, Box, Rect } from './shared';
import { S, Crop, Mark, TapRing, sm, REASON, phone, visStart } from './shared';

// ---------- 手機舞台：s-now1 → s-ai → s-rsvp 是同一支手機，只靠關鍵格移動／放大，不重新進場 ----------
const A = visStart('s-now1'), B = visStart('s-ai'), C = visStart('s-rsvp');
const FX = 335; // 手機重點區在畫面上的水平中心（右側留給字幕與放大鏡）
const FY = 540;
const MAG_LEFT = 720; // 手機右緣約 640 + 80；字幕卡與放大鏡同一條左緣
const MAG_TOP = 420; // 字幕卡（兩行）底緣之下
const DIM = (k: number): React.CSSProperties => ({ opacity: 1 - 0.65 * k, filter: `grayscale(${0.6 * k})` }); // 放大鏡出現時淡化來源手機

/** 時間（影片秒）, 手機倍率, 重點區在螢幕上的 x, y（錄影 CSS 座標；該點會被置於畫面 FX,FY） */
type KF = [number, number, number, number];
type G = { k: number; cx: number; cy: number; S: number };
const lerpKF = (T: number, kfs: KF[]): [number, number, number] => {
  if (T <= kfs[0][0]) return [kfs[0][1], kfs[0][2], kfs[0][3]];
  for (let i = 0; i < kfs.length - 1; i++) {
    const [t0, k0, x0, y0] = kfs[i], [t1, k1, x1, y1] = kfs[i + 1];
    if (T <= t1) {
      const p = inOut(Math.min(1, Math.max(0, (T - t0) / (t1 - t0 || 1))));
      return [k0 + (k1 - k0) * p, x0 + (x1 - x0) * p, y0 + (y1 - y0) * p];
    }
  }
  const l = kfs[kfs.length - 1];
  return [l[1], l[2], l[3]];
};
const mkG = (T: number, kfs: KF[], Sc = 1): G => {
  const [k, fx, fy] = lerpKF(T, kfs);
  return { k, cx: FX + (195 - fx) * k, cy: FY + (422 - fy) * k, S: Sc };
};
/** 錄影 CSS 座標 → 畫面座標（含彈性推近的縮放，原點在 FX,FY） */
const P = (g: G, x: number, y: number) => ({ x: FX + (g.cx + (x - 195) * g.k - FX) * g.S, y: FY + (g.cy + (y - 422) * g.k - FY) * g.S });
const PR = (g: G, b: Box) => {
  const a = P(g, b.x, b.y), c = P(g, b.x + b.width, b.y + b.height);
  return { x: a.x, y: a.y, w: c.x - a.x, h: c.y - a.y };
};

// s-ai 的時間點（影片秒；T1＝兩個框一起閃的拍點）
const T1 = onBeat(B + 2.8);
const KFS: KF[] = [
  [A, 1.35, 195, 118],
  [B, 1.45, 195, 118],
  [B + 0.9, 1.35, 195, 350], // 結果出現：看「搜尋「…」」晶片
  [B + 1.8, 1.35, 195, 378], // 捲動完：晶片與推薦理由同在畫面
  [T1 + 0.2, 1.35, 195, 378],
  [T1 + 0.8, 1.35, 195, 674],
  [B + 5.0, 1.35, 195, 674],
  [B + 5.5, 1.35, 195, 365], // 貼文「不必擔心自己零基礎」
  [C, 1.35, 195, 365],
  [C + 0.55, 1.35, 195, 140], // 資訊區：時間／地點／費用
  [C + 2.0, 1.35, 195, 140],
  [C + 2.4, 2.0, 73, 314], // 零基礎可：推近到字讀得到
  [C + 3.3, 2.0, 73, 314],
  [C + 3.75, 1.35, 300, 700], // 卡位鈕
  [C + 3.9, 1.35, 300, 700],
  [C + 4.6, 1.35, 195, 300], // 入場券
  [C + 6, 1.35, 195, 300],
];

// ---------- 小元件（畫面座標） ----------
/** 描邊：實心 4px 深墨框（取代模糊光暈）；at 起畫，until 前最後 0.2 秒淡出 */
const Outline: React.FC<{ r: { x: number; y: number; w: number; h: number }; at: number; until?: number }> = ({ r, at, until = at + 0.9 }) => {
  const t = useT();
  const o = prog(t, at, at + 0.12) * (1 - prog(t, until - 0.2, until));
  if (o <= 0) return null;
  return <div style={{ position: 'absolute', left: r.x - 6, top: r.y - 6, width: r.w + 12, height: r.h + 12, boxSizing: 'border-box', border: `4px solid ${color.fg}`, borderRadius: 14, opacity: o, pointerEvents: 'none' }} />;
};

/** 畫出來的線（SVG path，pathLength 1） */
const Line: React.FC<{ d: string; at: number; dur: number; w?: number }> = ({ d, at, dur, w = 6 }) => {
  const k = prog(useT(), at, at + dur, inOut);
  if (k <= 0) return null;
  return (
    <svg style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none' }} width={1920} height={1080}>
      <path d={d} pathLength={1} fill="none" stroke={color.borderInk} strokeWidth={w} strokeLinecap="round" strokeDasharray={1} strokeDashoffset={1 - k} />
    </svg>
  );
};

/** S6 放大鏡：從手機重點區拉一條引線，放大鏡沿引線長出來；放在右欄字幕下方（top） */
const StudentMag: React.FC<{ recT: number; rect: Rect; zoom: number; box: Box; at: number; markAt: number; src: { x: number; y: number }; top: number; until?: number; pad?: number; fade?: string }> = ({ recT, rect, zoom, box, at, markAt, src, top, until = 999, pad, fade }) => {
  const t = useT();
  const w = rect.w * zoom, h = rect.h * zoom, ly = top + h / 2;
  const lk = prog(t, at, at + 0.18, inOut);
  const mk = prog(t, at + 0.1, at + 0.55, springEase);
  const out = 1 - prog(t, until - 0.2, until);
  if (t < at || out <= 0) return null;
  return (
    <>
      <svg style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', opacity: out, pointerEvents: 'none' }} width={1920} height={1080}>
        <line x1={src.x} y1={src.y} x2={src.x + (MAG_LEFT - src.x) * lk} y2={src.y + (ly - src.y) * lk} stroke={color.borderInk} strokeWidth={5} strokeLinecap="round" />
        <circle cx={src.x} cy={src.y} r={9} fill={color.borderInk} />
      </svg>
      <div
        style={{
          position: 'absolute', left: MAG_LEFT, top, width: w, height: h, border: `3px solid ${color.borderInk}`, borderRadius: 28, overflow: 'hidden', background: color.surface,
          boxShadow: `8px 8px 0 ${color.borderInk}`, opacity: mk * out, transform: `scale(${0.3 + 0.7 * mk})`, transformOrigin: '0 50%',
        }}
      >
        <div style={fade ? { maskImage: fade, WebkitMaskImage: fade } : undefined}>
          <Crop R={S} recT={recT} rect={rect} zoom={zoom}>{(z) => <Mark b={box} z={z} at={markAt} pad={pad} />}</Crop>
        </div>
      </div>
    </>
  );
};

// ---------- s-now1 ----------
const WORD_NOBASE: Box = { x: 189, y: 108, width: 50, height: 24 }; // 搜尋框裡打完的「沒基礎」
const SEARCH_RECT: Rect = { x: 8, y: 76, w: 374, h: 86 }; // 搜尋列整條 + 邊距，不切到圖示與按鈕

export const SNow1: React.FC = () => {
  const t = useBeatT();
  const g = mkG(A + t, KFS);
  const rec = 1.2 + t;
  const tm = onBeat(A + 2.95) - A; // 打完「沒基礎」後的拍點
  return (
    <>
      <div style={DIM(prog(t, 0.4, 0.8))}>
        {phone(rec, (z) => (
          <>
            {t >= tm && <Mark b={WORD_NOBASE} z={z} at={tm} pad={3} />}
            <TapRing x={340} y={118} z={z} at={3.8} />
          </>
        ), g.k, g.cx, g.cy)}
      </div>
      <StudentMag recT={rec} rect={SEARCH_RECT} zoom={2} box={WORD_NOBASE} at={0.4} markAt={tm + 0.05} pad={3} src={P(g, 300, 118)} top={MAG_TOP} />
    </>
  );
};

// ---------- s-ai（主角時刻） ----------
const CHIP_WORD: Box = { x: 196, y: 74, width: 55, height: 22 }; // 捲動後「搜尋「…」」晶片裡的「沒基礎」
const POST = sm.postBeginner.phraseBox!;

export const SAi: React.FC = () => {
  const t = useBeatT();
  const T = B + t;
  const t1 = T1 - B;
  const pushT = t1 + 0.2;
  const e = spring({ frame: Math.max(0, (t - pushT) * 30), fps: 30, config: { damping: 8, stiffness: 200 } });
  const Sc = 1 + 0.3 * e * (1 - prog(t, 4.8, 5.2, inOut)); // 全片唯一一次彈性推近
  const g = mkG(T, KFS, Sc);
  const p1 = t < 5.0;
  const rec = p1 ? 8.6 + t : 16.7 + (t - 5.0);
  const lineAt = 2.1;
  const dim = p1 ? prog(t, t1 + 0.4, t1 + 0.8) : prog(t, 5.3, 5.6); // 放大鏡在時淡化手機
  const c0 = P(g, 251, 85), c1 = P(g, 206, 664);
  const x1 = P(g, 385, 90), x2 = P(g, 385, 640);
  const d = `M ${c0.x} ${c0.y} C ${x1.x} ${x1.y}, ${x2.x} ${x2.y}, ${c1.x} ${c1.y}`;
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, transformOrigin: `${FX}px ${FY}px`, transform: `scale(${Sc})`, ...DIM(dim) }}>
        {phone(rec, (z) => (
          <>
            {p1 && t >= 1.9 && <Mark b={CHIP_WORD} z={z} at={1.9} pad={3} />}
            {p1 && t >= 2.7 && <Mark b={REASON} z={z} at={2.7} />}
            {!p1 && t >= 5.2 && <Mark b={POST} z={z} at={5.2} />}
          </>
        ), g.k, g.cx, g.cy)}
      </div>
      {p1 && t < t1 + 0.4 && <Line d={d} at={lineAt} dur={0.6} />}
      {p1 && <Outline r={PR(g, { ...CHIP_WORD, x: CHIP_WORD.x - 3, y: CHIP_WORD.y - 3, width: 54, height: 28 })} at={t1} until={t1 + 0.5} />}
      {p1 && <Outline r={PR(g, { ...REASON, x: REASON.x - 4, y: REASON.y - 4, width: REASON.width + 8, height: REASON.height + 8 })} at={t1} until={t1 + 0.5} />}
      {p1 && <StudentMag recT={rec} rect={{ x: 24, y: 648, w: 342, h: 52 }} zoom={2} box={REASON} at={t1 + 0.4} markAt={t1 + 0.6} src={P(g, 360, 674)} top={MAG_TOP} until={5.0} />}
      {!p1 && <StudentMag recT={rec} rect={{ x: 8, y: 353, w: 300, h: 26 }} zoom={2} box={POST} at={5.3} markAt={5.5} src={P(g, 160, 365)} top={MAG_TOP} />}
    </>
  );
};

// ---------- s-rsvp ----------
const ROWS: Rect[] = [
  { x: 34, y: 88, w: 104, h: 26 },
  { x: 34, y: 126, w: 236, h: 28 },
  { x: 34, y: 164, w: 54, h: 26 },
];
const TAG = sm.beginnerTag.box;
const FLIP = onBeat(C + 3.8) - C; // 卡位 → 已卡位
const TICKET: Rect = { x: 20, y: 195, w: 345, h: 196 };
/** 放大時手機右側淡出，停在字幕卡左緣（720）−20 之內；倍率小時不套用 */
const rightFade = (g: G): React.CSSProperties => {
  const m = prog(g.cx + 195 * g.k + 17, 625, 700); // 以手機右緣位置決定，不看倍率
  if (m <= 0) return {};
  const a = 2400 - m * 1840, b = 2400 - m * 1740;
  const mask = `linear-gradient(to right, black 0, black ${a}px, transparent ${b}px)`;
  return { maskImage: mask, WebkitMaskImage: mask };
};
const toBox = (r: Rect): Box => ({ x: r.x, y: r.y, width: r.w, height: r.h });

export const SRsvp: React.FC = () => {
  const t = useBeatT();
  const T = C + t;
  const g = mkG(T, KFS);
  const done = t >= FLIP;
  const rec = done ? 34.5 + (t - FLIP) : Math.min(25.9 + t, 28.2); // 錄影 28.2 秒起才開始往下捲，資訊區只用到那裡
  const tk = [0, 1, 2, 3].map((n) => onBeat(C + 0.2, n) - C);
  const stage = prog(t, 5.0, 5.4, Easing.in(Easing.quad));
  const fly = prog(t, 4.7, 5.35, Easing.in(Easing.cubic));
  const tr = PR(mkG(C + 4.7, KFS), toBox(TICKET));
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, opacity: 1 - stage, transform: `translateX(${-140 * stage}px)`, ...rightFade(g) }}>
        {phone(rec, (z) => (
          <>
            {!done && t >= tk[3] && <Mark b={TAG} z={z} at={tk[3]} pad={3} />}
            {!done && <TapRing x={336} y={806} z={z} at={3.7} />}
          </>
        ), g.k, g.cx, g.cy)}
      </div>
      {/* 地點 → 費用 → 零基礎可（略過「時間待定」）：前兩項只描邊，spark 只給零基礎可 */}
      {!done && [1, 2].map((i) => <Outline key={i} r={PR(g, toBox(ROWS[i]))} at={tk[i]} until={tk[i + 1]} />)}
      {t >= 4.7 && (
        <div
          style={{
            position: 'absolute', left: tr.x + fly * 1700, top: tr.y - fly * 60, width: tr.w, height: tr.h, overflow: 'hidden', borderRadius: 22, border: `3px solid ${color.borderInk}`,
            boxShadow: `8px 8px 0 ${color.borderInk}`, boxSizing: 'content-box', transform: `rotate(${fly * 8}deg) scale(${1 + 0.15 * fly})`,
          }}
        >
          <Crop R={S} recT={34.6} rect={TICKET} zoom={g.k} />
        </div>
      )}
    </>
  );
};

// ---------- s-compare ----------
export const SCompare: React.FC = () => <CompareCard before="Dcard、IG：不知道哪一社收新手" after={`一句話：找到美術社，${N_SECONDS} 秒報名`} at={0} big={N_SECONDS} />;

/** 學生錄影拍的字幕放右側上方（大字）；放大鏡在其下方；其他拍用下方字幕膠囊 */
export const inSide = (s: { start: number }) => s.start >= beatStart('s-now1') && s.start < beatStart('s-compare');
const sideSubs = V6_SUBS.filter(inSide);

export const SideSubs: React.FC = () => {
  const t = useT();
  const s = sideSubs.find((x) => t >= x.start && t < x.end);
  if (!s) return null;
  const o = interpolate(t, [s.start, s.start + 0.15, s.end - 0.15, s.end], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div style={{ position: 'absolute', left: MAG_LEFT, maxWidth: 960, top: 96, display: 'flex', alignItems: 'flex-start', opacity: o }}>
      <div
        style={{
          ...display, fontSize: 80, lineHeight: 1.25, textWrap: 'balance', transform: 'rotate(1deg)', transformOrigin: '0 0', color: color.fg, background: color.surface, border: `3px solid ${color.borderInk}`,
          boxShadow: `6px 6px 0 ${color.fg}`, borderRadius: 40, padding: '28px 48px 32px',
        }}
      >
        {hl(s.text)}
      </div>
    </div>
  );
};

/** 本段各拍的 Beat 設定：手機跨拍延續，自己管鏡頭，所以關掉預設慢推（會在拍界重置倍率） */
export const STUDENT_OPTS: Record<string, BeatOpts> = {
  's-now1': { cam: false },
  's-ai': { cam: false },
  's-rsvp': { cam: false },
  's-compare': { overlap: 0.3 }, // 手機與票券離場時，對照卡已開始落下，不留空畫面
};
