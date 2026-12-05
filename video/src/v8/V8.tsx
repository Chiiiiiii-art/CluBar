import React from 'react';
import { AbsoluteFill, Audio, Img, interpolate, Sequence, staticFile } from 'remotion';
import { color, dotPaper } from '../tokens';
import { display, fontFamily } from '../font';
import { prog, useT } from '../time';
import { ScallopStamp } from '../components/ScallopStamp';
import {
  StudentTrial, easeOut, easeIn, easeInOut, lerp, clamp01, ui, bold, track, drift, camStyle, cursorAt, Cursor, pressAt,
  TactileBtn, Brush, Sparkle, Check, Panel, pop, type Pose, type Move, type Way,
} from './StudentTrial';

/** 學生端問卷開放題原文（n＝73） */
const STUDENT_QUOTES: { text: string; pile: 0 | 1 | 2 | null }[] = [
  { text: '因為時間對不上故放棄', pile: 0 },
  { text: '我想加吉他，最後沒加因為我沒吉他', pile: 1 },
  { text: '有認識的人才選擇一起加入', pile: 2 },
  { text: '時間太少，很麻煩', pile: 0 },
  { text: '我在網路上看一看別人評價，然後後來懶得去', pile: null },
  { text: '想知道對自己有沒有幫助', pile: 1 },
  { text: '感覺不好相處', pile: 2 },
  { text: '有大概先去他的ig/fb帳號看看有沒有在經營', pile: null },
  { text: '後來有去試聽但因為時間問題沒有積極參與', pile: 0 },
  { text: '去參加過幾次社課 覺得不太有興趣', pile: null },
];

/** 幹部端訪談痛點（前五句來自真人幹部訪談 n＝3） */
const OFFICER_QUOTES = [
  '報帳單怎麼填？',
  '微課程經費怎麼申請？',
  '只拿到出納盒跟帳本',
  '粉專權限還在前社長手上',
  '副社好久沒發文了',
  'FB、IG、Discord 各發一遍',
  '2FA 綁在前社長手機',
  '這學期要跑哪些流程？',
];

/**
 * V8 全片：介面全用程式重做，鏡頭跟焦點走，零字卡。
 * 配樂 sub_clair-disco-626295：librosa 全曲節拍線性擬合 116.0 BPM，一拍 0.51725 秒，第一拍 0.059 秒（殘差 < 0.03 秒）。
 * 剪點都落在小節線（4 拍）上；曲中三個「1 2 3 go」的 go 落在第 2、18、33 小節，分別接：抱怨變數據、幹部抱怨換場、雷達衝進卡片。
 */
const FPS = 30;
const BEAT = 0.51725;
const bar = (n: number) => +(0.059 + 4 * BEAT * n).toFixed(3);
const GO1 = bar(2);
export const V8_SCENES = {
  data: 0, title1: bar(6), student: bar(8), chaosO: bar(16), title2: bar(18), poster: bar(20),
  handover: bar(25), radarMap: bar(29), radarCard: bar(33), montage: bar(38), end: bar(42),
} as const;
export const V8_TOTAL = +(V8_SCENES.end + 4.1).toFixed(2);
const SC = V8_SCENES;
const RADAR = {
  idea_title: '遊戲原型與互動控制器實體裝置整合',
  icebreaker: '嗨！在社團聚看到你們最近的動態，覺得「遊戲原型與互動控制器實體裝置整合」這個方向有機會合作，不知道這學期有沒有興趣先聊聊看？',
};

/** 場景：前後各多留 OV 秒做交疊；進場淡入、出場淡出（出場快） */
const OV = 0.3;
const Scene: React.FC<{ from: number; to: number; children: React.ReactNode; first?: boolean; last?: boolean }> = ({ from, to, children, first, last }) => {
  const start = first ? from : from - OV;
  return (
    <Sequence from={Math.round(start * FPS)} durationInFrames={Math.round((to - start + (last ? 0 : OV)) * FPS)}>
      <Fader lead={first ? 0 : OV} dur={to - from} last={last}>{children}</Fader>
    </Sequence>
  );
};
const Fader: React.FC<{ lead: number; dur: number; last?: boolean; children: React.ReactNode }> = ({ lead, dur, last, children }) => {
  const t = useT();
  const a = lead ? prog(t, 0, lead + 0.1, easeOut) : 1;
  const b = last ? 1 : 1 - prog(t, lead + dur - 0.05, lead + dur + OV, easeIn);
  return (
    <AbsoluteFill style={{ opacity: a * b }}>
      <Sequence from={Math.round(lead * FPS)} layout="none">{children}</Sequence>
    </AbsoluteFill>
  );
};
const World: React.FC<{ p: Pose; children: React.ReactNode }> = ({ p, children }) => <div style={camStyle(p)}>{children}</div>;
const Bg: React.FC<{ p: Pose; children: React.ReactNode }> = ({ p, children }) => (
  <AbsoluteFill style={{ ...dotPaper, backgroundPosition: `${-p.cx * 0.15}px ${-p.cy * 0.15}px`, overflow: 'hidden' }}>{children}</AbsoluteFill>
);
/** LLM 逐字吐出（per 秒／字） */
const stream = (s: string, t: number, at: number, per = 0.028) => s.slice(0, Math.max(0, Math.min(s.length, Math.floor((t - at) / per))));
const Mark: React.FC<{ k: number; children: React.ReactNode; pad?: number }> = ({ k, children, pad }) => (
  <span style={{ position: 'relative', display: 'inline-block', isolation: 'isolate' }}>{children}<Brush k={k} pad={pad} /></span>
);
const inOut = (t: number, a: number, b: number, dur = 0.35) => prog(t, a, a + dur, easeOut) * (1 - prog(t, b, b + 0.25, easeIn));

// ───────────────────────── 1. 數據：人形點陣 ─────────────────────────

const Person: React.FC<{ s: number; fill: string; stroke: string; o?: number }> = ({ s, fill, stroke, o = 1 }) => (
  <svg width={36 * s} height={48 * s} viewBox="0 0 36 48" style={{ display: 'block', opacity: o, overflow: 'visible' }}>
    <circle cx={18} cy={11} r={9} fill={fill} stroke={stroke} strokeWidth={2.6} />
    <path d="M3 46 V36 C3 27 9 23 18 23 C27 23 33 27 33 36 V46 Z" fill={fill} stroke={stroke} strokeWidth={2.6} strokeLinejoin="round" />
  </svg>
);
const N = 73, COLS = 13;
const home = (i: number) => ({ x: 960 + ((i % COLS) - (COLS - 1) / 2) * 96, y: 560 + (Math.floor(i / COLS) - 2.5) * 118 });
/** 固定的「現在有參加」27 人、其中 20 人有落差（決定性挑選，不用亂數） */
const ORDER = Array.from({ length: N }, (_, i) => i).sort((a, b) => ((a * 37) % 73) - ((b * 37) % 73));
const MEMBERS = ORDER.slice(0, 27);
const GAP = MEMBERS.slice(0, 20);
const memberSlot = (m: number) => ({ x: 1190 + ((m % 9) - 4) * 112, y: 560 + (Math.floor(m / 9) - 1) * 160 });
// 問卷：現役社員 27 人可複選，時間投入 8、程度要求 7、氣氛 7
const PILES = [{ w: '時間投入', n: 8 }, { w: '程度要求', n: 7 }, { w: '社團氣氛', n: 7 }] as const;
const PILE_Y = 690;
const pileSlot = (g: number, j: number) => ({ x: 560 + g * 400 + ((j % 2) - 0.5) * 104, y: PILE_Y - Math.floor(j / 2) * 118 });
const QUOTES = STUDENT_QUOTES.filter((q) => q.text.length <= 19).slice(0, 8);
/** 抱怨泡泡散在整個畫面（左上角座標），左右交替出現 */
const QUOTE_POS = [[110, 120, -2], [1250, 90, 1.5], [640, 300, 1], [1450, 420, -1.5], [150, 520, 2], [880, 610, -1], [1150, 860, 1.5], [260, 860, -2]];
const qW = (s: string) => s.length * 30 + 50;
/** 每個泡泡縮回離它最近的小人（抱怨→數據） */
const QUOTE_HOME = QUOTE_POS.map(([x, y], k) => {
  const cx = x + qW(QUOTES[k]?.text ?? '') / 2, cy = y + 40;
  let best = 0, bd = Infinity;
  for (let i = 0; i < N; i++) { const h = home(i); const d = Math.hypot(h.x - cx, h.y - cy); if (d < bd) { bd = d; best = i; } }
  return home(best);
});
const D = { quote0: 0.835, quoteGap: 0.388, shake: [2.4, GO1] as const, member: 5.15, counter: [5.2, 6.5] as const, stat: [5.05, 7.9] as const, piles: 8.1, head: 8.95, label: 9.25, num: 9.55, out: 11.75 };

const DataScene: React.FC = () => {
  const t = useT();
  const p = drift(t, track(t, { cx: 960, cy: 540, z: 1.0 }, [
    { t0: 0.2, t1: 4.1, to: { cx: 960, cy: 540, z: 1.06 }, ease: (x) => x },
    { t0: GO1, t1: GO1 + 0.7, to: { cx: 900, cy: 560, z: 1.0 } },
    { t0: 7.9, t1: 8.8, to: { cx: 960, cy: 530, z: 1.02 } },
    { t0: D.out - 0.1, t1: V8_SCENES.title1, to: { cx: 960, cy: 480, z: 1.5 }, ease: easeIn },
  ]));
  const regroup = prog(t, GO1, GO1 + 0.8, easeInOut);
  const toPiles = prog(t, D.piles, D.piles + 0.9, easeInOut);
  const counter = prog(t, D.counter[0], D.counter[1], easeOut);
  const statIn = inOut(t, D.stat[0], D.stat[1], 0.4);
  const out = 1 - prog(t, D.out, V8_SCENES.title1 - 0.05, easeIn);
  // 抱怨越來越多就越晃，go 那一下停
  const shake = prog(t, D.shake[0], D.shake[1]) * (t < GO1 ? 1 : 0);
  const shakeXY = `translate(${Math.sin(t * 40) * 4 * shake}px, ${Math.cos(t * 33) * 4 * shake}px)`;
  const people = Array.from({ length: N }, (_, i) => {
    const h = home(i);
    const d = Math.hypot(h.x - 960, h.y - 560);
    const born = pop(t, -0.45 + d * 0.0018);
    const mi = MEMBERS.indexOf(i), gi = GAP.indexOf(i);
    let x = h.x, y = h.y, s = 1.15 * born, fill: string = color.surface, stroke: string = color.fgMuted, o = 1;
    if (mi < 0) { o = 1 - 0.85 * regroup - 0.15 * toPiles; s *= 1 - 0.3 * regroup; }
    else {
      const m = memberSlot(mi);
      x = lerp(x, m.x, regroup); y = lerp(y, m.y, regroup); s *= lerp(1, 1.45, regroup);
      stroke = regroup > 0.5 ? color.fg : color.fgMuted;
      if (gi >= 0 && t >= D.member + gi * 0.065) fill = color.spark;
      if (gi < 0) o = 1 - toPiles;
      if (gi >= 0) {
        const g = gi < 8 ? 0 : gi < 15 ? 1 : 2, j = gi < 8 ? gi : gi < 15 ? gi - 8 : gi - 15;
        const ps = pileSlot(g, j), k = prog(t, D.piles + gi * 0.02, D.piles + 0.8 + gi * 0.02, easeInOut);
        x = lerp(x, ps.x, k); y = lerp(y, ps.y, k); s = lerp(s, 1.5, k);
      }
    }
    return { x, y, s, fill, stroke, o };
  });
  // 程度、氣氛各補到 7 個：多勾的 2 人次從畫面外補進來
  const extra = [{ g: 1, j: 6 }, { g: 2, j: 6 }].map(({ g, j }, e) => ({ ...pileSlot(g, j), k: pop(t, D.piles + 0.9 + e * 0.12) }));
  return (
    <Bg p={p}>
      <World p={p}>
        <div style={{ opacity: out, transform: shakeXY }}>
          {people.map((q, i) => (
            <div key={i} style={{ position: 'absolute', left: q.x - 18 * q.s, top: q.y - 24 * q.s }}>
              <Person s={q.s} fill={q.fill} stroke={q.stroke} o={q.o} />
            </div>
          ))}
          {extra.map((q, e) => (
            <div key={e} style={{ position: 'absolute', left: q.x - 18 * 1.5, top: q.y - 24 * 1.5, transform: `scale(${q.k})` }}>
              <Person s={1.5} fill={color.spark} stroke={color.fg} />
            </div>
          ))}
          {QUOTES.map((q, k) => {
            const pk = pop(t, D.quote0 + k * D.quoteGap);
            // go：每個泡泡縮成一點，飛回它旁邊的小人身上
            const sk = prog(t, GO1 - 0.02 + k * 0.025, GO1 + 0.38 + k * 0.025, easeIn);
            if (pk <= 0 || sk >= 1) return null;
            const [x, y, r] = QUOTE_POS[k];
            const w = qW(q.text), h = QUOTE_HOME[k];
            const dx = (h.x - (x + w / 2)) * sk, dy = (h.y - (y + 40)) * sk;
            return (
              <div key={k} style={{ position: 'absolute', left: x, top: y, transformOrigin: `${w / 2}px 40px`, transform: `translate(${dx}px, ${dy}px) scale(${pk * (1 - sk)}) rotate(${r}deg)` }}>
                <div style={{ background: color.surface, border: `3px solid ${color.borderInk}`, borderRadius: 18, boxShadow: `5px 5px 0 ${color.borderInk}`, padding: '14px 22px', fontSize: 30, ...bold, color: color.fg, whiteSpace: 'nowrap' }}>{q.text}</div>
              </div>
            );
          })}
          <div style={{ position: 'absolute', left: 110, top: 380, opacity: statIn, transform: `translateY(${(1 - statIn) * 30}px)` }}>
            <div style={{ ...display, fontSize: 210, color: color.fg, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{Math.round(74 * counter)}%</div>
          </div>
          <div style={{ position: 'absolute', left: 300, top: 860, width: 1320, textAlign: 'center', ...display, fontSize: 64, color: color.fg, opacity: statIn }}>
            加入社團後，覺得跟想的不一樣
          </div>
          {(() => {
            const k = prog(t, D.head, D.head + 0.5, easeOut);
            return <div style={{ position: 'absolute', left: 360, top: 110, width: 1200, textAlign: 'center', ...display, fontSize: 76, color: color.fg, opacity: k, filter: `blur(${(1 - k) * 12}px)`, transform: `translateY(${(1 - k) * 24}px)` }}>哪裡不一樣？</div>;
          })()}
          {PILES.map(({ w, n }, g) => {
            const k = pop(t, D.label + g * 0.15), kn = pop(t, D.num + g * 0.15);
            return (
              <div key={w} style={{ position: 'absolute', left: 560 + g * 400 - 190, top: PILE_Y + 70, width: 380, textAlign: 'center' }}>
                <div style={{ ...display, fontSize: 68, color: color.fg, transform: `scale(${k})`, opacity: clamp01(k * 2) }}>{w}</div>
                <div style={{ marginTop: 6, fontSize: 44, ...bold, color: color.fgMuted, transform: `scale(${kn})`, opacity: clamp01(kn * 2) }}>{n} 人</div>
              </div>
            );
          })}
        </div>
      </World>
    </Bg>
  );
};

// ───────────────────────── 標題切換（Notion 式模糊換字） ─────────────────────────

/**
 * 「？」是同一個物件：先晃著跳進來，換句時翻面變成「！」、滑到新句尾重重落下。
 * 中文字與全形標點都是 1em 寬，所以位置用字數直接算。
 */
const FS = 170;
const TitleSwap: React.FC<{ a: string; b: string; dur: number }> = ({ a, b, dur }) => {
  const t = useT();
  const sw = 1.9;
  const aIn = prog(t, 0, 0.5, easeOut), aOut = prog(t, sw, sw + 0.3, easeIn);
  const z = 1 + 0.12 * t / dur + 0.35 * prog(t, dur - 0.45, dur, easeIn);
  const endX = (n: number) => (-(n + 1) * FS) / 2 + n * FS; // 句尾標點的左緣（以中心為 0）
  const bDone = sw + 0.12 + (b.length - 1) * 0.07 + 0.3;
  // 問號：句子出來後彈進來、晃兩下
  const qIn = pop(t, 0.45);
  const wob = Math.sin((t - 0.45) * 14) * 16 * Math.exp(-(t - 0.45) * 3.2) * (t > 0.45 ? 1 : 0);
  // 翻面：0→1 期間轉 180 度，過一半換成驚嘆號，同時滑到新句尾
  const flip = prog(t, sw - 0.05, bDone, easeInOut);
  const isBang = flip > 0.5;
  const x = lerp(endX(a.length), endX(b.length), flip);
  const lift = Math.sin(Math.PI * flip) * 120;
  const land = t > bDone ? pop(t, bDone) : 0;
  const slam = t > bDone ? 1 + 0.35 * (1 - land) : 1;
  const qScale = t < sw ? qIn : slam;
  return (
    <AbsoluteFill style={{ ...dotPaper, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <div style={{ transform: `scale(${z}) translate(${t > bDone ? Math.sin(t * 60) * 5 * (1 - prog(t, bDone, bDone + 0.25)) : 0}px, 0)`, position: 'relative', width: 1, height: 300 }}>
        <div style={{ position: 'absolute', left: endX(a.length) - a.length * FS, top: 0, height: 300, display: 'flex', alignItems: 'center', ...display, fontSize: FS, lineHeight: 1, color: color.fg, opacity: aIn * (1 - aOut), filter: `blur(${(1 - aIn) * 14 + aOut * 18}px)`, transform: `translateY(${(1 - aIn) * 30 - aOut * 40}px)`, whiteSpace: 'nowrap' }}>{a}</div>
        <div style={{ position: 'absolute', left: endX(b.length) - b.length * FS, top: 0, height: 300, display: 'flex', alignItems: 'center', ...display, fontSize: FS, lineHeight: 1, color: color.fg }}>
          {[...b].map((c, i) => {
            const k = prog(t, sw + 0.12 + i * 0.07, sw + 0.62 + i * 0.07, easeOut);
            return <span key={i} style={{ width: FS, textAlign: 'center', opacity: k, filter: `blur(${(1 - k) * 16}px)`, transform: `translateY(${(1 - k) * 50}px)`, display: 'inline-block' }}>{c}</span>;
          })}
        </div>
        <div style={{ position: 'absolute', left: x, top: 0, width: FS, height: 300, display: 'flex', alignItems: 'center', justifyContent: 'center', perspective: 800 }}>
          <div style={{ ...display, fontSize: FS, lineHeight: 1, color: color.fg, opacity: clamp01(qIn * 2), transformOrigin: '50% 85%', transform: `translateY(${-lift}px) rotateY(${flip * 180 + (isBang ? 180 : 0)}deg) rotate(${wob}deg) scale(${qScale})` }}>
            {isBang ? '！' : '？'}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ───────────────────────── 幹部的亂：通知一直跳 ─────────────────────────

const CHAOS_POS = [[150, 160, -3], [1060, 120, 2], [560, 380, 1.5], [1180, 430, -2], [240, 600, 2.5], [900, 690, -1.5], [1330, 560, 3], [420, 860, -2]];
/** go（場景結束那一拍）時全部掉下去 */
const OfficerChaos: React.FC<{ dur: number }> = ({ dur }) => {
  const t = useT();
  const go = dur - 0.06;
  const shake = prog(t, 1.6, go) * (t < go ? 1 : 0);
  const z = 1 + 0.1 * prog(t, 0, go, (x) => x);
  return (
    <AbsoluteFill style={{ ...dotPaper, overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `scale(${z}) translate(${Math.sin(t * 40) * 3 * shake}px, ${Math.cos(t * 33) * 3 * shake}px)` }}>
        {OFFICER_QUOTES.map((q, k) => {
          const [x, y, r] = CHAOS_POS[k];
          const pk = pop(t, 0.1 + k * 0.4);
          const fall = prog(t, go + k * 0.02, go + 0.4 + k * 0.02, easeIn);
          return (
            <div key={k} style={{ position: 'absolute', left: x, top: y + fall * 900, transform: `rotate(${r + fall * r * 6}deg) scale(${pk})`, opacity: clamp01(pk * 2) }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 18, background: color.surface, border: `3px solid ${color.borderInk}`, borderRadius: 20, boxShadow: `6px 6px 0 ${color.borderInk}`, padding: '18px 28px 18px 18px' }}>
                <div style={{ width: 52, height: 52, borderRadius: 999, background: k % 2 ? color.brandSoft : color.surfaceSunken, border: `2.5px solid ${color.borderInk}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30, ...bold, color: color.fg }}>？</div>
                <div style={{ fontSize: 40, ...bold, color: color.fg, whiteSpace: 'nowrap' }}>{q}</div>
              </div>
            </div>
          );
        })}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ───────────────────────── 幹部：AI 海報解析 ─────────────────────────

const PO = {
  title: '抽出標題：中央美術社 115-1 行事曆（暫定）',
  desc: '中央美術社 115-1 學期行事曆公開！包含素描、壓克力、水墨等豐富社課，社課地點於據德樓 B1 美術社辦，一學期社費 350 元。',
  alert: '偵測到活動招募／時間地點資訊：建議直接「帶入建立活動」開放報名或投票時間，避免活動宣傳海報混入日常動態牆。',
  miss: '新手資訊建議補填：零基礎可否、非社員可否、時數',
};
const POSTER = { x: 150, y: 170, w: 520, h: (520 * 2000) / 1414 };
const RP = { x: 760, y: 170, w: 1040 };
const PosterScene: React.FC = () => {
  const t = useT();
  const p = drift(t, track(t, { cx: 960, cy: 540, z: 1.0 }, [
    { t0: 1.7, t1: 2.4, to: { cx: 420, cy: 520, z: 1.25 } },
    { t0: 3.0, t1: 3.7, to: { cx: 1260, cy: 360, z: 1.45 } },
    { t0: 6.7, t1: 7.3, to: { cx: 1180, cy: 640, z: 1.75 } },
    { t0: 8.6, t1: 9.1, to: { cx: 1120, cy: 700, z: 1.45 } },
    { t0: 9.5, t1: 10.2, to: { cx: 960, cy: 540, z: 1.0 } },
  ]));
  const drag = prog(t, 0.2, 1.4, easeInOut);
  const settle = pop(t, 1.4);
  const px = lerp(1900, POSTER.x, drag), py = lerp(700, POSTER.y, drag);
  const scan = prog(t, 1.9, 3.0, easeInOut);
  const scanning = t > 1.85 && t < 3.15;
  const panelIn = prog(t, 2.9, 3.4, easeOut);
  const btnY = RP.y + 610;
  const cur: Way[] = [
    { t: 0.2, x: 1900 + 200, y: 700 + 300 }, { t: 1.4, x: POSTER.x + 260, y: POSTER.y + 300 }, { t: 2.2, x: POSTER.x + 300, y: POSTER.y + 340 },
    { t: 8.2, x: 1750, y: 980 }, { t: 9.0, x: RP.x + 250, y: btnY - 95 },
  ];
  const c = cursorAt(t, cur);
  const press = pressAt(t, 9.12);
  const missK = inOut(t, 7.6, 8.7);
  const L = (s: string, at: number, per?: number) => stream(s, t, at, per);
  return (
    <Bg p={p}>
      <World p={p}>
        <div style={{ position: 'absolute', left: POSTER.x - 30, top: POSTER.y - 30, width: POSTER.w + 60, height: POSTER.h + 60, borderRadius: 30, border: `3px dashed ${color.fgMuted}`, opacity: prog(t, 0.1, 0.5, easeOut) * (1 - settle * 0.6) }} />
        <div style={{ position: 'absolute', left: px, top: py, width: POSTER.w, height: POSTER.h, transform: `rotate(${(1 - drag) * 8 + (1 - settle) * 2}deg) scale(${1 + 0.05 * (1 - settle) * drag})`, border: `3px solid ${color.borderInk}`, borderRadius: 14, overflow: 'hidden', boxShadow: `${8 - 2 * settle}px ${8 - 2 * settle}px 0 ${color.borderInk}` }}>
          <Img src={staticFile('stills/art-calendar-poster.jpg')} style={{ width: POSTER.w, height: POSTER.h, display: 'block' }} />
          {scanning && (
            <>
              <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: scan * POSTER.h, background: color.spark, opacity: 0.22 }} />
              <div style={{ position: 'absolute', left: 0, right: 0, top: scan * POSTER.h - 3, height: 6, background: color.fg }} />
            </>
          )}
        </div>
        {scanning && <div style={{ position: 'absolute', left: POSTER.x + POSTER.w - 40, top: POSTER.y + scan * POSTER.h - 30 }}><Sparkle size={60} spin={t * 0.9} tone={color.brand} /></div>}
        <div style={{ position: 'absolute', left: RP.x, top: RP.y, width: RP.w, opacity: panelIn, transform: `translateY(${(1 - panelIn) * 30}px)`, background: color.surfaceSunken, borderRadius: 26, padding: '34px 38px', boxSizing: 'border-box', minHeight: 720 }}>
          <div style={{ fontSize: 34, ...bold, color: color.fg, minHeight: 48 }}>{L(PO.title, 3.3)}</div>
          <div style={{ fontSize: 28, ...ui, color: color.fgMuted, lineHeight: 1.55, marginTop: 14, minHeight: 130 }}>{L(PO.desc, 4.1, 0.022)}</div>
          {t > 5.5 && (
            <div style={{ marginTop: 16, background: color.brandSoft, borderRadius: 18, padding: '20px 24px', fontSize: 28, ...bold, color: color.brandSoftFg, lineHeight: 1.5, minHeight: 90, opacity: prog(t, 5.5, 5.8) }}>{L(PO.alert, 5.6, 0.02)}</div>
          )}
          <div style={{ marginTop: 26, fontSize: 32, ...bold, color: color.brandSoftFg, minHeight: 44, display: 'flex', gap: 12, alignItems: 'center' }}>
            {t > 6.9 && <Sparkle size={32} spin={clamp01((t - 6.9) / 1.2)} tone={color.brand} />}
            <Mark k={missK} pad={10}>{L(PO.miss, 7.0, 0.03)}</Mark>
          </div>
          <div style={{ display: 'flex', gap: 22, marginTop: 34, opacity: prog(t, 8.0, 8.4, easeOut) }}>
            <TactileBtn w={420} h={84} press={press} bg={color.brand} fg={color.onBrand} fs={30}>帶入「建立活動」表單</TactileBtn>
            <TactileBtn w={450} h={84} press={0} bg={color.surface} fg={color.fg} fs={30}>仍要帶入「作品／日常」表單</TactileBtn>
          </div>
        </div>
        {(t < 2.4 || t > 8.1) && <Cursor x={c.x} y={c.y} z={1 / Math.pow(p.z, 0.45)} press={press} o={t < 2.4 ? 1 - prog(t, 2.2, 2.4) : prog(t, 8.1, 8.3)} />}
      </World>
    </Bg>
  );
};

// ───────────────────────── 幹部：交接 ─────────────────────────

const HO = { x: 200, y: 110, w: 1520 };
const SmallCard: React.FC<{ x: number; y: number; w: number; at: number; t: number; children: React.ReactNode }> = ({ x, y, w, at, t, children }) => {
  const k = prog(t, at, at + 0.6, easeOut);
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, perspective: 1600, opacity: clamp01(k * 3) }}>
      <div style={{ transform: `rotateY(${(1 - k) * 80}deg) translateY(${(1 - k) * 60}px)`, transformOrigin: '0 50%' }}>
        <Panel style={{ padding: '28px 30px' }}>{children}</Panel>
      </div>
    </div>
  );
};
const HandoverScene: React.FC = () => {
  const t = useT();
  const p = drift(t, track(t, { cx: 960, cy: 230, z: 1.18 }, [
    { t0: 0.4, t1: 1.2, to: { cx: 1180, cy: 250, z: 1.45 } },
    { t0: 2.4, t1: 3.1, to: { cx: 960, cy: 540, z: 0.95 } },
    { t0: 3.3, t1: 3.8, to: { cx: 400, cy: 640, z: 1.6 } },
    { t0: 4.3, t1: 4.8, to: { cx: 960, cy: 660, z: 1.55 } },
    { t0: 5.15, t1: 5.7, to: { cx: 1530, cy: 720, z: 1.7 } },
  ]));
  const accept = 1.45;
  const press = pressAt(t, accept);
  const done = t > accept + 0.1;
  const stamp = pop(t, accept + 0.25);
  const role = prog(t, 3.85, 4.2, easeInOut);
  // 提醒要讀完：鏡頭停在這張卡直到換場（約 2.5 秒）
  const tipK = inOut(t, 5.8, 7.6);
  const cur: Way[] = [{ t: 0.3, x: 1800, y: 520 }, { t: accept - 0.1, x: 1450, y: 262 }, { t: 2.4, x: 1460, y: 270 }];
  const c = cursorAt(t, cur);
  return (
    <Bg p={p}>
      <World p={p}>
        <Panel style={{ position: 'absolute', left: HO.x, top: HO.y, width: HO.w, opacity: prog(t, 0, 0.3) }}>
          <div style={{ fontSize: 34, ...bold, color: color.fg }}>待確認的社長交接邀請</div>
          <div style={{ marginTop: 20, background: done ? color.successSoft : color.brandSoft, borderRadius: 20, padding: '22px 26px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 28, ...bold, color: color.fg }}>「中大松風美術與插畫社」現任社長 陳映彤 邀請你接任新任社長</div>
              <div style={{ fontSize: 24, ...ui, color: color.fgMuted, marginTop: 8 }}>{done ? '你已接任社長' : '邀請有效期限至：2026/12/10 01:15'}</div>
            </div>
            {!done && (
              <div style={{ display: 'flex', gap: 16 }}>
                <TactileBtn w={170} h={74} press={press} bg={color.brand} fg={color.onBrand} fs={28}>接受交接</TactileBtn>
                <TactileBtn w={120} h={74} press={0} bg={color.surface} fg={color.fg} fs={28}>婉拒</TactileBtn>
              </div>
            )}
          </div>
        </Panel>
        {stamp > 0 && (
          <div style={{ position: 'absolute', left: 1440, top: 150, transform: `scale(${lerp(2.4, 1, stamp)}) rotate(${lerp(-30, -8, stamp)}deg)`, opacity: clamp01(stamp * 3) }}>
            <ScallopStamp size={190} state="bright" shadowPx={5} />
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', ...display, fontSize: 50, color: color.fg }}>已交接</div>
          </div>
        )}
        <SmallCard x={120} y={470} w={560} at={2.9} t={t}>
          <div style={{ fontSize: 30, ...bold, color: color.fg }}>中大松風美術與插畫社</div>
          <div style={{ fontSize: 26, ...ui, color: color.fgMuted, marginTop: 12 }}>國立中央大學</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 26, fontSize: 30, ...bold, color: color.fg }}>
            你的權限
            <div style={{ perspective: 600 }}>
              <div style={{ padding: '8px 20px', borderRadius: 12, border: `2.5px solid ${color.borderInk}`, background: role > 0.5 ? color.fg : color.surface, color: role > 0.5 ? color.spark : color.fg, transform: `rotateX(${role < 0.5 ? role * 180 : (role - 1) * 180}deg)` }}>{role > 0.5 ? '社長' : '社員'}</div>
            </div>
          </div>
        </SmallCard>
        <SmallCard x={720} y={470} w={480} at={3.05} t={t}>
          <div style={{ fontSize: 30, ...bold, color: color.fg }}>近期活動清單</div>
          {['週四晚間自由水彩速寫', '期初社課：廣告顏料星空', '期末聯展佈展'].map((s, i) => (
            <div key={s} style={{ marginTop: 16, background: color.surfaceSunken, borderRadius: 14, padding: '14px 18px', fontSize: 25, ...bold, color: color.fg, opacity: prog(t, 4.4 + i * 0.12, 4.8 + i * 0.12, easeOut), transform: `translateX(${(1 - prog(t, 4.4 + i * 0.12, 4.8 + i * 0.12, easeOut)) * 30}px)` }}>{s}</div>
          ))}
        </SmallCard>
        <SmallCard x={1240} y={470} w={580} at={3.2} t={t}>
          <div style={{ fontSize: 30, ...bold, color: color.fg }}>繳交成果與結案</div>
          <div style={{ fontSize: 24, ...ui, color: color.fgMuted, marginTop: 8 }}>教務處教學發展中心</div>
          <div style={{ fontSize: 26, ...bold, color: color.fg, marginTop: 20 }}>辦過的人提醒你</div>
          <div style={{ marginTop: 12, background: color.surfaceSunken, borderRadius: 14, padding: '16px 18px', fontSize: 26, ...ui, color: color.fg, lineHeight: 1.5 }}>
            <Mark k={tipK} pad={4}>成果簡報要附活動照片，</Mark><br />截止前一週先寄給承辦窗口確認格式。
            <div style={{ fontSize: 22, color: color.fgMuted, marginTop: 6 }}>本社・2026/12/03</div>
          </div>
        </SmallCard>
        {t < 2.6 && <Cursor x={c.x} y={c.y} z={1 / Math.pow(p.z, 0.45)} press={press} o={1 - prog(t, 2.2, 2.5)} />}
      </World>
    </Bg>
  );
};

// ───────────────────────── 社團：雷達圖 ─────────────────────────

const C0 = { x: 960, y: 560 };
const ring = (r: number, n: number, off: number) => Array.from({ length: n }, (_, i) => ({ x: C0.x + r * Math.cos(off + (i / n) * Math.PI * 2), y: C0.y + r * 0.82 * Math.sin(off + (i / n) * Math.PI * 2) }));
const NEAR = ring(170, 6, 0.3), MID = ring(330, 5, -0.9), FAR = ring(480, 9, 0.1);
const PICK = 1; // MID 裡亮起的那一個
const RadarMap: React.FC = () => {
  const t = useT();
  const q = prog(t, 0, 0.5, easeOut), qOut = prog(t, 2.0, 2.35, easeIn);
  const target = MID[PICK];
  const p = drift(t, track(t, { cx: 960, cy: 560, z: 1.0 }, [
    { t0: 5.0, t1: 5.8, to: { cx: (960 + target.x) / 2, cy: (560 + target.y) / 2, z: 1.25 } },
    { t0: 7.2, t1: 8.2, to: { cx: target.x, cy: target.y, z: 6 }, ease: easeIn },
  ]));
  const nodesIn = (i: number) => pop(t, 2.3 + i * 0.05);
  const nearGray = prog(t, 3.7, 4.0), farGray = prog(t, 4.4, 4.7);
  const lit = pop(t, 5.2);
  const line = prog(t, 5.0, 5.4, easeOut);
  const sweep = (t - 2.4) * 2.2;
  const Node: React.FC<{ x: number; y: number; k: number; gray: number; s?: number }> = ({ x, y, k, gray, s = 54 }) => (
    <div style={{ position: 'absolute', left: x - s / 2, top: y - s / 2, transform: `scale(${k})`, opacity: 1 - 0.55 * gray }}>
      <ScallopStamp size={s} state={gray > 0.5 ? 'faint' : 'demo'} shadowPx={gray > 0.5 ? 0 : 3} />
    </div>
  );
  const chip = (s: string, x: number, y: number, at: number) => {
    const k = pop(t, at);
    return <div style={{ position: 'absolute', left: x, top: y, transform: `scale(${k})`, opacity: clamp01(k * 2), padding: '8px 20px', borderRadius: 14, border: `2.5px solid ${color.borderInk}`, background: color.surface, fontSize: 32, ...bold, color: color.fg, whiteSpace: 'nowrap' }}>{s}</div>;
  };
  return (
    <Bg p={p}>
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ ...display, fontSize: 130, color: color.fg, opacity: q * (1 - qOut), filter: `blur(${(1 - q) * 12 + qOut * 14}px)`, transform: `translateY(${-qOut * 60}px) scale(${1 + 0.06 * t})` }}>社團只跟熟的合作？</div>
      </AbsoluteFill>
      <World p={p}>
        <div style={{ opacity: prog(t, 2.1, 2.5) }}>
          {[170, 330, 480].map((r) => (
            <div key={r} style={{ position: 'absolute', left: C0.x - r, top: C0.y - r * 0.82, width: 2 * r, height: 2 * r * 0.82, borderRadius: '50%', border: `2px dashed ${color.line}` }} />
          ))}
          {t > 2.4 && t < 5.2 && (
            <div style={{ position: 'absolute', left: C0.x - 500, top: C0.y - 410, width: 1000, height: 820, borderRadius: '50%', background: `conic-gradient(from ${sweep}rad, ${color.spark} 0deg, transparent 50deg)`, opacity: 0.45 * (1 - prog(t, 4.9, 5.2)) }} />
          )}
          {line > 0 && (
            <svg style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} width={1920} height={1080}>
              <path d={`M${C0.x} ${C0.y} Q ${(C0.x + target.x) / 2 + 40} ${(C0.y + target.y) / 2 - 80} ${target.x} ${target.y}`} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - line} fill="none" stroke={color.fg} strokeWidth={4} strokeLinecap="round" />
            </svg>
          )}
          {NEAR.map((n, i) => <Node key={'n' + i} x={n.x} y={n.y} k={nodesIn(i)} gray={nearGray} />)}
          {FAR.map((n, i) => <Node key={'f' + i} x={n.x} y={n.y} k={nodesIn(i + 6)} gray={farGray} />)}
          {MID.map((n, i) => i === PICK ? null : <Node key={'m' + i} x={n.x} y={n.y} k={nodesIn(i + 15)} gray={prog(t, 4.9, 5.1)} />)}
          <div style={{ position: 'absolute', left: target.x - 40, top: target.y - 40, transform: `scale(${nodesIn(15) * (1 + 0.45 * lit)})` }}>
            <ScallopStamp size={80} state={lit > 0.1 ? 'bright' : 'demo'} shadowPx={4} />
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 34, ...bold, color: color.fg, opacity: lit }}>創</div>
          </div>
          <div style={{ position: 'absolute', left: C0.x - 70, top: C0.y - 70, transform: `scale(${pop(t, 2.2)})` }}>
            <ScallopStamp size={140} state="recreation" shadowPx={5} />
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 58, ...bold, color: color.fg }}>遊</div>
          </div>
          {chip('太像', C0.x - 60, C0.y + 190, 3.8)}
          {chip('太遠', C0.x + 470, C0.y + 330, 4.5)}
          <div style={{ position: 'absolute', left: target.x + 70, top: target.y - 60, opacity: prog(t, 5.4, 5.8, easeOut), transform: `translateX(${(1 - prog(t, 5.4, 5.8, easeOut)) * 30}px)` }}>
            <div style={{ fontSize: 24, ...ui, color: color.fgMuted }}>清華大學</div>
            <div style={{ fontSize: 36, ...bold, color: color.fg, whiteSpace: 'nowrap' }}>清大創客智造社</div>
          </div>
          {chip('主題接得上', target.x + 70, target.y + 20, 5.9)}
          {chip('技能補得上', target.x + 70, target.y + 80, 6.1)}
        </div>
      </World>
    </Bg>
  );
};

// ───────────────────────── 社團：雷達卡＋雙方點頭 ─────────────────────────

const RC = { x: 410, y: 150, w: 1100 };
const RadarCard: React.FC = () => {
  const t = useT();
  const slide = prog(t, 4.6, 5.4, easeInOut);
  const join = prog(t, 8.0, 8.6, easeInOut);
  const p = drift(t, track(t, { cx: 960, cy: 400, z: 1.5 }, [
    { t0: 1.7, t1: 2.3, to: { cx: 960, cy: 600, z: 1.45 } },
    { t0: 3.2, t1: 3.7, to: { cx: 760, cy: 820, z: 1.45 } },
    { t0: 4.5, t1: 5.4, to: { cx: 1000, cy: 520, z: 0.95 } },
    { t0: 5.5, t1: 6.0, to: { cx: 1420, cy: 540, z: 1.2 } },
    { t0: 7.9, t1: 8.7, to: { cx: 1000, cy: 500, z: 1.0 } },
  ]));
  const cardIn = prog(t, 0, 0.5, easeOut);
  const pressA = pressAt(t, 4.0), sent = t > 4.1;
  const pressB = pressAt(t, 6.6), agreed = t > 6.7;
  const ax = lerp(RC.x, 60, slide) + join * 120;
  const ay = lerp(RC.y, 160, slide);
  const as = lerp(1, 0.72, slide);
  const bx = lerp(2000, 1000, slide) - join * 90;
  const curA: Way[] = [{ t: 3.0, x: 1500, y: 1050 }, { t: 3.9, x: RC.x + 190, y: RC.y + 565 }, { t: 4.4, x: RC.x + 205, y: RC.y + 580 }];
  const curB: Way[] = [{ t: 5.6, x: 1950, y: 1000 }, { t: 6.5, x: bx + 280, y: 640 }, { t: 7.3, x: bx + 300, y: 660 }];
  const ca = cursorAt(t, curA), cb = cursorAt(t, curB);
  return (
    <Bg p={p}>
      <World p={p}>
        <div style={{ position: 'absolute', left: ax, top: ay, width: RC.w, transformOrigin: '0 0', transform: `scale(${as * (0.9 + 0.1 * cardIn)})`, opacity: cardIn }}>
          <Panel style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '34px 40px 30px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
                <div style={{ position: 'relative' }}><ScallopStamp size={84} state="arts" shadowPx={0} /><div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 34, ...bold, color: color.fg }}>創</div></div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 24, ...ui, color: color.fgMuted }}>清華大學</div>
                  <div style={{ fontSize: 36, ...bold, color: color.fg }}>清大創客智造社</div>
                </div>
                <div style={{ padding: '8px 18px', borderRadius: 12, border: `2.5px solid ${color.borderInk}`, background: color.spark, fontSize: 26, ...bold, color: color.fg, transform: `scale(${pop(t, 0.5)})` }}>技能互補</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 30, fontSize: 46, ...bold, color: color.fg, minHeight: 64 }}>
                {t > 0.5 && t < 2.2 && <Sparkle size={40} spin={t - 0.5} tone={color.brand} />}
                {stream(RADAR.idea_title, t, 0.6, 0.06)}
              </div>
              <div style={{ display: 'flex', gap: 22, marginTop: 26 }}>
                {[['你們出', 'Unity/Godot原型開發、2D美術與Shader測試', '《松果守衛戰》Shader 光影測試原型'], ['對方出', '3D列印、嵌入式硬體與互動控制器製作', '清大創客智造社階段成果分享']].map(([h, b, l], i) => {
                  const k = prog(t, 1.8 + i * 0.25, 2.3 + i * 0.25, easeOut);
                  return (
                    <div key={h} style={{ flex: 1, background: color.surfaceSunken, borderRadius: 20, padding: '24px 26px', opacity: k, transform: `translateY(${(1 - k) * 30}px)` }}>
                      <div style={{ fontSize: 24, ...bold, color: color.fgMuted }}>{h}</div>
                      <div style={{ fontSize: 30, ...ui, color: color.fg, marginTop: 8, lineHeight: 1.45, minHeight: 88 }}>{b}</div>
                      <div style={{ fontSize: 24, ...bold, color: color.brandSoftFg, marginTop: 18 }}>{l} ↗</div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div style={{ borderTop: `3px dashed ${color.line}`, background: color.surfaceSunken, padding: '24px 40px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <TactileBtn w={sent ? 420 : 300} h={80} press={pressA} bg={sent ? color.fg : color.surface} fg={sent ? color.spark : color.fg} fs={30}>
                {sent ? <><Check k={prog(t, 4.1, 4.4, easeOut)} size={34} tone={color.spark} />已送出，等對方回覆</> : '有興趣聊聊'}
              </TactileBtn>
              <div style={{ fontSize: 28, ...bold, color: color.fgMuted }}>先跳過</div>
            </div>
          </Panel>
        </div>
        <div style={{ position: 'absolute', left: bx, top: 300, width: 860 }}>
          <Panel>
            <div style={{ fontSize: 24, ...ui, color: color.fgMuted }}>中央大學</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ fontSize: 34, ...bold, color: color.fg }}>中央大學遊戲創作社（創遊社）</div>
            </div>
            <div style={{ fontSize: 26, ...ui, color: color.fg, marginTop: 18, lineHeight: 1.55 }}>{RADAR.icebreaker}</div>
            <div style={{ marginTop: 26, minHeight: 90 }}>
              {agreed ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ alignSelf: 'flex-start', padding: '10px 20px', borderRadius: 14, border: `2.5px solid ${color.borderInk}`, background: color.successSoft, color: color.successFg, fontSize: 28, ...bold, transform: `scale(${pop(t, 6.7)})`, transformOrigin: '0 50%' }}>有興趣，已交換聯絡方式</div>
                  <div style={{ background: color.surfaceSunken, borderRadius: 16, padding: '16px 20px', fontSize: 26, ...bold, color: color.brandSoftFg, opacity: prog(t, 6.95, 7.25, easeOut) }}>Discord 社群伺服器　Instagram @ncu.gamedev</div>
                </div>
              ) : (
                <TactileBtn w={420} h={80} press={pressB} bg={color.brand} fg={color.onBrand} fs={30}>有興趣，交換聯絡方式</TactileBtn>
              )}
            </div>
          </Panel>
        </div>
        {join > 0 && (
          <div style={{ position: 'absolute', left: 880, top: 150, transform: `scale(${pop(t, 8.5)}) rotate(-6deg)` }}>
            <ScallopStamp size={150} state="bright" shadowPx={5} />
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', ...display, fontSize: 40, color: color.fg }}>合作</div>
          </div>
        )}
        {t > 3.0 && t < 4.6 && <Cursor x={ca.x} y={ca.y} z={1 / Math.pow(p.z, 0.45)} press={pressA} o={1 - prog(t, 4.35, 4.6)} />}
        {t > 5.6 && t < 7.5 && <Cursor x={cb.x} y={cb.y} z={1 / Math.pow(p.z, 0.45)} press={pressB} o={1 - prog(t, 7.25, 7.5)} />}
      </World>
    </Bg>
  );
};

// ───────────────────────── 一學期快剪 ─────────────────────────

const ST = [
  { m: '九月', who: '學生' }, { m: '十月', who: '幹部' }, { m: '十二月', who: '幹部' }, { m: '十二月', who: '學校' }, { m: '六月', who: '學校' },
];
const STX = (k: number) => 960 + k * 1100;
const STEP = 1.55;
const Montage: React.FC = () => {
  const t = useT();
  const moves: Move[] = ST.slice(1).map((_, k) => ({ t0: (k + 1) * STEP - 0.4, t1: (k + 1) * STEP, to: { cx: STX(k + 1), cy: 540, z: 1.25 } }));
  moves.push({ t0: 7.6, t1: 8.3, to: { cx: STX(4), cy: 540, z: 1.6 }, ease: easeIn });
  const p = drift(t, track(t, { cx: STX(0), cy: 540, z: 1.25 }, moves));
  const local = (k: number) => t - k * STEP;
  const fly = (k: number, s: string, i: number) => {
    const at = local(k) - 0.6 - i * 0.1;
    const kk = prog(at, 0, 0.5, easeOut);
    return <div key={s} style={{ transform: `translateY(${(1 - kk) * 30}px) scale(${0.5 + 0.5 * kk})`, opacity: kk, padding: '10px 20px', borderRadius: 14, border: `2.5px solid ${color.borderInk}`, background: color.successSoft, color: color.successFg, fontSize: 28, ...bold, display: 'flex', gap: 8, alignItems: 'center', whiteSpace: 'nowrap' }}><Check k={kk} size={26} tone={color.successFg} />{s}</div>;
  };
  const Btn: React.FC<{ k: number; label: string; done: string; w: number; dark?: boolean; primary?: boolean }> = ({ k, label, done, w, dark, primary }) => {
    const pr = pressAt(local(k), 0.55);
    const ok = local(k) > 0.62;
    return (
      <TactileBtn w={w} h={92} press={pr} bg={ok ? (dark ? color.fg : color.surfaceSunken) : primary ? color.brand : color.surface} fg={ok && dark ? color.spark : !ok && primary ? color.onBrand : color.fg} fs={34}>
        {ok ? <><Check k={prog(local(k), 0.62, 0.9, easeOut)} size={36} tone={dark ? color.spark : color.fg} />{done}</> : label}
      </TactileBtn>
    );
  };
  return (
    <Bg p={p}>
      <World p={p}>
        <div style={{ position: 'absolute', left: STX(0) - 400, top: 900, width: 4 * 1100 + 800, height: 4, background: color.line }} />
        <div style={{ position: 'absolute', left: STX(0) - 400, top: 900, width: Math.max(0, 400 + (t / STEP) * 1100), height: 4, background: color.fg }} />
        {ST.map((s, k) => {
          const a = prog(local(k), -0.3, 0.2, easeOut);
          return (
            <div key={k} style={{ position: 'absolute', left: STX(k), top: 0 }}>
              <div style={{ position: 'absolute', left: -14, top: 887, width: 28, height: 28, borderRadius: 99, background: a > 0.5 ? color.fg : color.surface, border: `3px solid ${color.borderInk}` }} />
              <div style={{ position: 'absolute', left: -400, width: 800, top: 230, textAlign: 'center', opacity: a, transform: `translateY(${(1 - a) * 30}px)` }}>
                <div style={{ ...display, fontSize: 96, color: color.fg }}>{s.m}</div>
                <div style={{ display: 'inline-block', marginTop: 12, padding: '6px 22px', borderRadius: 12, border: `2.5px solid ${color.borderInk}`, background: color.surface, fontSize: 30, ...bold, color: color.fg }}>{s.who}</div>
              </div>
              <div style={{ position: 'absolute', left: 0, top: 560, transform: 'translateX(-50%)', opacity: a, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div style={{ position: 'relative' }}>
                  {k === 0 && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 30, padding: '22px 22px 22px 32px', background: color.surface, border: `3px solid ${color.borderInk}`, borderRadius: 22, boxShadow: `5px 5px 0 ${color.borderInk}` }}>
                      <div style={{ whiteSpace: 'nowrap' }}>
                        <div style={{ fontSize: 36, ...bold, color: color.fg }}>素描社課</div>
                        <div style={{ fontSize: 26, ...ui, color: color.fgMuted, marginTop: 4 }}>9/22（二）19:00</div>
                      </div>
                      <Btn k={0} label="卡位" done="已報名" w={230} primary />
                    </div>
                  )}
                  {k === 1 && <><Btn k={1} label="發布到各平台" done="已發布" w={360} /><div style={{ position: 'absolute', left: '50%', top: 120, transform: 'translateX(-50%)', display: 'flex', gap: 16 }}>{['Discord', 'LINE', 'IG'].map((x, i) => fly(1, x, i))}</div></>}
                  {k === 2 && <Btn k={2} label="送出評鑑" done="已送出評鑑" w={380} />}
                  {k === 3 && (
                    <div style={{ display: 'flex', border: `3px solid ${color.borderInk}`, borderRadius: 18, padding: 8, background: color.surface, boxShadow: `5px 5px 0 ${color.borderInk}` }}>
                      {['社團狀態', '評鑑送件（待審 1）'].map((x, i) => {
                        const on = (i === 1) === (local(3) > 0.55);
                        return <div key={x} style={{ padding: '16px 26px', borderRadius: 12, background: on ? color.fg : 'transparent', color: on ? color.spark : color.fg, fontSize: 30, ...bold, whiteSpace: 'nowrap' }}>{x}</div>;
                      })}
                    </div>
                  )}
                  {k === 4 && <Btn k={4} label="下載全部（CSV，可用 Excel 開）" done="已下載社團名冊" w={560} />}
                </div>
              </div>
            </div>
          );
        })}
      </World>
    </Bg>
  );
};

// ───────────────────────── 片尾 ─────────────────────────

const EndScene: React.FC = () => {
  const t = useT();
  const a = pop(t, 0.05), b = prog(t, 0.35, 0.8, easeOut), c = prog(t, 0.7, 1.1, easeOut);
  return (
    <AbsoluteFill style={{ ...dotPaper, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 110, transform: `scale(${1 + 0.025 * t})` }}>
      <div style={{ padding: 22, background: color.surface, border: `3px solid ${color.borderInk}`, borderRadius: 28, boxShadow: `8px 8px 0 ${color.borderInk}`, transform: `rotate(${-2 + 0.6 * Math.sin(t * 2)}deg) scale(${0.6 + 0.4 * c})`, opacity: c }}>
        <Img src={staticFile('brand/qr-v6.png')} style={{ display: 'block', width: 330, height: 330, imageRendering: 'pixelated' }} />
      </div>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 34, transform: `scale(${a})`, transformOrigin: '0 50%' }}>
          <Img src={staticFile('brand/clubar-logo-1024.webp')} style={{ width: 140, height: 140, borderRadius: 32, border: `3px solid ${color.borderInk}`, boxShadow: `5px 5px 0 ${color.borderInk}`, transform: `rotate(${-3 + 2 * Math.sin(t * 2.2)}deg)` }} />
          <div style={{ ...display, fontSize: 124, color: color.fg }}>社團聚</div>
        </div>
        <div style={{ ...display, fontSize: 66, color: color.fg, marginTop: 34, opacity: b, transform: `translateY(${(1 - b) * 24}px)` }}>找社團，不如玩社團</div>
        <div style={{ fontFamily, fontWeight: 700, fontSize: 44, color: color.fgMuted, marginTop: 26, opacity: c }}>clubar-kappa.vercel.app</div>
      </div>
    </AbsoluteFill>
  );
};

// ───────────────────────── 組起來 ─────────────────────────

export const V8: React.FC = () => (
  <AbsoluteFill style={{ background: color.canvas }}>
    <Scene from={SC.data} to={SC.title1} first><DataScene /></Scene>
    <Scene from={SC.title1} to={SC.student}><TitleSwap a="找社團" b="不如玩社團" dur={SC.student - SC.title1} /></Scene>
    <Scene from={SC.student} to={SC.chaosO}><StudentTrial music={false} /></Scene>
    <Scene from={SC.chaosO} to={SC.title2}><OfficerChaos dur={SC.title2 - SC.chaosO} /></Scene>
    <Scene from={SC.title2} to={SC.poster}><TitleSwap a="換屆" b="社團自己記得" dur={SC.poster - SC.title2} /></Scene>
    <Scene from={SC.poster} to={SC.handover}><PosterScene /></Scene>
    <Scene from={SC.handover} to={SC.radarMap}><HandoverScene /></Scene>
    <Scene from={SC.radarMap} to={SC.radarCard}><RadarMap /></Scene>
    <Scene from={SC.radarCard} to={SC.montage}><RadarCard /></Scene>
    <Scene from={SC.montage} to={SC.end}><Montage /></Scene>
    <Scene from={SC.end} to={V8_TOTAL} last><EndScene /></Scene>
    <Audio src={staticFile('music/sub_clair-disco-626295.mp3')} volume={(f) => interpolate(f, [0, 6, V8_TOTAL * FPS - 60, V8_TOTAL * FPS], [0, 0.6, 0.6, 0], { extrapolateRight: 'clamp' })} />
  </AbsoluteFill>
);
