import { Easing, interpolate, spring } from 'remotion';
import React from 'react';
import { color } from '../tokens';
import { display, fontFamily } from '../font';
import { outSoft, prog, springEase, useT } from '../time';
import { onBeat } from '../timeline';
import { CompareCard } from '../components/CompareCard';
import { V6_SUBS, beatStart } from './copy';
import { N_SECONDS, useBeatT } from './shared';
import { HighlightBox } from '../components/HighlightBox';
import type { BeatOpts, Box, Rect } from './shared';
import { S, Crop, Mark, TapRing, sm, REASON, phone, visStart } from './shared';

// ---------- 手機舞台：s-now1 → s-ai → s-rsvp 是同一支手機（1×，整支在畫面內），讀字交給右側放大鏡 ----------
const A = visStart('s-now1'), B = visStart('s-ai'), C = visStart('s-rsvp');
const PCX = 332, PCY = 540; // 手機中心：左緣 120、上緣 101、下緣 979
const SX = PCX - 195, SY = PCY - 422; // 螢幕左上角（錄影 CSS 座標原點）
const SP = (x: number, y: number) => ({ x: SX + x, y: SY + y });
const OUT = PCX + 212 + 16; // 引線起點：手機外緣右側，不穿過任何 UI
const LANE = 620; // 引線垂直段的走道（手機與右欄之間）
const COL = 680; // 右欄左緣：字幕卡、貼紙、放大鏡同一條線
const CARD_TOP = PCY - 439; // 字幕卡頂＝手機頂
const RSVP_OUT = visStart('s-compare') + 0.15; // A9：與對照卡進場重疊約 5 格；s-rsvp 的字幕卡、手機、票券在此之前全部離場（s-compare 卡片進場）
const DIM = (k: number): React.CSSProperties => ({ opacity: 1 - 0.4 * k, filter: `grayscale(${0.4 * k})` }); // 放大鏡出現時淡化來源手機（A8：最多淡到 60%）
/** s-ai 用的錄影內描邊：不帶 spark 螢光底（A3：一幀只留一個 spark） */
const Ol: React.FC<{ b: Box; z: number; at: number; pad?: number }> = ({ b, z, at, pad = 4 }) => (
  <HighlightBox x={b.x - pad} y={b.y - pad} w={b.width + 2 * pad} h={b.height + 2 * pad} start={at} end={999} zoom={z} />
);
/** 側欄字幕的「零基礎」：粗底線，不用 spark 底（A3） */
const hl = (text: string) =>
  text.split('零基礎').flatMap((p, i, a) => [p, i < a.length - 1 ? <span key={i} style={{ whiteSpace: 'nowrap', textDecoration: 'underline', textDecorationThickness: 8, textUnderlineOffset: 10, textDecorationColor: color.borderInk }}>零基礎</span> : null]);

// ---------- 小元件（畫面座標） ----------
/** 直角圓角引線：手機外緣 → 走道 → 目標左緣；5px 深墨、圓頭，起點一顆實心點 */
const Leader: React.FC<{ y0: number; x1: number; y1: number; at: number; until?: number }> = ({ y0, x1, y1, at, until = 999 }) => {
  const t = useT();
  const k = prog(t, at, at + 0.25, outSoft);
  const o = 1 - prog(t, until - 0.18, until);
  if (k <= 0 || o <= 0) return null;
  const r = Math.min(24, Math.abs(y1 - y0) / 2), dir = Math.sign(y1 - y0);
  const d = dir === 0 ? `M ${OUT} ${y0} H ${x1}` : `M ${OUT} ${y0} H ${LANE - r} Q ${LANE} ${y0} ${LANE} ${y0 + dir * r} V ${y1 - dir * r} Q ${LANE} ${y1} ${LANE + r} ${y1} H ${x1}`;
  return (
    <svg style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', opacity: o, pointerEvents: 'none' }} width={1920} height={1080}>
      <path d={d} pathLength={1} fill="none" stroke={color.borderInk} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={1} strokeDashoffset={1 - k} />
      <circle cx={OUT} cy={y0} r={8} fill={color.borderInk} />
    </svg>
  );
};

/** 放大鏡：同一幀錄影的一塊，2 倍；彈出 + ±1.5° 傾角 */
const StudentMag: React.FC<{ recT: number; rect: Rect; top: number; at: number; until?: number; tilt?: number; children?: (z: number) => React.ReactNode }> = ({ recT, rect, top, at, until = 999, tilt = 1.5, children }) => {
  const t = useT();
  const k = prog(t, at, at + 0.3, springEase);
  const o = 1 - prog(t, until - 0.18, until);
  if (t < at || o <= 0) return null;
  return (
    <div
      style={{
        position: 'absolute', left: COL, top, border: `3px solid ${color.borderInk}`, borderRadius: 24, overflow: 'hidden', background: color.surface,
        boxShadow: `8px 8px 0 ${color.borderInk}`, opacity: Math.min(1, k) * o, transform: `rotate(${tilt}deg) scale(${0.6 + 0.4 * k})`, transformOrigin: '0 50%',
      }}
    >
      <Crop R={S} recT={recT} rect={rect} zoom={2}>{children}</Crop>
    </div>
  );
};

/** 錄影座標內的實線描邊（放大鏡裡逐項打勾用） */
const RecOutline: React.FC<{ r: Rect; z: number; at: number; until: number }> = ({ r, z, at, until }) => {
  const o = prog(useT(), at, at + 0.12) * (1 - prog(useT(), until - 0.15, until));
  if (o <= 0) return null;
  return <div style={{ position: 'absolute', left: r.x - 4, top: r.y - 3, width: r.w + 8, height: r.h + 6, boxSizing: 'border-box', border: `${3 / z}px solid ${color.fg}`, borderRadius: 8, opacity: o }} />;
};

/** 深墨底亮黃字貼紙（主角時刻的兩個詞） */
const StudentSticker: React.FC<{ text: string; x: number; y: number; at: number; tilt: number; pulseAt?: number; plain?: boolean }> = ({ text, x, y, at, tilt, pulseAt, plain }) => {
  const t = useT();
  const k = prog(t, at, at + 0.3, springEase);
  if (t < at) return null;
  const pulse = pulseAt === undefined || t < pulseAt ? 0 : spring({ frame: (t - pulseAt) * 30, fps: 30, config: { damping: 7, stiffness: 260 } });
  const s = (0.6 + 0.4 * k) * (1 + 0.14 * Math.sin(Math.PI * Math.min(1, pulse)) * (1 - prog(t, pulseAt ?? 0, (pulseAt ?? 0) + 0.5)));
  return (
    <div
      style={{
        position: 'absolute', left: x, top: y, ...display, fontSize: 64, color: plain ? color.fg : color.spark, background: plain ? color.surface : color.fg, border: `3px solid ${color.borderInk}`, borderRadius: 22, padding: '14px 30px 18px',
        boxShadow: `6px 6px 0 ${color.borderInk}`, transform: `rotate(${tilt}deg) scale(${s})`, opacity: Math.min(1, k),
      }}
    >
      {text}
    </div>
  );
};

/** 主角時刻：沒基礎 ──（AI 語意比對）── 零基礎；線以 outSoft 畫上，落點在拍點 */
const HeroLink: React.FC<{ x0: number; x1: number; y: number; at: number; land: number }> = ({ x0, x1, y, at, land }) => {
  const t = useT();
  const k = prog(t, at, land, outSoft);
  const c = prog(t, land, land + 0.25, springEase);
  if (k <= 0) return null;
  const mid = (x0 + x1) / 2, dip = 70;
  return (
    <>
      <svg style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none' }} width={1920} height={1080}>
        <path d={`M ${x0} ${y} C ${x0 + 120} ${y + dip}, ${x1 - 120} ${y + dip}, ${x1} ${y}`} pathLength={1} fill="none" stroke={color.borderInk} strokeWidth={7} strokeLinecap="round" strokeDasharray={1} strokeDashoffset={1 - k} />
      </svg>
      {c > 0 && (
        <div
          style={{
            position: 'absolute', left: mid, top: y + dip * 0.75, transform: `translate(-50%, -30%) rotate(-2deg) scale(${0.5 + 0.5 * c})`, opacity: Math.min(1, c), whiteSpace: 'nowrap',
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, fontFamily, fontWeight: 700,
          }}
        >
          <div style={{ fontSize: 44, color: color.surface, background: color.fg, borderRadius: 16, padding: '10px 28px 12px', boxShadow: `6px 6px 0 ${color.borderInk}` }}>AI 語意比對</div>
          <div style={{ fontSize: 28, color: color.fg, background: color.surface, border: `3px solid ${color.borderInk}`, borderRadius: 12, padding: '4px 16px' }}>不是比對關鍵字</div>
        </div>
      )}
    </>
  );
};

// ---------- s-now1 ----------
const WORD_NOBASE: Box = { x: 189, y: 108, width: 50, height: 24 }; // 搜尋框裡打完的「沒基礎」
const SEARCH_RECT: Rect = { x: 8, y: 84, w: 374, h: 68 }; // 只含搜尋列，不帶到下方建議清單的框線
const NOW_TYPE0 = 0.3; // 錄影 1.5 秒開始打字（拍內 0.3）
const NOW_TAP = 3.8; // 按「搜尋」
const NOW_MAG_TOP = 580;
const nowTm = () => onBeat(A + 2.95) - A; // 打完「沒基礎」後的拍點

export const SNow1: React.FC = () => {
  const t = useBeatT();
  const rec = 1.2 + t;
  const tm = nowTm();
  return (
    <>
      <div style={DIM(prog(t, 0.6, 1.0))}>
        {phone(rec, (z) => (
          <>
            {t >= tm && <Mark b={WORD_NOBASE} z={z} at={tm} pad={3} />}
            <TapRing x={340} y={118} z={z} at={NOW_TAP} />
          </>
        ), 1, PCX, PCY)}
      </div>
      <Leader y0={SP(0, 118).y} x1={COL} y1={NOW_MAG_TOP + 68} at={0.4} />
      <StudentMag recT={rec} rect={SEARCH_RECT} top={NOW_MAG_TOP} at={0.5} tilt={-1.5}>{(z) => <Mark b={WORD_NOBASE} z={z} at={tm + 0.05} pad={3} />}</StudentMag>
    </>
  );
};

// ---------- s-ai（全片唯一主角時刻） ----------
const CHIP_WORD: Box = { x: 196, y: 74, width: 55, height: 22 }; // 捲動後「搜尋「…」」晶片裡的「沒基礎」
const POST = sm.postBeginner.phraseBox!;
const T1 = onBeat(B + 2.8); // 主角落點（零基礎貼紙落地＋脈衝）
const AI_STK_Y = 470, AI_X0 = 700, AI_X1 = 1380, STK_W = 262; // 兩張貼紙
const AI_MAG_TOP = 740;
const AI_P2 = 5.0; // 換到貼文「不必擔心自己零基礎」

export const SAi: React.FC = () => {
  const t = useBeatT();
  const t1 = T1 - B;
  const p1 = t < AI_P2;
  const rec = p1 ? 8.6 + t : 16.7 + (t - AI_P2);
  const dim = p1 ? prog(t, 1.9, 2.3) : 1;
  const sy = AI_STK_Y + 50; // 貼紙垂直中心
  return (
    <>
      <div style={DIM(dim)}>
        {phone(rec, (z) => (
          <>
            {p1 && t >= 1.9 && <Ol b={CHIP_WORD} z={z} at={1.9} pad={3} />}
            {p1 && t >= 2.7 && <Ol b={REASON} z={z} at={2.7} />}
            {!p1 && t >= 5.2 && <Ol b={POST} z={z} at={5.2} />}
          </>
        ), 1, PCX, PCY)}
      </div>
      <Leader y0={SP(0, 85).y} x1={AI_X0 - 8} y1={sy} at={1.7} until={AI_P2} />
      <StudentSticker text="沒基礎" x={AI_X0} y={AI_STK_Y} at={1.9} tilt={-2} plain />
      <HeroLink x0={AI_X0 + STK_W + 16} x1={AI_X1 - 16} y={sy} at={t1 - 0.6} land={t1} />
      <StudentSticker text="零基礎" x={AI_X1} y={AI_STK_Y} at={t1 - 0.08} tilt={2} pulseAt={t1} />
      {p1 && <Leader y0={SP(0, 674).y} x1={COL} y1={AI_MAG_TOP + 52} at={t1 + 0.3} until={AI_P2} />}
      {p1 && <StudentMag recT={rec} rect={{ x: 24, y: 648, w: 342, h: 52 }} top={AI_MAG_TOP} at={t1 + 0.4} until={AI_P2}>{(z) => <Ol b={REASON} z={z} at={t1 + 0.6} />}</StudentMag>}
      {!p1 && <Leader y0={SP(0, 365).y} x1={COL} y1={AI_MAG_TOP + 26} at={5.15} />}
      {!p1 && <StudentMag recT={rec} rect={{ x: 8, y: 353, w: 300, h: 26 }} top={AI_MAG_TOP} at={5.3} tilt={-1.5}>{(z) => <Ol b={POST} z={z} at={5.5} />}</StudentMag>}
    </>
  );
};

// ---------- s-rsvp ----------
// 地點列後半是「（TBD 投票中）」：放大鏡右緣切在 x=170（「一樓」與括號之間的空白），手機上那段用模糊遮住
const ROW_PLACE: Rect = { x: 34, y: 126, w: 120, h: 26 };
const ROW_FEE: Rect = { x: 34, y: 164, w: 54, h: 26 };
const INFO_RECT: Rect = { x: 24, y: 116, w: 146, h: 82 }; // 右緣 x=170：「一樓」之後、括號之前
const COND_RECT: Rect = { x: 20, y: 254, w: 350, h: 90 };
const TBD_COVER: Rect = { x: 168, y: 124, w: 190, h: 34 };
const TAG = sm.beginnerTag.box;
const REC_FREEZE = 26.47; // 錄影 marks.beginnerTag.t // 資訊區停在零基礎可標記的那一刻
const FLIP = onBeat(C + 3.8) - C; // 卡位 → 已卡位
const RSVP_TAP = 3.7;
const TICKET: Rect = { x: 20, y: 195, w: 345, h: 196 };
const TK_LIFT = FLIP + 0.15, TK_X = 760, TK_Y = 520, TK_Z = 1.6;
const TK_FLY0 = RSVP_OUT - 0.65, TK_FLY1 = RSVP_OUT - 0.05;
const rsvpTicks = () => [0, 1, 2, 3].map((n) => onBeat(C + 0.2, n) - C);
const RSVP_MAG_TOP = 540;

export const SRsvp: React.FC = () => {
  const t = useBeatT();
  const T = C + t;
  const done = t >= FLIP;
  const rec = done ? 34.5 + (t - FLIP) : Math.min(25.9 + t, REC_FREEZE);
  const tk = rsvpTicks();
  const stage = prog(T, RSVP_OUT - 0.4, RSVP_OUT, Easing.in(Easing.quad));
  const lift = prog(t, TK_LIFT, TK_LIFT + 0.35, springEase);
  const fly = prog(T, TK_FLY0, TK_FLY1, Easing.in(Easing.cubic));
  const src = SP(TICKET.x, TICKET.y);
  const tz = 1 + (TK_Z - 1) * lift;
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, opacity: 1 - stage, transform: `translateX(${-140 * stage}px)` }}>
        <div style={DIM(done ? prog(t, TK_LIFT, TK_LIFT + 0.3) : prog(t, 0.3, 0.6))}>
          {phone(rec, (z) => (
            <>
              {!done && (
                <div
                  style={{
                    position: 'absolute', left: TBD_COVER.x, top: TBD_COVER.y, width: TBD_COVER.w, height: TBD_COVER.h, backdropFilter: 'blur(5px)',
                    maskImage: 'linear-gradient(to right, transparent 0, black 10px)', WebkitMaskImage: 'linear-gradient(to right, transparent 0, black 10px)',
                  }}
                />
              )}
              {!done && t >= tk[3] && <Mark b={TAG} z={z} at={tk[3]} pad={3} />}
              {!done && <TapRing x={336} y={806} z={z} at={RSVP_TAP} />}
            </>
          ), 1, PCX, PCY)}
        </div>
      </div>
      {/* 地點 → 費用 → 零基礎可（「時間待定」不放大）；spark 只給零基礎可 */}
      <Leader y0={SP(0, 158).y} x1={COL} y1={RSVP_MAG_TOP + 82} at={0.3} until={tk[3]} />
      <StudentMag recT={rec} rect={INFO_RECT} top={RSVP_MAG_TOP} at={0.4} until={tk[3]} tilt={-1.5}>
        {(z) => (
          <>
            <RecOutline r={ROW_PLACE} z={z} at={tk[1]} until={tk[2]} />
            <RecOutline r={ROW_FEE} z={z} at={tk[2]} until={tk[3]} />
          </>
        )}
      </StudentMag>
      <Leader y0={SP(0, TAG.y + 15).y} x1={COL} y1={RSVP_MAG_TOP + 90} at={tk[3] - 0.05} until={RSVP_TAP} />
      <StudentMag recT={rec} rect={COND_RECT} top={RSVP_MAG_TOP} at={tk[3]} until={RSVP_TAP}>{(z) => <Mark b={TAG} z={z} at={tk[3] + 0.15} pad={3} />}</StudentMag>
      {t >= TK_LIFT && (
        <div
          style={{
            position: 'absolute', left: src.x + (TK_X - src.x) * lift + fly * 1500, top: src.y + (TK_Y - src.y) * lift - fly * 60, overflow: 'hidden', borderRadius: 22,
            border: `3px solid ${color.borderInk}`, boxShadow: `8px 8px 0 ${color.borderInk}`, transform: `rotate(${-2 * lift + fly * 8}deg)`, transformOrigin: '0 0', opacity: 1 - prog(T, TK_FLY1 - 0.1, TK_FLY1),
          }}
        >
          <Crop R={S} recT={34.6} rect={TICKET} zoom={tz} />
        </div>
      )}
    </>
  );
};

/** 音效對位表（影片絕對秒數），與上方動畫共用同一組常數 */
export const STUDENT_SFX: { t: number; kind: string; pan?: number; dur?: number; n?: number }[] = (() => {
  const L = -0.4, R = 0.3, tm = nowTm(), tk = rsvpTicks(), t1 = T1;
  return [
    { t: A + NOW_TYPE0, kind: 'type', dur: tm - NOW_TYPE0, n: 11, pan: L },
    { t: A + 0.4, kind: 'line', pan: R },
    { t: A + 0.5, kind: 'pop', pan: R },
    { t: A + tm, kind: 'tick', pan: R },
    { t: A + NOW_TAP, kind: 'click', pan: L },
    { t: B + 1.7, kind: 'line', pan: L },
    { t: B + 1.9, kind: 'pop', pan: R },
    { t: t1 - 0.6, kind: 'line', pan: R },
    { t: t1, kind: 'hero', pan: R },
    { t: t1 + 0.4, kind: 'pop', pan: R },
    { t: t1 + 0.6, kind: 'tick', pan: R },
    { t: B + 5.3, kind: 'pop', pan: R },
    { t: B + 5.5, kind: 'tick', pan: R },
    { t: C + 0.4, kind: 'pop', pan: R },
    { t: C + tk[1], kind: 'tick', pan: R },
    { t: C + tk[2], kind: 'tick', pan: R },
    { t: C + tk[3], kind: 'pop', pan: R },
    { t: C + tk[3] + 0.15, kind: 'tick', pan: R },
    { t: C + RSVP_TAP, kind: 'click', pan: L },
    { t: C + FLIP, kind: 'flip', pan: L },
    { t: C + TK_LIFT, kind: 'pop', pan: R },
    { t: TK_FLY0, kind: 'whoosh', pan: 0.8 },
  ];
})();

// ---------- s-compare ----------
export const SCompare: React.FC = () => <CompareCard before="Dcard、IG：不知道哪一社收新手" after={`一句話：找到美術社，${N_SECONDS} 秒報名`} at={0} big={N_SECONDS} />;

/** 學生錄影拍的字幕放右側上方（大字）；放大鏡在其下方；其他拍用下方字幕膠囊 */
export const inSide = (s: { start: number }) => s.start >= beatStart('s-now1') && s.start < beatStart('s-compare');
const sideSubs = V6_SUBS.filter(inSide);

export const SideSubs: React.FC = () => {
  const t = useT();
  const s = sideSubs.find((x) => t >= x.start && t < x.end);
  if (!s) return null;
  const end = s.start >= beatStart('s-rsvp') ? Math.min(s.end, RSVP_OUT) : s.end; // 對照卡進場前完全離場
  if (t >= end) return null;
  const o = interpolate(t, [s.start, s.start + 0.15, end - 0.18, end], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const y = -24 * prog(t, end - 0.18, end, Easing.in(Easing.quad));
  return (
    <div style={{ position: 'absolute', left: COL, maxWidth: 1120, top: CARD_TOP, display: 'flex', alignItems: 'flex-start', opacity: o, transform: `translateY(${y}px)` }}>
      <div
        style={{
          ...display, fontSize: 80, lineHeight: 1.25, textWrap: 'balance', transform: 'rotate(1deg)', transformOrigin: '0 0', color: color.fg, background: color.surface, border: `3px solid ${color.borderInk}`, maxWidth: 1080, boxSizing: 'border-box',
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
