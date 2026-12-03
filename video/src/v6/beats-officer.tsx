import React from 'react';
import { Img, Sequence, staticFile } from 'remotion';
import { HandoverBox } from '../components/HandoverBox';
import { OfficerAskBubbles } from '../components/OfficerAskBubbles';
import { CompareCard } from '../components/CompareCard';
import { ScallopStamp } from '../components/ScallopStamp';
import { Cursor } from '../components/Recording';
import type { BeatOpts, Box, Rec, Rect } from './shared';
import { FPS, HO, PR, PO, Crop, beat, ev, MISSING, visStart } from './shared';
import { onBeat } from '../timeline';
import { color } from '../tokens';
import { display, fontFamily } from '../font';
import { inOut, outSoft, prog, springEase, useT } from '../time';

const ITEMS = beat('o-before').labels![0].split('／');
const ASKS = beat('o-before').labels![1].split('／') as [string, string, string];
const sf = (s: number) => Math.round(s * FPS);
/** 拍內秒數 x 當下或之後的下一個拍點（拍內秒數）；n＝再往後數幾拍 */
const bt = (id: string, x: number, n = 0) => onBeat(visStart(id) + x, n) - visStart(id);
const bump = (t: number, a: number, d: number) => Math.sin(Math.PI * prog(t, a, a + d));

/** 錄影是 DPR 2；鏡頭慢推最多到 1.04，所以 CSS 放大 1.92 × 1.04 ≈ 2.0，仍不糊 */
const Z = 1.92;
/** 浮動卡片的中心 x：右側留給打勾面板（x ≥ 1372） */
const CX = 860;

/** 裁切邊緣只在右側：64px 遮罩淡出（只用 alpha） */
const fadeRight: React.CSSProperties = {
  maskImage: `linear-gradient(to right, ${color.fg} calc(100% - 64px), transparent 100%)`,
  WebkitMaskImage: `linear-gradient(to right, ${color.fg} calc(100% - 64px), transparent 100%)`,
};

/** 浮動卡片：白底深墨框＋硬陰影，中心 (cx, cy)。錄影卡不歪（文字要正） */
const OCard: React.FC<{ cx: number; cy: number; w: number; h: number; style?: React.CSSProperties; pad?: number; children: React.ReactNode }> = ({ cx, cy, w, h, style, pad = 0, children }) => (
  <div
    style={{
      position: 'absolute', left: cx - w / 2 - pad, top: cy - h / 2 - pad, padding: pad, boxSizing: 'content-box', width: w, height: h,
      background: color.surface, border: `3px solid ${color.borderInk}`, borderRadius: 28, boxShadow: `8px 8px 0 ${color.borderInk}`, overflow: 'hidden', ...style,
    }}
  >
    {children}
  </div>
);

/** 進場（彈簧上浮）× 出場（快退）係數 */
const enterExit = (t: number, a: number, b?: number, hard = false) => {
  const e = prog(t, a, a + 0.3, springEase);
  const x = b === undefined ? 0 : prog(t, b, b + 0.3, inOut);
  // hard＝硬切進場（接在上一張卡退完的那一格，不留空白、不交疊）
  return { e, x, o: (hard ? (t >= a ? 1 : 0) : Math.min(1, prog(t, a, a + 0.15))) * (1 - x) };
};

/** 錄影座標上的 4px 深墨外框，沿順時針「畫出來」（clip 由左往右展開）；不在網頁上塗色 */
const InkRing: React.FC<{ b: Box; z: number; at: number; pad?: number; dur?: number }> = ({ b, z, at, pad = 6, dur = 0.3 }) => {
  const k = prog(useT(), at, at + dur, outSoft);
  if (k <= 0) return null;
  return (
    <div
      style={{
        position: 'absolute', left: b.x - pad, top: b.y - pad, width: b.width + 2 * pad, height: b.height + 2 * pad, boxSizing: 'border-box',
        border: `${4 / z}px solid ${color.borderInk}`, borderRadius: 10 / z, clipPath: `inset(-20% ${(1 - k) * 100}% -20% -2%)`,
      }}
    />
  );
};

/** 小貼紙標籤：深墨底＋亮黃字，微傾角（F7） */
const Chip: React.FC<{ text: string; k: number; tilt?: number; style?: React.CSSProperties }> = ({ text, k, tilt = -2, style }) =>
  k <= 0 ? null : (
    <div
      style={{
        position: 'absolute', ...display, fontSize: 40, lineHeight: '56px', padding: '0 24px', borderRadius: 16, whiteSpace: 'nowrap',
        background: color.fg, color: color.spark, boxShadow: `4px 4px 0 ${color.borderInk}`, transform: `rotate(${tilt}deg) scale(${0.6 + 0.4 * k})`, opacity: Math.min(1, k * 2), ...style,
      }}
    >
      {text}
    </div>
  );

// ---------------------------------------------------------------------------------------------
// o-before：三個「？」搖晃，每個射出一個小氣泡（只有形狀）飛向畫面外的前社長；圖例跟第一個「？」一起出現（F11）
// ---------------------------------------------------------------------------------------------
const OV_BEFORE = 0.3; // o-before 提前 0.3 秒進場（疊在 o-who 之上），元件內時間要加上這段
const askFires = () => {
  const f = (n: number) => bt('o-before', 2.4, n) + OV_BEFORE;
  return [[f(0), f(3)], [f(1), f(4)], [f(2)]];
};
/** 角落出處：大貼紙（≥44px、傾斜、硬陰影），取代 Beat 預設的小字（A10） */
const BigNote: React.FC = () => {
  const t = useT();
  const dur = beat('o-before').dur + OV_BEFORE;
  const o = prog(t, 0.2, 0.5) * (1 - prog(t, dur - 0.5, dur - 0.2));
  return (
    <div style={{ position: 'absolute', left: 96, bottom: 210, padding: '10px 26px', ...display, fontSize: 44, color: color.fg, background: color.surface, border: `3px solid ${color.borderInk}`, borderRadius: 16, boxShadow: `5px 5px 0 ${color.borderInk}`, transform: 'rotate(-2deg)', opacity: o }}>
      {beat('o-before').note}
    </div>
  );
};
export const OBefore: React.FC = () => {
  const fires = askFires();
  return (
    <>
      <HandoverBox items={ITEMS} asks={ASKS} done={0} wobble fires={fires} />
      <OfficerAskBubbles fires={fires} />
      <BigNote />
    </>
  );
};

// ---------------------------------------------------------------------------------------------
// o-box1：交接箱飛到右上角 → 邀請卡當主角（標題大字＋真實邀請列）→ 點「接受交接」→ 扇貝章「已交接」→ 換成「你的權限：社長」卡 → 打勾
// ---------------------------------------------------------------------------------------------
// 邀請列含前社長姓名，只裁 x ≥ 493 的右半（姓名到 x≈488 為止）
const INVITE: Rect = { x: 493, y: 176, w: 673, h: 84 };
const ROLE: Rect = { x: 76, y: 82, w: 470, h: 84 };
const B1 = { card: 0.85, tSwap: 3.2 };
const b1 = () => {
  const tClick = bt('o-box1', 2.0);
  return { tClick, tStamp: tClick + 0.3, tRole: bt('o-box1', 3.6), tCheck: bt('o-box1', 4.2) };
};

const OfficerInviteHero: React.FC<{ tClick: number; tStamp: number }> = ({ tClick, tStamp }) => {
  const t = useT();
  const { e, x, o } = enterExit(t, B1.card, B1.tSwap);
  const press = 1 - 0.03 * bump(t, tClick, 0.18);
  const rec = Math.min(2.4, t + (2.4 - tClick)); // 錄影 2.4 秒點擊；停在點下那一刻，按鈕不變灰粉（之後由「已交接」章蓋住）
  const cw = INVITE.w * Z, ch = INVITE.h * Z;
  const s = prog(t, tStamp, tStamp + 0.26, springEase); // 彈簧蓋章 260ms
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: o, transform: `translateY(${(1 - e) * 50 - x * 40}px) scale(${(0.92 + 0.08 * e) * press})`, transformOrigin: '960px 470px' }}>
      <OCard cx={960} cy={470} w={cw} h={ch + 104} pad={40}>
        <div style={{ ...display, fontSize: 60, color: color.fg, height: 80 }}>待確認的社長交接邀請</div>
        <div style={{ marginTop: 24, borderRadius: 20, overflow: 'hidden', width: cw, height: ch }}>
          <div style={{ width: '100%', height: '100%', filter: `saturate(${0.55 * (1 - prog(t, tStamp, tStamp + 0.2))})` }}><Crop R={HO} recT={rec} rect={INVITE} zoom={Z}>{(z) => <Cursor m={HO.m} recT={rec} zoom={z} />}</Crop></div>
        </div>
      </OCard>
      {s > 0 && (
        <div style={{ position: 'absolute', left: 960 + cw / 2 - 402, top: 470 + 52 - 150, width: 300, height: 300, opacity: Math.min(1, s * 3), transform: `rotate(${-8 + 6 * s}deg) scale(${1.6 - 0.6 * s})` }}>
          <ScallopStamp size={280} state="demo" shadowPx={6} borderPx={3} />
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', ...display, fontSize: 68, color: color.fg }}>已交接</div>
        </div>
      )}
    </div>
  );
};

const OfficerRoleCard: React.FC<{ tRole: number; out: number }> = ({ tRole, out }) => {
  const t = useT();
  const { e, o } = enterExit(t, B1.tSwap + 0.3, out, true); // 邀請卡退完才進場，不交疊
  const role = ev(HO, 'roleBadge');
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: o, transform: `translateY(${(1 - e) * 50}px)` }}>
      <OCard cx={CX} cy={470} w={ROLE.w * Z} h={ROLE.h * Z}>
        <Crop R={HO} recT={6.5} rect={ROLE} zoom={Z}>{(z) => <InkRing b={{ x: 207, y: role.y, width: 114, height: role.height }} z={z} at={tRole} />}</Crop>
      </OCard>
    </div>
  );
};

export const OBox1: React.FC = () => {
  const t = useT();
  const { tClick, tStamp, tRole, tCheck } = b1();
  const fly = prog(t, 0, 0.85, inOut);
  return (
    <>
      <Sequence from={0} durationInFrames={sf(B1.tSwap + 0.4)} layout="none">
        <OfficerInviteHero tClick={tClick} tStamp={tStamp} />
      </Sequence>
      <OfficerRoleCard tRole={tRole} out={99} />
      <HandoverBox items={ITEMS} asks={ASKS} done={t >= tCheck ? 1 : 0} popAt={tCheck} fly={fly} entered bare pop show={[[0, 0.95], [tCheck - 0.35, tCheck + 1.05]]} />
    </>
  );
};

// ---------------------------------------------------------------------------------------------
// o-box2：首頁提示條（浮動卡）→ 點下去 → 「繳交成果與結案」流程卡浮上來 → 「辦過的人提醒你」被深墨框圈起來 → 打勾
// ---------------------------------------------------------------------------------------------
const HINT: Rect = { x: 88, y: 80, w: 640, h: 64 };
const PROC: Rect = { x: 104, y: 140, w: 496, h: 256 };
const TIP: Box = { x: 112, y: 290, width: 428, height: 100 };
const b2 = () => ({ tClick: 1.95, tProc: 2.4, tTip: bt('o-box2', 3.3), tCheck: bt('o-box2', 4.2) });

const OfficerHintCard: React.FC<{ tClick: number }> = ({ tClick }) => {
  const t = useT();
  const { e, x } = enterExit(t, 0.25, tClick + 0.15);
  const o = Math.min(1, prog(t, 0.25, 0.4)) * (1 - prog(t, tClick + 0.3, tClick + 0.45));
  const press = 1 - 0.03 * bump(t, tClick, 0.18);
  const rec = Math.min(2.1, t + (2.1 - tClick)); // 點下後頁面就換了，卡片停在點擊瞬間
  // 共用元素：提示條往上縮成流程卡的標題列位置（y≈260），完全消失後流程卡才進場，不交疊
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: o, transform: `translateY(${(1 - e) * 50 + x * (260 - 470)}px) scale(${(0.92 + 0.08 * e) * press}, ${(0.92 + 0.08 * e) * press * (1 - 0.75 * x)})`, transformOrigin: `${CX}px 470px` }}>
      <OCard cx={CX} cy={470} w={HINT.w * Z} h={HINT.h * Z}>
        <Crop R={PR} recT={rec} rect={HINT} zoom={Z}>{(z) => <Cursor m={PR.m} recT={rec} zoom={z} />}</Crop>
      </OCard>
    </div>
  );
};

const OfficerProcCard: React.FC<{ at: number; tTip: number; dimAt: number }> = ({ at, tTip, dimAt }) => {
  const t = useT();
  const { e, o } = enterExit(t, at, undefined, true);
  const dim0 = 0.25 * prog(t, dimAt, dimAt + 0.3) * (1 - prog(t, dimAt + 1.1, dimAt + 1.4)); // 打勾時退一點，焦點給打勾
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: o * (1 - dim0), clipPath: `inset(0 0 ${1080 - (450 - (PROC.h * Z) / 2) - (0.25 + 0.75 * e) * (PROC.h * Z + 12)}px 0)` }}>{/* 從提示條收進去的標題列往下展開（字不變形） */}
      <OCard cx={CX} cy={450} w={PROC.w * Z} h={PROC.h * Z}>
        <div style={fadeRight}>
          <Crop R={PR} recT={6.0} rect={PROC} zoom={Z}>{(z) => <InkRing b={TIP} z={z} at={tTip} pad={0} dur={0.4} />}</Crop>
        </div>
      </OCard>
      <Chip text="本社幹部留的" k={prog(t, tTip + 0.25, tTip + 0.5, springEase)} tilt={2} style={{ right: 1920 - (CX - (PROC.w * Z) / 2) - 40, top: 450 - (PROC.h * Z) / 2 + (TIP.y - PROC.y) * Z + 40 }} />
    </div>
  );
};

export const OBox2: React.FC = () => {
  const t = useT();
  const { tClick, tProc, tTip, tCheck } = b2();
  return (
    <>
      <Sequence from={0} durationInFrames={sf(tClick + 0.5)} layout="none">
        <OfficerHintCard tClick={tClick} />
      </Sequence>
      <OfficerProcCard at={tProc} tTip={tTip} dimAt={tCheck - 0.35} />
      <HandoverBox items={ITEMS} asks={ASKS} done={t >= tCheck ? 2 : 1} settled={1} popAt={tCheck} fly={1} bare pop show={[[tCheck - 0.35, tCheck + 1.05]]} />
    </>
  );
};

// ---------------------------------------------------------------------------------------------
// o-box3（AI 時刻）：上傳海報 → 「AI 解析」標籤＋掃描線掃過 → 剪掉等待 → 結果一行一行落下 → 「新手資訊建議補填」被圈起來 → 第三個打勾飛到中央
// ---------------------------------------------------------------------------------------------
const UP: Rect = { x: 104, y: 112, w: 496, h: 240 };
const RES: Rect = { x: 104, y: 362, w: 800, h: 210 };
/** 結果區的每一行（錄影 CSS y 範圍），依序揭開；揭開前用同一塊錄影的空白底蓋住 */
const RES_LINES: [number, number][] = [[372, 401], [402, 428], [429, 470], [471, 500], [503, 563]];
/** 結果區空白底（x 1000–1040 在每一行都沒有字；「偵測到」那行的粉紅底延伸到 1150，所以改取 y 372–400 那塊） */
const BLANK: Rect = { x: 1000, y: 374, w: 40, h: 24 };
const b3 = () => {
  const tClick = bt('o-box3', 0.9);
  const tRes = bt('o-box3', 2.3);
  const lines = RES_LINES.map((_, i) => tRes - 0.3 + i * 0.2); // 第一行在卡片出現那一格就已寫完
  return { tClick, tScan: tClick + 0.2, tRes, lines, tRing: bt('o-box3', 3.4), tCheck: bt('o-box3', 3.7, 1) };
};

/** 用錄影的空白底（不寫顏色）蓋住還沒揭開的一行；揭開時由左往右退掉，像字被寫出來 */
const Cover: React.FC<{ R: Rec; y0: number; y1: number; at: number }> = ({ R, y0, y1, at }) => {
  const k = prog(useT(), at, at + 0.3, outSoft);
  if (k >= 1) return null;
  const x0 = 116, x1 = RES.x + RES.w, sx = (x1 - x0) / BLANK.w, sy = (y1 - y0) / BLANK.h;
  const i = Math.min(R.m.frames.length - 1, Math.round(7.6 * R.m.fps));
  return (
    <div style={{ position: 'absolute', left: x0, top: y0, width: x1 - x0, height: y1 - y0, overflow: 'hidden', clipPath: `inset(0 0 0 ${k * 100}%)` }}>
      <Img src={staticFile(`${R.dir}/${R.m.frames[i]}`)} style={{ position: 'absolute', left: -BLANK.x * sx, top: -BLANK.y * sy, width: R.W * sx, height: R.H * sy, maxWidth: 'none' }} />
    </div>
  );
};

/** 掃描線：深墨 4px 線＋向上的淡淡拖影（surfaceSunken），在卡片上來回掃 */
const ScanLine: React.FC<{ at: number; until: number; h: number }> = ({ at, until, h }) => {
  const t = useT();
  if (t < at || t > until) return null;
  const u = ((t - at) / 0.9) % 2;
  const y = (u < 1 ? u : 2 - u) * h;
  const fade = prog(t, at, at + 0.1) * (1 - prog(t, until - 0.1, until));
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: y - 80, height: 84, opacity: fade, pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(${u < 1 ? 'to bottom' : 'to top'}, transparent, ${color.surfaceSunken})`, opacity: 0.85 }} />
      <div style={{ position: 'absolute', left: 0, right: 0, [u < 1 ? 'bottom' : 'top']: 0, height: 4, background: color.fg }} />
    </div>
  );
};

const CX3 = 900; // 結果卡最寬（1536px），鏡頭推到 1.04 後左緣仍離邊 ≥ 80px
const CY3 = 440;
const OfficerUploadCard: React.FC<{ tClick: number; tScan: number; out: number }> = ({ tClick, tScan, out }) => {
  const t = useT();
  const { e, x, o } = enterExit(t, 0.15, out);
  const press = 1 - 0.03 * bump(t, tClick, 0.18);
  const rec = t + (1.8 - tClick);
  const w = UP.w * Z, h = UP.h * Z;
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: o, transform: `translateY(${(1 - e) * 50 - x * 50}px) scale(${(0.94 + 0.06 * e) * press})`, transformOrigin: `${CX3}px ${CY3}px` }}>
      <OCard cx={CX3} cy={CY3} w={w} h={h}>
        <div style={fadeRight}>
          <Crop R={PO} recT={rec} rect={UP} zoom={Z}>{(z) => <Cursor m={PO.m} recT={rec} zoom={z} />}</Crop>
        </div>
        <ScanLine at={tScan} until={out + 0.3} h={h} />
      </OCard>
    </div>
  );
};

const OfficerResultCard: React.FC<{ tRes: number; lines: number[]; tRing: number; dimAt: number }> = ({ tRes, lines, tRing, dimAt }) => {
  const t = useT();
  const { e, o } = enterExit(t, tRes, undefined, true);
  const dim = 0.7 * prog(t, dimAt, dimAt + 0.3) * (1 - prog(t, dimAt + 1.35, dimAt + 1.7)); // 第三個打勾飛到中央時退到背景
  const missing = MISSING();
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: o * (1 - dim), transform: `translateY(${(1 - e) * 60}px) scale(${(0.94 + 0.06 * e) * (1 - 0.06 * dim)})`, transformOrigin: `${CX3}px ${CY3}px` }}>
      <OCard cx={CX3} cy={CY3} w={RES.w * Z} h={RES.h * Z}>
        <div style={fadeRight}>
          <Crop R={PO} recT={7.6} rect={RES} zoom={Z}>
            {(z) => (
              <>
                {RES_LINES.map(([y0, y1], i) => <Cover key={i} R={PO} y0={y0} y1={y1} at={lines[i]} />)}
                <InkRing b={{ ...missing, width: 352 }} z={z} at={tRing} dur={0.4} />
              </>
            )}
          </Crop>
        </div>
      </OCard>
    </div>
  );
};

export const OBox3: React.FC = () => {
  const t = useT();
  const { tClick, tScan, tRes, lines, tRing, tCheck } = b3();
  const heroUp = prog(t, tCheck, tCheck + 0.35, springEase) * (1 - prog(t, tCheck + 0.75, tCheck + 1.15, inOut));
  // 「AI 解析」標籤：點下上傳就貼上，一直留到結果出完（同一個位置，跨兩張卡）
  const chipK = prog(t, tClick + 0.1, tClick + 0.36, springEase) * (1 - prog(t, tCheck - 0.35, tCheck - 0.1));
  // 標籤貼在當下那張卡的左上角
  const r = t < tRes ? UP : RES;
  const cardL = CX3 - (r.w * Z) / 2, cardT = CY3 - (r.h * Z) / 2;
  return (
    <>
      <Sequence from={0} durationInFrames={sf(tRes)} layout="none">
        <OfficerUploadCard tClick={tClick} tScan={tScan} out={tRes - 0.3} />
      </Sequence>
      <OfficerResultCard tRes={tRes} lines={lines} tRing={tRing} dimAt={tCheck - 0.35} />
      <Chip text="AI 解析" k={chipK} tilt={-2} style={{ left: cardL + 28, top: cardT - 34 }} />
      <HandoverBox items={ITEMS} asks={ASKS} done={t >= tCheck ? 3 : 2} settled={2} popAt={tCheck} fly={1} bare hero={heroUp} pop show={[[tCheck - 0.35, tCheck + 1.35]]} />
    </>
  );
};

// ---------------------------------------------------------------------------------------------
// o-compare：CompareCard 放回中央；打勾面板不再疊在上面（F8）
// ---------------------------------------------------------------------------------------------
const CMP_AT = -0.1;
export const OCompare: React.FC = () => (
  <div style={{ position: 'absolute', inset: 0, transform: 'translateY(60px) scale(0.94)', fontFamily }}>
    <CompareCard before="以前：一直問前社長" after="現在：社團自己記得" at={CMP_AT} />
  </div>
);

/** 本段各拍的 Beat 設定（cam、overlap），V6.tsx 會套用 */
export const OFFICER_OPTS: Record<string, BeatOpts> = {
  'o-before': { cam: false, overlap: OV_BEFORE, note: false },
  'o-box1': { cam: { from: 1, to: 1.014 } },
  'o-box2': { cam: { from: 1.014, to: 1.027 } },
  'o-box3': { cam: { from: 1.027, to: 1.04 } },
  'o-compare': { cam: { from: 1.04, to: 1.05 } },
};

/** 幹部段音效時間（全片秒數），用與動畫相同的常數算出 */
export const OFFICER_SFX: { t: number; kind: string; pan?: number }[] = (() => {
  const out: { t: number; kind: string; pan?: number }[] = [];
  const at = (id: string, x: number, kind: string, pan?: number) => out.push({ t: +(visStart(id) + x).toFixed(3), kind, ...(pan === undefined ? null : { pan }) });
  // o-before：元件時間從 visStart − OV_BEFORE 起算
  const ob = (x: number, kind: string, pan?: number) => at('o-before', x - OV_BEFORE, kind, pan);
  ob(0.15, 'land', -0.4); // 交接箱落下
  [1.3, 1.65, 2.0].forEach((x) => ob(x, 'pop', 0.3)); // 三個「？」浮出（第一個同時帶出圖例）
  askFires().flat().forEach((f) => ob(f, 'whoosh', 0.6)); // 氣泡射向前社長
  // o-box1
  const o1 = b1();
  at('o-box1', 0, 'whoosh', 0.5);
  at('o-box1', B1.card, 'pop');
  at('o-box1', o1.tClick, 'click', 0.2);
  at('o-box1', o1.tStamp, 'stamp', 0.3);
  at('o-box1', B1.tSwap, 'swoosh-out');
  at('o-box1', B1.tSwap + 0.3, 'pop', -0.1);
  at('o-box1', o1.tRole, 'tick', -0.2);
  at('o-box1', o1.tCheck, 'tick', 0.5);
  // o-box2
  const o2 = b2();
  at('o-box2', 0.25, 'pop');
  at('o-box2', o2.tClick, 'click');
  at('o-box2', o2.tClick + 0.15, 'swoosh-out');
  at('o-box2', o2.tProc, 'pop', -0.1);
  at('o-box2', o2.tTip, 'tick', -0.2);
  at('o-box2', o2.tTip + 0.25, 'pop', 0.1);
  at('o-box2', o2.tCheck, 'tick', 0.5);
  // o-box3
  const o3 = b3();
  at('o-box3', 0.15, 'pop');
  at('o-box3', o3.tClick, 'click', -0.3);
  at('o-box3', o3.tClick + 0.1, 'pop', -0.4);
  at('o-box3', o3.tScan, 'scan');
  at('o-box3', o3.tRes, 'land');
  o3.lines.slice(1).forEach((x) => at('o-box3', x, 'type', -0.1)); // 第一行跟卡片同時出現（land）
  at('o-box3', o3.tRing, 'tick');
  at('o-box3', o3.tCheck, 'hero');
  // o-compare：CompareCard 內部時間（以前落地 0、劃掉 1.3、箭頭 1.9、現在卡 1.9）
  at('o-compare', CMP_AT, 'land', -0.3);
  at('o-compare', CMP_AT + 1.3, 'swoosh-out', -0.3);
  at('o-compare', CMP_AT + 1.9, 'whoosh');
  at('o-compare', CMP_AT + 1.9, 'land', 0.4);
  return out.sort((a, b) => a.t - b.t);
})();
