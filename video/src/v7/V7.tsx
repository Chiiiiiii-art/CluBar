import React from 'react';
import { AbsoluteFill, Audio, Easing, Img, Sequence, staticFile } from 'remotion';
import { color, dotPaper } from '../tokens';
import { display, fontFamily } from '../font';
import { prog, springEase, useT } from '../time';
import { Subtitles } from '../components/Subtitle';
import { ScallopStamp } from '../components/ScallopStamp';
import { T, V7_SUBS, V7_TOTAL, STUDENT_QUOTES, PILES, OFFICER_QUOTES, MONTAGE, SHOT } from './copy';
import meta from '../../public/v7/v7.json';

const FPS = 30;
const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
const easeIn = Easing.bezier(0.6, 0, 0.9, 0.35);
const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const v7 = (name: string) => staticFile(`v7/${name}.png`);
const M = meta as unknown as {
  reasonBox: { x: number; y: number; w: number; h: number };
  missingBox: { x: number; y: number; w: number; h: number };
};

/** 一個場景：全片秒數 from→to，內部 useT() 從 0 起算 */
const Scene: React.FC<{ from: number; to: number; children: React.ReactNode }> = ({ from, to, children }) => (
  <Sequence from={Math.round(from * FPS)} durationInFrames={Math.max(1, Math.round((to - from) * FPS))}>
    {children}
  </Sequence>
);

/** 截圖（png 為 2 倍像素）：k＝png 像素到畫面像素的倍率 */
const Pic: React.FC<{ name: string; w: number; h: number; k: number; cw?: number; style?: React.CSSProperties }> = ({ name, w, h, k, cw, style }) =>
  cw ? (
    <div style={{ width: cw * k, height: h * k, overflow: 'hidden', ...style }}>
      <Img src={v7(name)} style={{ display: 'block', width: w * k, height: h * k }} />
    </div>
  ) : (
    <Img src={v7(name)} style={{ display: 'block', width: w * k, height: h * k, ...style }} />
  );
/** 場景交疊秒數：前一場淡出時下一場已經進場，不留空白格 */
const OV = 0.35;

/** 點擊提示圈（深墨細圈，往外擴散淡出） */
const Tap: React.FC<{ x: number; y: number; at: number }> = ({ x, y, at }) => {
  const t = useT();
  if (t < at || t > at + 0.6) return null;
  const k = prog(t, at, at + 0.6, easeOut);
  const r = 26 + 40 * k;
  return <div style={{ position: 'absolute', left: x - r, top: y - r, width: 2 * r, height: 2 * r, borderRadius: 999, border: `4px solid ${color.fg}`, opacity: 1 - k, boxSizing: 'border-box' }} />;
};

/** 亮黃螢光筆：寬度 0→100%（multiply，不蓋字） */
const Marker: React.FC<{ x: number; y: number; w: number; h: number; at: number }> = ({ x, y, w, h, at }) => {
  const t = useT();
  const k = prog(t, at, at + 0.4, easeOut);
  return <div style={{ position: 'absolute', left: x, top: y, width: w * k, height: h, background: color.spark, mixBlendMode: 'multiply', borderRadius: 6 }} />;
};

// ───────────────────────── 亂：便條紙 ─────────────────────────

type Note = { text: string; x: number; y: number; rot: number; fs: number };
const NoteCard: React.FC<{ n: Note; style?: React.CSSProperties }> = ({ n, style }) => (
  <div
    style={{
      position: 'absolute', left: n.x, top: n.y, transform: `translate(-50%, -50%) rotate(${n.rot}deg)`,
      fontFamily, fontWeight: 700, fontSize: n.fs, lineHeight: 1.2, color: color.fg, whiteSpace: 'nowrap',
      background: color.surface, border: `3px solid ${color.borderInk}`, borderRadius: 16, boxShadow: `6px 6px 0 ${color.borderInk}`,
      padding: `${n.fs * 0.28}px ${n.fs * 0.45}px`, ...style,
    }}
  >
    {n.text}
  </div>
);

const S_POS: Omit<Note, 'text'>[] = [
  { x: 560, y: 330, rot: -6, fs: 80 },
  { x: 1250, y: 200, rot: 4, fs: 64 },
  { x: 760, y: 600, rot: 3, fs: 88 },
  { x: 1440, y: 470, rot: -5, fs: 90 },
  { x: 930, y: 900, rot: -2, fs: 58 },
  { x: 500, y: 790, rot: 6, fs: 70 },
  { x: 1520, y: 800, rot: 7, fs: 96 },
  { x: 1020, y: 390, rot: -8, fs: 52 },
  { x: 640, y: 140, rot: 2, fs: 50 },
  { x: 1340, y: 650, rot: -3, fs: 56 },
];
const PILE_X = [420, 960, 1500];
const STAGGER = 0.4;
const PRE = 3; // 第 0 格就已經有幾張（縮圖不空）

/** 0–12 秒：學生的亂 → 收攏成三堆 → 74% */
const StudentChaos: React.FC = () => {
  const t = useT();
  const sortT = T.sort, statT = T.stat;
  const pileCount = [0, 0, 0];
  const labelK = prog(t, sortT + 0.7, sortT + 1.1, springEase);
  const statK = prog(t, statT + 0.2, statT + 0.6, easeOut);
  const statK2 = prog(t, statT + 0.5, statT + 0.9, easeOut);
  const subK = prog(t, statT + 1.0, statT + 1.3, easeOut);
  const out = 1 - prog(t, T.find - 0.35, T.find, easeIn);
  return (
    <AbsoluteFill style={{ opacity: out }}>
      {STUDENT_QUOTES.map((q, i) => {
        const p = S_POS[i];
        const at = i < PRE ? -0.4 + 0.12 * i - 0.36 : (i - PRE + 1) * STAGGER;
        const pop = prog(t, at, at + 0.35, springEase);
        if (t < at) return null;
        let x = p.x, y = p.y, rot = p.rot, s = 0.6 + 0.4 * pop, o = Math.min(1, pop * 2);
        if (q.pile === null) {
          const f = prog(t, sortT, sortT + 0.45, easeIn);
          y += 700 * f; rot += 12 * f; o *= 1 - f;
        } else {
          const j = pileCount[q.pile]++;
          const f = prog(t, sortT + 0.1 + 0.06 * i, sortT + 0.75 + 0.06 * i, easeInOut);
          x = lerp(p.x, PILE_X[q.pile] + (j % 2 ? 18 : -14), f);
          y = lerp(p.y, 470 - 34 * j, f);
          rot = lerp(p.rot, (j % 2 ? 3 : -3) * (j + 1) * 0.6, f);
          s *= lerp(1, 0.4, f);
          const g = prog(t, statT, statT + 0.4, easeIn);
          s *= 1 - 0.4 * g; o *= 1 - g; y -= 60 * g;
        }
        return <NoteCard key={i} n={{ ...p, text: q.text, x, y, rot }} style={{ transform: `translate(-50%, -50%) rotate(${rot}deg) scale(${s})`, opacity: o }} />;
      })}
      {/* 三堆的標籤：時間、程度、氣氛 */}
      {PILES.map((w, i) => (
        <div key={w} style={{ position: 'absolute', left: PILE_X[i], top: 690, transform: `translate(-50%, -50%) scale(${0.7 + 0.3 * labelK})`, opacity: labelK, ...display, fontSize: 120, color: color.fg }}>
          {w}
        </div>
      ))}
      {/* 數據卡 */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 170, textAlign: 'center', ...display, fontSize: 76, color: color.fgMuted, opacity: statK, transform: `translateY(${(1 - statK) * 30}px)` }}>
        加入社團的人，
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 270, textAlign: 'center', ...display, fontSize: 132, color: color.fg, opacity: statK2, transform: `translateY(${(1 - statK2) * 30}px)` }}>
        <span style={{ background: color.spark, borderRadius: 18, padding: '0 18px', boxShadow: `inset 0 0 0 4px ${color.borderInk}` }}>74%</span> 說跟想的不一樣
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 470, textAlign: 'center', fontFamily, fontWeight: 700, fontSize: 64, color: color.fgMuted, opacity: subK }}>
        最常差在：
      </div>
    </AbsoluteFill>
  );
};

/** 字卡交換：先 a 再 b（b 可帶 logo） */
const TitleSwap: React.FC<{ a: string; b: string; swapAt: number; dur: number; logo?: boolean }> = ({ a, b, swapAt, dur, logo }) => {
  const t = useT();
  const aIn = prog(t, 0.05, 0.45, springEase);
  const aOut = prog(t, swapAt - 0.25, swapAt, easeIn);
  const bIn = prog(t, swapAt, swapAt + 0.45, springEase);
  const lIn = prog(t, swapAt + 0.15, swapAt + 0.6, springEase);
  const out = 1 - prog(t, dur - 0.25, dur, easeIn);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: out }}>
      {t < swapAt && (
        <div style={{ ...display, fontSize: 170, color: color.fg, opacity: aIn * (1 - aOut), transform: `translateY(${-40 * aOut}px) scale(${0.92 + 0.08 * aIn})` }}>{a}</div>
      )}
      {t >= swapAt && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 40, marginTop: logo ? -40 : 0 }}>
          {logo && (
            <Img src={staticFile('brand/clubar-logo-1024.webp')} style={{ width: 200, height: 200, borderRadius: 46, border: `3px solid ${color.borderInk}`, boxShadow: `6px 6px 0 ${color.borderInk}`, opacity: lIn, transform: `translateY(${-60 * (1 - lIn)}px) rotate(-2deg)` }} />
          )}
          <div style={{ ...display, fontSize: 170, color: color.fg, opacity: bIn, transform: `scale(${0.92 + 0.08 * bIn})` }}>{b}</div>
        </div>
      )}
    </AbsoluteFill>
  );
};

// ───────────────────────── 學生：AI 一句話找 ─────────────────────────

const SB = { W: 2208, H: 112, left: 840, right: 260, k: 1.5 };
const SearchBar: React.FC<{ frame: number }> = ({ frame }) => {
  const name = `search-${String(frame).padStart(2, '0')}`;
  const h = SB.H * SB.k;
  return (
    <div style={{ display: 'flex', height: h }}>
      <div style={{ width: SB.left * SB.k, height: h, overflow: 'hidden' }}>
        <Img src={v7(name)} style={{ display: 'block', width: SB.W * SB.k, height: h }} />
      </div>
      <div style={{ width: SB.right * SB.k, height: h, overflow: 'hidden', position: 'relative' }}>
        <Img src={v7(name)} style={{ position: 'absolute', right: 0, width: SB.W * SB.k, height: h }} />
      </div>
    </div>
  );
};

const RES = { W: 726, H: 1298 };
const Search: React.FC = () => {
  const t = useT();
  const typeAt = 0.5, per = 0.094, n = 16;
  const frame = Math.max(0, Math.min(n, Math.floor((t - typeAt) / per) + 1));
  const barW = (SB.left + SB.right) * SB.k, barH = SB.H * SB.k;
  const up = prog(t, 2.6, 3.1, easeInOut);
  const barX = 960 - barW / 2, barY = lerp(470 - barH / 2, 120, up);
  const barO = 1 - prog(t, 4.0, 4.4, easeIn);
  const cardIn = prog(t, 2.8, 3.3, springEase);
  const push = prog(t, 4.0, 4.9, easeInOut);
  // 卡片：概覽（k0，置中）→ 推近推薦理由（k1，理由置中）
  const k0 = 0.5, k1 = 1.3;
  const rb = M.reasonBox; // CSS px（卡片內），png 為 2 倍
  const k = lerp(k0, k1, push);
  const cx0 = 960 - (RES.W * k0) / 2, cy0 = 205;
  const cx1 = 960 - (rb.x + rb.w / 2) * 2 * k1, cy1 = 470 - (rb.y + rb.h / 2) * 2 * k1;
  const left = lerp(cx0, cx1, push), top = lerp(cy0, cy1, push) + (1 - cardIn) * 80;
  const out = 1 - prog(t, T.event - T.search - 0.3, T.event - T.search, easeIn);
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <div style={{ position: 'absolute', left, top, opacity: cardIn, transformOrigin: '0 0' }}>
        <div style={{ position: 'relative', width: RES.W * k, height: RES.H * k, borderRadius: 24 * k, overflow: 'hidden' }}>
          <Img src={v7('result')} style={{ display: 'block', width: RES.W * k, height: RES.H * k }} />
          <Marker x={rb.x * 2 * k - 6} y={rb.y * 2 * k} w={(rb.w * 2 + 12) * k} h={rb.h * 2 * k} at={5.0} />
        </div>
      </div>
      <div style={{ position: 'absolute', left: barX, top: barY, opacity: barO }}>
        <SearchBar frame={frame} />
        <Tap x={barW - 70 * SB.k} y={barH / 2} at={2.3} />
      </div>
    </AbsoluteFill>
  );
};

// ───────────────────────── 學生：時間、程度、氣氛 ─────────────────────────

/** 介面截圖的統一外框（產品的 tactile 卡：白底、深墨框、硬陰影） */
const Frame: React.FC<{ children: React.ReactNode; pad?: number }> = ({ children, pad = 18 }) => (
  <div style={{ padding: pad, background: color.surface, border: `3px solid ${color.borderInk}`, borderRadius: 22, boxShadow: `6px 6px 0 ${color.borderInk}`, display: 'inline-block' }}>{children}</div>
);
const LABEL_W = 400;
const Row: React.FC<{ label: string; y: number; at: number; children: React.ReactNode }> = ({ label, y, at, children }) => {
  const t = useT();
  const k = prog(t, at, at + 0.5, springEase);
  return (
    <div style={{ position: 'absolute', left: 0, top: y, transform: 'translateY(-50%)', display: 'flex', alignItems: 'center', opacity: Math.min(1, k * 1.5) }}>
      <div style={{ width: LABEL_W, textAlign: 'right', paddingRight: 48, boxSizing: 'border-box', ...display, fontSize: 80, color: color.fg }}>{label}</div>
      <div style={{ transform: `translateX(${(1 - k) * 60}px)` }}>{children}</div>
    </div>
  );
};

const EventRows: React.FC = () => {
  const t = useT();
  const tapAt = 5.4, doneAt = 5.6;
  const rsvpIn = prog(t, 1.6, 2.0, springEase);
  const done = t >= doneAt;
  const pop = prog(t, doneAt, doneAt + 0.35, springEase);
  const out = 1 - prog(t, T.chaosO - T.event - 0.3, T.chaosO - T.event, easeIn);
  const rk = 1.2;
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <Row label="時間" y={190} at={0.2}>
        <Frame pad={10}><Pic name="ev-time-row" w={908} h={164} k={1.4} /></Frame>
      </Row>
      <Row label="程度" y={435} at={0.55}>
        <Frame><Pic name="ev-level-tags" w={582} h={88} k={1.9} /></Frame>
      </Row>
      <Row label="氣氛" y={705} at={0.9}>
        <Pic name="ev-photo" w={676} h={508} k={0.6} style={{ borderRadius: 20, border: `3px solid ${color.borderInk}`, boxShadow: `6px 6px 0 ${color.borderInk}` }} />
      </Row>
      <div style={{ position: 'absolute', left: 1020, top: 705 - (90 * rk) / 2, opacity: rsvpIn, transform: `scale(${(0.8 + 0.2 * rsvpIn) * (done ? 0.94 + 0.06 * pop : 1)})` }}>
        <Pic name={done ? 'rsvp-after' : 'rsvp-before'} w={444} h={90} k={rk} />
        <Tap x={(444 * rk) / 2} y={(90 * rk) / 2} at={tapAt} />
      </div>
    </AbsoluteFill>
  );
};

// ───────────────────────── 幹部的亂 ─────────────────────────

const O_POS: Omit<Note, 'text'>[] = [
  { x: 520, y: 240, rot: -5, fs: 88 },
  { x: 1340, y: 180, rot: 4, fs: 72 },
  { x: 1440, y: 480, rot: -3, fs: 76 },
  { x: 680, y: 510, rot: 5, fs: 86 },
  { x: 480, y: 820, rot: -6, fs: 70 },
  { x: 1340, y: 820, rot: 3, fs: 64 },
  { x: 980, y: 670, rot: -2, fs: 80 },
  { x: 1040, y: 340, rot: 7, fs: 66 },
];
const OfficerChaos: React.FC = () => {
  const t = useT();
  const fallAt = T.swap - T.chaosO - 0.8;
  return (
    <AbsoluteFill>
      {OFFICER_QUOTES.map((q, i) => {
        const p = O_POS[i];
        const at = i * 0.26;
        if (t < at) return null;
        const pop = prog(t, at, at + 0.35, springEase);
        const f = prog(t, fallAt + 0.03 * i, fallAt + 0.45 + 0.03 * i, easeIn);
        return <NoteCard key={i} n={{ ...p, text: q }} style={{ transform: `translate(-50%, calc(-50% + ${700 * f}px)) rotate(${p.rot + 14 * f}deg) scale(${0.6 + 0.4 * pop})`, opacity: Math.min(1, pop * 2) * (1 - f) }} />;
      })}
    </AbsoluteFill>
  );
};

// ───────────────────────── 幹部：海報解析 ─────────────────────────

const PO = { W: 2128, H: 448 };
const Poster: React.FC = () => {
  const t = useT();
  const pIn = prog(t, 0, 0.45, springEase);
  const scan = prog(t, 0.8, 2.4, Easing.linear);
  const scanO = t > 0.75 && t < 2.5 ? 1 : 0;
  const aside = prog(t, 2.5, 3.0, easeInOut);
  const pushK = prog(t, 4.3, 5.2, easeInOut);
  const ph = 760, pw = (1414 / 2000) * ph;
  const pK = lerp(1, 0.72, aside);
  const pX = lerp(960, 380, aside), pY = 470;
  const posterO = Math.min(1, pIn * 2) * (1 - prog(t, 4.3, 4.7, easeIn));
  const rIn = prog(t, 2.8, 3.3, springEase);
  const mb = { ...M.missingBox, w: 340 };
  const k0 = 0.55, k1 = 1.45;
  const k = lerp(k0, k1, pushK);
  const left0 = 640, top0 = 470 - (PO.H * k0) / 2;
  const left1 = 140, top1 = 470 - (mb.y + mb.h / 2) * 2 * k1;
  const left = lerp(left0, left1, pushK), top = lerp(top0, top1, pushK);
  const out = 1 - prog(t, T.handover - T.poster, T.handover - T.poster + OV, easeIn);
  const fade = 'linear-gradient(to right, black 86%, transparent 96%)';
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <div style={{ position: 'absolute', left: pX - (pw * pK) / 2, top: pY - (ph * pK) / 2 + (1 - pIn) * 40, width: pw * pK, height: ph * pK, opacity: posterO, borderRadius: 12, overflow: 'hidden', border: `3px solid ${color.borderInk}`, boxShadow: `8px 8px 0 ${color.borderInk}` }}>
        <Img src={staticFile('stills/art-calendar-poster.jpg')} style={{ width: '100%', height: '100%', display: 'block' }} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: `${scan * 100}%`, height: 10, marginTop: -5, background: color.spark, boxShadow: `0 0 0 2px ${color.borderInk}`, opacity: scanO }} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: `${scan * 100}%`, background: color.spark, opacity: 0.18 * scanO, mixBlendMode: 'multiply' }} />
      </div>
      <AbsoluteFill style={{ WebkitMaskImage: fade, maskImage: fade }}>
      <div style={{ position: 'absolute', left, top: top + (1 - rIn) * 50, opacity: rIn }}>
        <div style={{ position: 'relative', width: PO.W * k, height: PO.H * k, borderRadius: 20 * k, overflow: 'hidden', border: `${3 / Math.max(1, k)}px solid ${color.borderInk}` }}>
          <Img src={v7('po-result')} style={{ display: 'block', width: PO.W * k, height: PO.H * k }} />
          <Marker x={(mb.x * 2 - 8) * k} y={(mb.y * 2 - 4) * k} w={(mb.w * 2 + 16) * k} h={(mb.h * 2 + 8) * k} at={5.3} />
        </div>
      </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ───────────────────────── 幹部：交接 ─────────────────────────

const Handover: React.FC = () => {
  const t = useT();
  const ik = 0.78; // png→畫面
  const iw = 2232 * ik, ih = 360 * ik;
  const iIn = prog(t, 0, 0.45, springEase);
  const iOut = prog(t, 2.9, 3.3, easeIn);
  const ix = 960 - iw / 2, iy = 400 - ih / 2;
  // 「接受交接」按鈕：CSS (904,88) 92×44 → png ×2
  const bx = (904 + 46) * 2 * ik, by = (88 + 22) * 2 * ik;
  const stampK = prog(t, 1.8, 2.05, easeOut);
  const out = 1 - prog(t, T.radarQ - T.handover, T.radarQ - T.handover + OV, easeIn);
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <div style={{ position: 'absolute', left: ix, top: iy - 80 * iOut + (1 - iIn) * 40, opacity: Math.min(1, iIn * 2) * (1 - iOut) }}>
        <Pic name="ho-invite" w={2232} h={360} k={ik} />
        <Tap x={bx} y={by} at={1.5} />
        {t >= 1.8 && (
          <div style={{ position: 'absolute', left: bx - 150, top: by - 150, width: 300, height: 300, transform: `scale(${lerp(1.7, 1, stampK)}) rotate(-10deg)`, opacity: Math.min(1, stampK * 3) }}>
            <ScallopStamp size={280} state="bright" borderPx={4} shadowPx={6} style={{ position: 'absolute', left: 0, top: 0 }} />
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', ...display, fontSize: 64, color: color.fg }}>已交接</div>
          </div>
        )}
      </div>
      <Row label="權限" y={165} at={3.3}>
        <Frame><Pic name="ho-role" w={881} h={72} k={2.0} cw={560} /></Frame>
      </Row>
      <Row label="歷屆活動" y={410} at={3.75}>
        <Frame pad={10}><Pic name="ho-past-row" w={1040} h={150} k={1.35} style={{ borderRadius: 14 }} /></Frame>
      </Row>
      <Row label="流程提醒" y={690} at={4.2}>
        <Frame pad={10}><Pic name="pr-tip-row" w={1450} h={216} k={1.3} cw={1000} /></Frame>
      </Row>
    </AbsoluteFill>
  );
};

// ───────────────────────── 社團：跨校合辦雷達 ─────────────────────────

const CX = 960, CY = 470, R = [140, 260, 380];
const polar = (r: number, deg: number) => ({ x: CX + r * Math.cos((deg * Math.PI) / 180), y: CY + r * Math.sin((deg * Math.PI) / 180) });
const NEAR = [200, 250, 300, 30, 110].map((d) => polar(R[0], d));
const FAR = [160, 210, 255, 300, 20, 80].map((d) => polar(R[2], d));
const MID = [120, 180, 240].map((d) => polar(R[1], d));
const HIT = polar(R[1], -40);

const Dot: React.FC<{ x: number; y: number; size: number; state: 'faint' | 'bright' | 'demo'; o?: number; s?: number; char?: string }> = ({ x, y, size, state, o = 1, s = 1, char }) => (
  <div style={{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, opacity: o, transform: `scale(${s})` }}>
    <ScallopStamp size={size} state={state} shadowPx={state === 'faint' ? 0 : 3} style={{ position: 'absolute', left: -size * 0.03, top: -size * 0.03 }} />
    {char && <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', ...display, fontSize: size * 0.42, color: color.fg }}>{char}</div>}
  </div>
);

const Radar: React.FC = () => {
  const t = useT();
  const mapAt = T.radarMap - T.radarQ, cardAt = T.radarCard - T.radarQ;
  const qIn = prog(t, 0.05, 0.45, springEase), qOut = prog(t, mapAt - 0.3, mapAt, easeIn);
  const spread = prog(t, mapAt, mapAt + 0.6, easeInOut);
  const nearGrey = prog(t, mapAt + 0.4, mapAt + 0.7, easeOut);
  const farIn = prog(t, mapAt + 1.0, mapAt + 1.4, easeOut);
  const midIn = prog(t, mapAt + 0.6, mapAt + 1.0, easeOut);
  const hit = prog(t, mapAt + 1.8, mapAt + 2.2, springEase);
  const labHit = prog(t, mapAt + 2.1, mapAt + 2.5, easeOut);
  const toCard = prog(t, cardAt, cardAt + 0.55, easeOut);
  const mapO = 1 - prog(t, cardAt, cardAt + 0.35, easeIn);
  // 雷達卡
  const ck = 1.15, cw = 1088 * ck, ch = 704 * ck;
  // 創遊社按下去 → 卡片往上送出（ease-in），對方的收件匣從下方進來
  const tapA = cardAt + 1.6, sendK = prog(t, cardAt + 1.9, cardAt + 2.25, easeIn);
  const cs = lerp(0.06, 1, toCard) * (1 - 0.3 * sendK);
  const ccx = lerp(HIT.x, 960, toCard), ccy = lerp(lerp(HIT.y, 460, toCard), -300, sendK);
  // 對方收到（截左 1800 像素，訊息全在內）
  const ik = 1.0, icw = 1800, iw = icw * ik;
  const inIn = prog(t, cardAt + 2.1, cardAt + 2.6, springEase);
  const tapB = cardAt + 4.2, swap = cardAt + 4.6;
  const after = t >= swap;
  const ih = (after ? 466 : 434) * ik;
  const badge = prog(t, swap + 0.1, swap + 0.5, easeOut);
  const ringPts = [...Array(6)].map((_, i) => i * 60 + 15);
  return (
    <AbsoluteFill>
      {/* 問句＋小圈圈 */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 150, textAlign: 'center', ...display, fontSize: 110, color: color.fg, opacity: qIn * (1 - qOut) }}>社團只跟熟的合作？</div>
      <div style={{ opacity: mapO }}>
        {[0, 1, 2].map((i) => (
          <div key={i} style={{ position: 'absolute', left: CX - R[i], top: CY - R[i], width: 2 * R[i], height: 2 * R[i], borderRadius: 999, border: `3px dashed ${color.line}`, opacity: spread }} />
        ))}
        {/* 太像：從小圈圈散到第一圈 */}
        {NEAR.map((p, i) => {
          const a = (ringPts[i] * Math.PI) / 180;
          const q = { x: CX + 92 * Math.cos(a), y: CY + 150 + 92 * Math.sin(a) };
          return <Dot key={i} x={lerp(q.x, p.x, spread)} y={lerp(q.y, p.y, spread)} size={68} state={nearGrey > 0.5 ? 'faint' : 'demo'} o={Math.min(1, qIn * 2)} />;
        })}
        {MID.map((p, i) => <Dot key={i} {...p} size={64} state="faint" o={midIn} />)}
        {FAR.map((p, i) => <Dot key={i} {...p} size={60} state="faint" o={farIn} />)}
        <Dot x={HIT.x} y={HIT.y} size={92} state={hit > 0.01 ? 'bright' : 'faint'} o={midIn} s={1 + 0.25 * hit} char={hit > 0.01 ? '創' : undefined} />
        <Dot x={lerp(CX, CX, spread)} y={lerp(CY + 150, CY, spread)} size={124} state="demo" char="遊" o={Math.min(1, qIn * 2)} />
        <div style={{ position: 'absolute', left: CX - R[0] - 250, top: CY - 30, ...display, fontSize: 56, color: color.fgMuted, opacity: nearGrey }}>太像</div>
        <div style={{ position: 'absolute', left: CX - R[2] - 190, top: CY + 230, ...display, fontSize: 56, color: color.fgMuted, opacity: farIn }}>太遠</div>
        <div style={{ position: 'absolute', left: HIT.x + 80, top: HIT.y - 70, opacity: labHit, transform: `translateX(${(1 - labHit) * 30}px)` }}>
          <div style={{ fontFamily, fontWeight: 700, fontSize: 40, color: color.fgMuted }}>清華大學｜清大創客智造社</div>
          <div style={{ ...display, fontSize: 54, color: color.fg, marginTop: 6 }}>主題接得上、技能補得上</div>
        </div>
      </div>
      {/* 雷達卡（從亮起的那一點長出來） */}
      {t >= cardAt && sendK < 1 && (
        <div style={{ position: 'absolute', left: ccx - (cw * cs) / 2, top: ccy - (ch * cs) / 2, width: cw * cs, height: ch * cs, opacity: Math.min(1, toCard * 3) }}>
          <div style={{ position: 'relative', width: cw, height: ch, transform: `scale(${cs})`, transformOrigin: '0 0' }}>
            <Pic name="radar-card" w={1088} h={704} k={ck} style={{ borderRadius: 24, border: `3px solid ${color.borderInk}`, boxShadow: `6px 6px 0 ${color.borderInk}` }} />
            <Tap x={88 * 2 * ck} y={316 * 2 * ck} at={tapA} />
          </div>
        </div>
      )}
      {/* 對方收到 → 有興趣 */}
      {t >= cardAt + 2.1 && (
        <div style={{ position: 'absolute', left: 960 - iw / 2, top: 440 - ih / 2 + (1 - inIn) * 300, opacity: Math.min(1, inIn * 2) }}>
          <div style={{ position: 'relative', width: iw, height: ih, borderRadius: 24, border: `3px solid ${color.borderInk}`, boxShadow: `8px 8px 0 ${color.borderInk}`, background: color.surface, overflow: 'hidden' }}>
            <Pic name={after ? 'inbox-after' : 'inbox-before'} w={2104} h={after ? 466 : 434} k={ik} cw={icw} />
            {!after && <Tap x={107 * 2 * ik} y={176 * 2 * ik} at={tapB} />}
            {after && <div style={{ position: 'absolute', left: 316 * 2 * ik - 10, top: 27 * 2 * ik - 10, width: 151 * 2 * ik + 20, height: 26 * 2 * ik + 20, borderRadius: 14, border: `5px solid ${color.fg}`, opacity: badge, transform: `scale(${1.2 - 0.2 * badge})` }} />}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};

// ───────────────────────── 一學期快剪 ─────────────────────────

const MONTHS = [
  { m: '九月', x: 320 },
  { m: '十月', x: 700 },
  { m: '十二月', x: 1120 },
  { m: '六月', x: 1600 },
];
const Montage: React.FC = () => {
  const t = useT();
  const i = Math.min(MONTAGE.length - 1, Math.floor(t / SHOT));
  const s = MONTAGE[i];
  const lt = t - i * SHOT;
  const inK = prog(lt, 0, 0.25, easeOut);
  const mx = (m: string) => MONTHS.find((x) => x.m === m)!.x;
  const prevX = i > 0 ? mx(MONTAGE[i - 1].month) : mx(s.month) - 200;
  const dotX = lerp(prevX, mx(s.month), prog(lt, 0, 0.3, easeInOut));
  const lineIn = prog(t, 0, 0.4, easeOut);
  const out = 1 - prog(t, T.end - T.montage, T.end - T.montage + OV, easeIn);
  return (
    <AbsoluteFill style={{ opacity: out }}>
      {/* 學期時間軸 */}
      <div style={{ position: 'absolute', left: 260, width: 1400 * lineIn, top: 150, height: 4, background: color.fg, borderRadius: 2 }} />
      {MONTHS.map((m) => (
        <div key={m.m} style={{ position: 'absolute', left: m.x, top: 186, transform: 'translateX(-50%)', fontFamily, fontWeight: 700, fontSize: 40, color: m.m === s.month ? color.fg : color.fgMuted, opacity: lineIn }}>{m.m}</div>
      ))}
      <div style={{ position: 'absolute', left: dotX - 18, top: 134, width: 36, height: 36, borderRadius: 999, background: color.spark, border: `4px solid ${color.borderInk}`, boxSizing: 'border-box' }} />
      {/* 這一格 */}
      <div style={{ position: 'absolute', left: 140, top: 270, opacity: inK }}>
        <div style={{ display: 'inline-block', fontFamily, fontWeight: 700, fontSize: 38, color: color.spark, background: color.fg, borderRadius: 999, padding: '6px 26px' }}>{s.who}</div>
        <div style={{ ...display, fontSize: 112, color: color.fg, marginTop: 22, whiteSpace: 'nowrap' }}>{s.word}</div>
      </div>
      <div style={{ position: 'absolute', left: 960, top: 720, transform: `translate(-50%, -50%) translateX(${(1 - inK) * 50}px)`, opacity: inK }}>
        <Pic name={s.img} w={s.w} h={s.h} k={Math.min(1700 / (s.cw ?? s.w), 400 / s.h, 2.2)} cw={s.cw} style={{ borderRadius: 18, border: `3px solid ${color.borderInk}`, boxShadow: `6px 6px 0 ${color.borderInk}` }} />
      </div>
    </AbsoluteFill>
  );
};

// ───────────────────────── 片尾 ─────────────────────────

const End: React.FC = () => {
  const t = useT();
  const a = prog(t, 0.05, 0.45, springEase);
  const b = prog(t, 0.3, 0.7, springEase);
  const c = prog(t, 0.6, 1.0, easeOut);
  return (
    <AbsoluteFill style={{ fontFamily, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 120 }}>
      <div style={{ padding: 24, background: color.surface, border: `3px solid ${color.borderInk}`, borderRadius: 28, boxShadow: `8px 8px 0 ${color.borderInk}`, opacity: Math.min(1, a * 2), transform: `rotate(-1.5deg) scale(${0.8 + 0.2 * a})` }}>
        <Img src={staticFile('brand/qr-v6.png')} style={{ display: 'block', width: 340, height: 340, imageRendering: 'pixelated' }} />
      </div>
      <div style={{ color: color.fg }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 36, opacity: Math.min(1, b * 2), transform: `scale(${0.85 + 0.15 * b})`, transformOrigin: '0 50%' }}>
          <Img src={staticFile('brand/clubar-logo-1024.webp')} style={{ width: 140, height: 140, borderRadius: 32, border: `3px solid ${color.borderInk}`, boxShadow: `5px 5px 0 ${color.borderInk}`, transform: 'rotate(-2deg)' }} />
          <div style={{ ...display, fontSize: 120 }}>社團聚</div>
        </div>
        <div style={{ ...display, marginTop: 36, fontSize: 76, opacity: c, transform: `translateY(${(1 - c) * 20}px)` }}>找社團，不如玩社團</div>
        <div style={{ ...display, marginTop: 28, fontSize: 52, color: color.fgMuted, whiteSpace: 'nowrap', opacity: Math.min(1, a * 2) }}>clubar-kappa.vercel.app</div>
      </div>
    </AbsoluteFill>
  );
};

export const V7: React.FC = () => (
  <AbsoluteFill style={{ ...dotPaper }}>
    <Scene from={0} to={T.find}><StudentChaos /></Scene>
    <Scene from={T.find} to={T.search}><TitleSwap a="找社團？" b="不如玩社團" swapAt={T.play - T.find} dur={T.search - T.find} logo /></Scene>
    <Scene from={T.search} to={T.event}><Search /></Scene>
    <Scene from={T.event} to={T.chaosO}><EventRows /></Scene>
    <Scene from={T.chaosO} to={T.swap}><OfficerChaos /></Scene>
    <Scene from={T.swap} to={T.poster}><TitleSwap a="換屆？" b="社團自己記得" swapAt={T.remember - T.swap} dur={T.poster - T.swap} /></Scene>
    <Scene from={T.poster} to={T.handover + OV}><Poster /></Scene>
    <Scene from={T.handover} to={T.radarQ + OV}><Handover /></Scene>
    <Scene from={T.radarQ} to={T.montage}><Radar /></Scene>
    <Scene from={T.montage} to={T.end + OV}><Montage /></Scene>
    <Scene from={T.end} to={V7_TOTAL}><End /></Scene>
    <Subtitles subs={V7_SUBS} />
    <V7Audio />
  </AbsoluteFill>
);

/** 配樂＋三種提示音，已母帶。重產：cd video && node scripts/export-v7-cues.mjs && python -m sfx v7 */
const V7Audio: React.FC = () => <Audio src={staticFile('audio/v7-mix.wav')} />;
