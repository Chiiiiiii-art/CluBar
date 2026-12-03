import React from 'react';
import { Sequence } from 'remotion';
import { HandoverBox, hbMarkCenter } from '../components/HandoverBox';
import { OfficerAskBubbles } from '../components/OfficerAskBubbles';
import { CompareCard } from '../components/CompareCard';
import { BrowserWindow } from '../components/BrowserWindow';
import { RecCrop } from '../components/RecCrop';
import { Cursor } from '../components/Recording';
import type { BeatOpts, Box, Rec, Rect } from './shared';
import { FPS, HO, PR, PO, Crop, beat, ev, MISSING, PAGE, WIN_CX, zv, visStart } from './shared';
import { onBeat } from '../timeline';
import { color } from '../tokens';
import { inOut, prog, springEase, useT } from '../time';
import type { View } from '../components/ZoomPan';

const ITEMS = beat('o-before').labels![0].split('／');
const ASKS = beat('o-before').labels![1].split('／') as [string, string, string];
const sf = (s: number) => Math.round(s * FPS);
/** 拍內秒數 x 當下或之後的下一個拍點（拍內秒數）；n＝再往後數幾拍 */
const bt = (id: string, x: number, n = 0) => onBeat(visStart(id) + x, n) - visStart(id);
const bump = (t: number, a: number, d: number) => Math.sin(Math.PI * prog(t, a, a + d));

const MANAGE = '/clubs/ncu-art/manage';
/** 視窗中心與內容大小固定（1340×640），o-box1~3 同一個視窗，只換內容 */
// 錄影是 DPR 2：CSS 放大 ≤ 2 倍才不糊
const PZ = 0.96875; // 1280 → 1240 寬；鏡頭慢推到 1.04 後視窗左緣仍離畫面邊 ≥ 80px
const WZ = 1.84;
const OWX = WIN_CX + 8;
const zr = (cx: number, cy: number): Rect => ({ x: cx - 337, y: cy - 161, w: 674, h: 322 });
const WIN_BOUNDS = { left: OWX - 622, top: 470 - 328, width: 1244, height: 656 };

/** 裁切邊緣不切斷文字：下、右兩邊 64px 遮罩淡出（上緣緊貼網址列，標題從 +14px 起算，不切字）（只用 alpha，不是顏色） */
const edge = (d: string) => `linear-gradient(${d}, ${color.fg} calc(100% - 64px), transparent 100%)`;
const FADE: React.CSSProperties = { position: 'absolute', inset: 0, maskImage: `${edge('to bottom')}, ${edge('to right')}`, maskComposite: 'intersect', WebkitMaskImage: `${edge('to bottom')}, ${edge('to right')}`, WebkitMaskComposite: 'source-in' };

/** 視窗：與 Win 相同，但可關游標（浮動卡片在放大游標時，視窗裡的不重複畫） */
const OWin: React.FC<{ R: Rec; recT: number; rect: Rect; zoom: number; url: string; to?: View; push?: [number, number]; overlay?: (z: number) => React.ReactNode; cursor?: boolean }> = ({ R, recT, rect, zoom, url, to, push, overlay, cursor = true }) => (
  <BrowserWindow w={rect.w * zoom} h={rect.h * zoom} cx={OWX} cy={470} url={url}>
    <div style={FADE}>
      <RecCrop src={R} r={rect} zoom={zoom} recT={recT} to={to} push={push} overlay={overlay} cursor={cursor} />
    </div>
  </BrowserWindow>
);

/** 疊在畫面上的一層（淡入／淡出） */
const Layer: React.FC<{ o: number; children: React.ReactNode }> = ({ o, children }) => (o <= 0 ? null : <div style={{ position: 'absolute', inset: 0, opacity: o }}>{children}</div>);

/** 視窗進場：從小一點淡入（只在 o-box1 發生一次） */
const WinEnter: React.FC<{ at: number; children: React.ReactNode }> = ({ at, children }) => {
  const t = useT();
  const o = prog(t, at, at + 0.4);
  const k = prog(t, at, at + 0.45, springEase);
  return <div style={{ position: 'absolute', inset: 0, opacity: o, transform: `scale(${0.94 + 0.06 * k})`, transformOrigin: `${WIN_CX}px 470px` }}>{children}</div>;
};

/** 錄影座標上「沿文字掃過」的 spark 螢光（取代 0.2 秒畫框，讓高亮看得到是沿著字走） */
const OfficerSweep: React.FC<{ b: Box; z: number; at: number; dur?: number; pad?: number }> = ({ b, z, at, dur = 0.5, pad = 4 }) => {
  const t = useT();
  const k = prog(t, at, at + dur, inOut);
  if (k <= 0) return null;
  return (
    <div
      style={{
        position: 'absolute', left: b.x - pad, top: b.y - pad, width: b.width + 2 * pad, height: b.height + 2 * pad, boxSizing: 'border-box', borderRadius: Math.min(12 / z, (b.height + 2 * pad) / 2),
        background: color.spark, border: `${3 / z}px solid ${color.borderInk}`, mixBlendMode: 'multiply', clipPath: `inset(0 ${(1 - k) * 100}% 0 0)`,
      }}
    />
  );
};

/** 浮動卡片外框：真實錄影的一小塊放大，深墨框＋硬陰影 */
const FloatShell: React.FC<{ w: number; h: number; cy: number; style?: React.CSSProperties; children: React.ReactNode }> = ({ w, h, cy, style, children }) => (
  <div style={{ position: 'absolute', left: 960 - w / 2, top: cy - h / 2, width: w, height: h, perspective: 2400, ...style }}>{children}</div>
);
const faceStyle: React.CSSProperties = { position: 'absolute', inset: 0, overflow: 'hidden', background: color.surface, border: `3px solid ${color.borderInk}`, borderRadius: 24, boxShadow: `8px 8px 0 ${color.borderInk}`, boxSizing: 'border-box', backfaceVisibility: 'hidden' };

// ---------------------------------------------------------------------------------------------
// o-before：三個「？」搖晃，每個射出一個小氣泡（只有形狀）飛向畫面外的前社長
// ---------------------------------------------------------------------------------------------
const OV_BEFORE = 0.3; // o-before 提前 0.3 秒進場（疊在 o-who 之上），元件內時間要加上這段
const askFires = () => {
  const f = (n: number) => bt('o-before', 2.4, n) + OV_BEFORE;
  return [[f(0), f(3)], [f(1), f(4)], [f(2)]];
};
export const OBefore: React.FC = () => {
  const fires = askFires();
  return (
    <>
      <HandoverBox items={ITEMS} asks={ASKS} done={0} wobble fires={fires} />
      <OfficerAskBubbles fires={fires} />
    </>
  );
};

// ---------------------------------------------------------------------------------------------
// o-box1：交接箱飛到右上角；/me 邀請列做成浮動卡片（2.4 倍）→ 接受交接 → 翻成已接受 → 展開成瀏覽器 → 你的權限：社長
// ---------------------------------------------------------------------------------------------
// 邀請列文字含前社長的「攝影社副社」姓名，只放大 x ≥ 493 的右半（已對 f0000.jpg 逐像素確認姓名到 x≈488 為止）
const INVITE_FRONT: Rect = { x: 493, y: 172, w: 673, h: 92 };
const INVITE_BACK: Rect = { x: 114, y: 172, w: 673, h: 92 };
const INVITE_Z = 2;

const OfficerInviteCard: React.FC<{ tClick: number; tOut: number }> = ({ tClick, tOut }) => {
  const t = useT();
  const w = INVITE_FRONT.w * INVITE_Z, h = INVITE_FRONT.h * INVITE_Z;
  const enter = prog(t, 0.85, 1.3, springEase); // 交接箱面板先飛走（到 0.85 秒），卡片再進場
  const press = 1 - 0.03 * bump(t, tClick, 0.18);
  const a = prog(t, tClick + 0.25, tClick + 0.75, inOut);
  const ang = a * 180;
  const ex = prog(t, tOut, tOut + 0.45, inOut);
  const rec = t + (2.4 - tClick); // 錄影裡 2.4 秒點擊
  const wrap: React.CSSProperties = { transform: `translateY(${(1 - enter) * 50}px) scale(${(0.9 + 0.1 * enter) * press * (1 + 0.25 * ex)})`, opacity: enter * (1 - ex), transformStyle: 'preserve-3d' };
  return (
    <FloatShell w={w} h={h} cy={640} style={wrap}>
      <div style={{ ...faceStyle, transform: `rotateY(${ang}deg)`, visibility: ang < 90 ? 'visible' : 'hidden' }}>
        <Crop R={HO} recT={rec} rect={INVITE_FRONT} zoom={INVITE_Z}>{(z) => <Cursor m={HO.m} recT={rec} zoom={z} />}</Crop>
      </div>
      <div style={{ ...faceStyle, transform: `rotateY(${ang - 180}deg)`, visibility: ang >= 90 ? 'visible' : 'hidden' }}>
        <Crop R={HO} recT={3.95} rect={INVITE_BACK} zoom={INVITE_Z} />
      </div>
    </FloatShell>
  );
};

const RoleWin: React.FC<{ role: Box }> = ({ role }) => (
  <OWin
    R={HO} recT={Math.min(6.5, 5.4 + useT())} rect={PAGE} zoom={PZ} url={MANAGE} to={zv(345, 235)} push={[0.55, 1.15]}
    overlay={(z) => <OfficerSweep b={{ x: 207, y: role.y, width: 114, height: role.height }} z={z} at={0.95} dur={0.45} />}
  />
);

export const OBox1: React.FC = () => {
  const t = useT();
  const role = ev(HO, 'roleBadge');
  const tClick = bt('o-box1', 2.0); // 2.19
  const tWin = 3.2; // 卡片展開、視窗進場
  const tCheck = bt('o-box1', 4.2); // 4.39
  const fly = prog(t, 0, 0.85, inOut);
  return (
    <>
      <Sequence from={sf(tWin)} layout="none">
        <WinEnter at={0}><RoleWin role={role} /></WinEnter>
      </Sequence>
      <Sequence from={0} durationInFrames={sf(tWin + 0.5)} layout="none">
        <OfficerInviteCard tClick={tClick} tOut={tWin} />
      </Sequence>
      <HandoverBox items={ITEMS} asks={ASKS} done={t >= tCheck ? 1 : 0} popAt={tCheck} fly={fly} entered bare pop show={[[0, 0.95], [tCheck - 0.35, tCheck + 1.05]]} />
    </>
  );
};

// ---------------------------------------------------------------------------------------------
// o-box2：首頁提示條做成浮動卡片 → 點擊展開成視窗 → 管理頁慢慢平移到「辦過的人提醒你」，提醒逐行高亮
// ---------------------------------------------------------------------------------------------
const HINT: Rect = { x: 88, y: 80, w: 640, h: 64 };
const HINT_Z = 2;

const OfficerHintCard: React.FC<{ tClick: number }> = ({ tClick }) => {
  const t = useT();
  const w = HINT.w * HINT_Z, h = HINT.h * HINT_Z;
  const enter = prog(t, 0.25, 0.75, springEase);
  const press = 1 - 0.03 * bump(t, tClick, 0.18);
  const ex = prog(t, tClick + 0.15, tClick + 0.65, inOut);
  const rec = Math.min(2.1, t + (2.1 - tClick)); // 點下後頁面就換了，卡片停在點擊瞬間
  return (
    <FloatShell w={w} h={h} cy={640} style={{ transform: `translateY(${(1 - enter) * 50}px) scale(${(0.9 + 0.1 * enter) * press * (1 + 0.2 * ex)})`, opacity: enter * (1 - ex) }}>
      <div style={faceStyle}>
        <Crop R={PR} recT={rec} rect={HINT} zoom={HINT_Z}>{(z) => <Cursor m={PR.m} recT={rec} zoom={z} />}</Crop>
      </div>
    </FloatShell>
  );
};

export const OBox2: React.FC = () => {
  const t = useT();
  const tClick = 1.95; // 提示條讀 1.2 秒再點
  const tManage = tClick + 0.1; // 管理頁換進視窗（被展開中的卡片蓋住）
  const tCheck = bt('o-box2', 4.2); // 4.39
  const dim = 0.6 * prog(t, 0.15, 0.5) * (1 - prog(t, tClick + 0.2, tClick + 0.65));
  const role = ev(HO, 'roleBadge');
  const lineA: Box = { x: 126, y: 333, width: 392, height: 20 }, lineB: Box = { x: 126, y: 358, width: 116, height: 20 };
  return (
    <>
      {/* 視窗延續上一拍：先是上一拍的最後一格（管理頁、權限徽章），再換成首頁（被卡片蓋住變暗），再換成管理頁 */}
      <OWin R={HO} recT={6.5} rect={zr(345, 235)} zoom={WZ} url={MANAGE} overlay={(z) => <OfficerSweep b={{ x: 207, y: role.y, width: 114, height: role.height }} z={z} at={-1} dur={0.01} />} />
      <Layer o={prog(t, 0, 0.3)}>
        <OWin R={PR} recT={t + (2.1 - tClick)} rect={PAGE} zoom={PZ} url="/" cursor={false} />
      </Layer>
      <div style={{ position: 'absolute', ...WIN_BOUNDS, borderRadius: 16, background: color.canvas, opacity: dim }} />
      <Sequence from={sf(tManage)} layout="none">
        <ManagePan lineAt={[3.65 - tManage, 3.9 - tManage]} lineA={lineA} lineB={lineB} fade={0.4} />
      </Sequence>
      <Sequence from={0} durationInFrames={sf(tClick + 0.7)} layout="none">
        <OfficerHintCard tClick={tClick} />
      </Sequence>
      <HandoverBox items={ITEMS} asks={ASKS} done={t >= tCheck ? 2 : 1} settled={1} popAt={tCheck} fly={1} bare pop show={[[tCheck - 0.35, tCheck + 1.05]]} />
    </>
  );
};

/** o-box2 的管理頁：停在「繳交成果與結案」，再慢慢平移到「辦過的人提醒你」，提醒兩行依序高亮 */
const ManagePan: React.FC<{ lineAt: [number, number]; lineA: Box; lineB: Box; fade: number }> = ({ lineAt, lineA, lineB, fade }) => {
  const t = useT();
  return (
    <Layer o={prog(t, 0, fade)}>
      <OWin
        R={PR} recT={4.0 + t} rect={zr(400, 230)} zoom={WZ} url={MANAGE} to={zv(400, 340)} push={[2.75 - 2.05, 3.65 - 2.05]}
        overlay={(z) => (
          <>
            <OfficerSweep b={lineA} z={z} at={lineAt[0]} dur={0.5} />
            <OfficerSweep b={lineB} z={z} at={lineAt[1]} dur={0.4} />
          </>
        )}
      />
    </Layer>
  );
};

// ---------------------------------------------------------------------------------------------
// o-box3：真實「解析中…」畫面 → 剪掉等待 → 結果出現、鏡頭下移；「新手資訊建議補填」沿字高亮；第三個打勾飛到畫面中心再回來；spark 閃光擴散
// ---------------------------------------------------------------------------------------------
/** 放大卡顯示時，視窗裡的原句退到背景（約 .35 不透明＋去飽和），同一句不用同等重量出現兩次 */
const SourceDim: React.FC<{ b: Box; zin: number; zout: number }> = ({ b, zin, zout }) => {
  const d = prog(useT(), zin, zin + 0.4) * (1 - prog(useT(), zout - 0.3, zout));
  if (d <= 0) return null;
  return <div style={{ position: 'absolute', left: b.x - 8, top: b.y - 8, width: LINE.w - 8, height: b.height + 16, background: color.canvas, opacity: 0.65 * d, backdropFilter: `grayscale(${0.6 * d})`, borderRadius: 8 }} />;
};
const ResultWin: React.FC<{ missing: Box; sweepAt: number; zin: number; zout: number }> = ({ missing, sweepAt, zin, zout }) => (
  <Layer o={prog(useT(), 0, 0.12)}>
    <OWin
      R={PO} recT={7.6} rect={zr(400, 330)} zoom={WZ} url={MANAGE} to={zv(400, 450)} push={[0.25, 0.95]}
      overlay={(z) => (
        <>
          <OfficerSweep b={missing} z={z} at={sweepAt} dur={0.55} />
          <SourceDim b={missing} zin={zin} zout={zout} />
        </>
      )}
    />
  </Layer>
);

/** 沿字高亮時，把同一行真實錄影放大 2 倍浮在視窗下方（文字照錄影，不改字） */
const LINE: Rect = { x: 122, y: 466, w: 350, h: 44 };
const LINE_Z = 2;
const OfficerLineZoom: React.FC<{ missing: Box; sweepAt: number; out: number }> = ({ missing, sweepAt, out }) => {
  const t = useT();
  const k = prog(t, 0, 0.4, springEase) * (1 - prog(t, out - 0.3, out));
  return (
    <FloatShell w={LINE.w * LINE_Z} h={LINE.h * LINE_Z} cy={745} style={{ opacity: k, transform: `translateY(${(1 - k) * 40}px)` }}>
      <div style={faceStyle}>
        <Crop R={PO} recT={7.6} rect={LINE} zoom={LINE_Z}>{(z) => <OfficerSweep b={missing} z={z} at={sweepAt} dur={0.55} />}</Crop>
      </div>
    </FloatShell>
  );
};

export const OBox3: React.FC = () => {
  const t = useT();
  const tClickRec = bt('o-box3', 0.9); // 1.07：錄影 1.8 秒的上傳點擊
  const tCut = 2.1; // 剪掉等待
  const tCheck = bt('o-box3', 3.7); // 4.0
  const tSweep = bt('o-box3', 2.9); // 3.26
  const missing = MISSING();
  const heroUp = prog(t, tCheck, tCheck + 0.35, springEase) * (1 - prog(t, tCheck + 0.75, tCheck + 1.15, inOut)); // 回到原位後停 ≥1.2 秒才開始 spark
  return (
    <>
      {/* 視窗延續上一拍的最後一格（管理頁、提醒），再換上傳頁、再換結果 */}
      <OWin R={PR} recT={6.0} rect={zr(400, 340)} zoom={WZ} url={MANAGE} />
      <Layer o={prog(t, 0, 0.3)}>
        <OWin R={PO} recT={t + (1.8 - tClickRec)} rect={PAGE} zoom={PZ} url={MANAGE} to={zv(400, 330)} push={[0.1, 0.8]} />
      </Layer>
      <Sequence from={sf(tCut)} layout="none">
        <ResultWin missing={missing} sweepAt={tSweep - tCut} zin={tSweep - 0.3 - tCut} zout={5.0 - tCut} />
      </Sequence>
      <Sequence from={sf(tSweep - 0.3)} durationInFrames={sf(5.0 - tSweep + 0.3)} layout="none">
        <OfficerLineZoom missing={missing} sweepAt={0.3} out={5.0 - tSweep + 0.3} />
      </Sequence>
      <HandoverBox items={ITEMS} asks={ASKS} done={t >= tCheck ? 3 : 2} settled={2} popAt={tCheck} fly={1} bare hero={heroUp} pop show={[[tCheck - 0.35, tCheck + 1.35]]} />
    </>
  );
};

// ---------------------------------------------------------------------------------------------
// o-compare：CompareCard 放回中央，三個打勾（中右小面板）同步閃一次
// ---------------------------------------------------------------------------------------------
export const OCompare: React.FC = () => {
  const t = useT();
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, transform: 'translateY(125px) scale(0.92)' }}><CompareCard before="以前：一直問前社長" after="現在：社團自己記得" at={-0.1} /></div>
      <HandoverBox items={ITEMS} asks={ASKS} done={3} settled={3} fly={1} bare pulse={0.45} pop popTop={130} show={[[0.15, 1.9]]} />
    </>
  );
};

/** 本段各拍的 Beat 設定（cam、overlap），V6.tsx 會套用。o-box1~3 的慢推首尾相接，視窗與交接箱跨拍不跳；o-before 不推（交接箱要飛） */
export const OFFICER_OPTS: Record<string, BeatOpts> = {
  'o-before': { cam: false, overlap: OV_BEFORE },
  'o-box1': { cam: { from: 1, to: 1.014 } },
  'o-box2': { cam: { from: 1.014, to: 1.027 } },
  'o-box3': { cam: { from: 1.027, to: 1.04 } },
  'o-compare': { cam: { from: 1.04, to: 1.05 } },
};
