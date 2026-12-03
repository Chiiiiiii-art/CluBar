import React from 'react';
import { AbsoluteFill, Img, interpolate, Sequence, staticFile } from 'remotion';
import { snap } from '../timeline';
import { color, dotPaper } from '../tokens';
import { fontFamily } from '../font';
import { prog, springEase, useT } from '../time';
import { BrowserWindow } from '../components/BrowserWindow';
import { Cam, type CamOpts } from '../components/Cam';
import { HighlightBox } from '../components/HighlightBox';
import { type Manifest } from '../components/Recording';
import { RecCrop } from '../components/RecCrop';
import { type View } from '../components/ZoomPan';
import { HandoverBox } from '../components/HandoverBox';
import { BEATS, V6_TOTAL, beatStart } from './copy';
import student from '../../public/rec/v6-student/manifest.json';
import handover from '../../public/rec/v6-handover/manifest.json';
import procedures from '../../public/rec/v6-procedures/manifest.json';
import poster from '../../public/rec/v6-poster/manifest.json';

export const FPS = 30;
export type Rect = { x: number; y: number; w: number; h: number };
export type Box = { x: number; y: number; width: number; height: number };
export type Rec = { dir: string; m: Manifest; W: number; H: number };
export const mk = (dir: string, m: unknown, W: number, H: number): Rec => ({ dir: `rec/${dir}`, m: m as Manifest, W, H });
export const S = mk('v6-student', student, 390, 844);
export const HO = mk('v6-handover', handover, 1280, 800);
export const PR = mk('v6-procedures', procedures, 1280, 800);
export const PO = mk('v6-poster', poster, 1280, 800);

/** C3 的 N：使用者自己的操作時間（剪掉 AI 等待）＝ 卡位完成 − 結果出現 */
export const LOG = (student as unknown as { log: { resultsAt: number; rsvpDoneAt: number } }).log;
export const N_SECONDS = Math.round(LOG.rsvpDoneAt - LOG.resultsAt);

export const beat = (id: string) => BEATS.find((b) => b.id === id)!;
export const beatIdx = (id: string) => BEATS.findIndex((b) => b.id === id);
/** 畫面剪點吸附到拍點；字幕不吸附 */
export const visStart = (id: string) => (beatIdx(id) === 0 ? 0 : snap(beatStart(id))); // 第一拍不吸附：snap(0) 會落在 0.243 秒，前 7 格變空白
export const visEnd = (id: string) => (beatIdx(id) === BEATS.length - 1 ? V6_TOTAL : snap(beatStart(BEATS[beatIdx(id) + 1].id)));
/** 拍內剪點（相對拍起點的秒數，吸附後）→ 各段長度 */
export const segLens = (id: string, offs: number[]) => {
  const pts = [visStart(id), ...offs.map((o) => snap(beatStart(id) + o)), visEnd(id)];
  return pts.slice(1).map((p, i) => p - pts[i]);
};
export const starts = (lens: number[]) => lens.map((_, i) => lens.slice(0, i).reduce((a, b) => a + b, 0));

/** 「零基礎」每次出現都用同一種 spark 高亮 */
export const hl = (text: string) =>
  text.split('零基礎').flatMap((p, i, a) => [
    p,
    i < a.length - 1 ? (
      <span key={i} style={{ whiteSpace: 'nowrap', background: color.spark, borderRadius: 8, padding: '0 6px', boxShadow: `inset 0 0 0 2px ${color.borderInk}` }}>零基礎</span>
    ) : null,
  ]);

/** 左下角出處（C1–C4） */
export const Note: React.FC<{ text: string; dur: number }> = ({ text, dur }) => {
  const t = useT();
  const o = interpolate(t, [0.2, 0.5, dur - 0.5, dur - 0.2], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  // 出處做成小貼紙：手機上看得到，又不搶主體（F13）
  return (
    <div style={{ position: 'absolute', left: 96, bottom: 88, padding: '8px 18px', fontFamily, fontWeight: 700, fontSize: 30, color: color.fg, background: color.surface, border: `2px solid ${color.borderInk}`, borderRadius: 12, boxShadow: `3px 3px 0 ${color.borderInk}`, transform: 'rotate(-1.5deg)', opacity: o }}>
      {hl(text)}
    </div>
  );
};

/** S10：拍內「吸附起點 = 0」的偏移（秒）。overlap 的拍整段提前開始，所以拍內時間要用 useBeatT（= useT − overlap，提前段為負） */
export const BeatCtx = React.createContext({ ov: 0 });
export const useBeatT = () => useT() - React.useContext(BeatCtx).ov;

/**
 * 拍的容器：Sequence（吸附後起訖）＋ Cam 慢推 ＋ 角落出處
 * cam：預設慢推 1.00→1.04；cam={false} 關閉；cam={{ punch: [{ at: 2, to: 1.06 }] }} 加推近
 * overlap：下一拍最多提前 0.3 秒開始畫（提前段整拍淡入，疊在上一拍之上）；內容請用 useBeatT／Segs
 */
export type BeatOpts = { cam?: false | CamOpts; overlap?: number; /** false：畫面上已有同文字的大標，不再畫角落出處 */ note?: false };
export const Beat: React.FC<{ id: string; children: React.ReactNode } & BeatOpts> = ({ id, children, cam, overlap = 0, note: showNote }) => {
  const start = Math.round(visStart(id) * FPS);
  const ovF = Math.min(Math.round(Math.min(overlap, 0.3) * FPS), start);
  const from = start - ovF;
  const dur = Math.round(visEnd(id) * FPS) - from;
  const ov = ovF / FPS;
  const note = showNote === false ? undefined : beat(id).note;
  const body = cam === false ? children : <Cam dur={dur / FPS} ov={ov} {...cam}>{children}</Cam>;
  return (
    <Sequence from={from} durationInFrames={dur}>
      <BeatCtx.Provider value={{ ov }}>
        {ov > 0 ? <FadeIn dur={ov}>{body}</FadeIn> : body}
        {note && <Note text={note} dur={dur / FPS} />}
      </BeatCtx.Provider>
    </Sequence>
  );
};
const FadeIn: React.FC<{ dur: number; children: React.ReactNode }> = ({ dur, children }) => (
  <div style={{ position: 'absolute', inset: 0, opacity: prog(useT(), 0, dur) }}>{children}</div>
);

export type Seg = { len: number; from: number; render: (recT: number) => React.ReactNode };
export const Body: React.FC<{ s: Seg; shift?: number }> = ({ s, shift = 0 }) => {
  const t = useT();
  return <>{s.render(s.from + t - shift)}</>;
};
/** 依序播放錄影片段；每段自成 Sequence，內部的 HighlightBox／入場動畫以「該段開頭」為 0 */
export const Segs: React.FC<{ segs: Seg[] }> = ({ segs }) => {
  const st = starts(segs.map((s) => s.len));
  const fr = (sec: number) => Math.round(sec * FPS);
  // overlap：第一段從拍的提前點開始（吸附起點前的錄影時間往回推），其餘段整體後移 ovF 格
  const ov = React.useContext(BeatCtx).ov, ovF = Math.round(ov * FPS);
  return (
    <>
      {segs.map((s, i) => {
        const from = i === 0 ? 0 : fr(st[i]) + ovF;
        const end = (i === segs.length - 1 ? fr(st[i] + s.len) : fr(st[i + 1])) + ovF;
        return (
          <Sequence key={i} from={from} durationInFrames={Math.max(1, end - from)} layout="none">
            <Body s={s} shift={i === 0 ? ov : 0} />
          </Sequence>
        );
      })}
    </>
  );
};

/** 錄影的一塊（錄影 CSS 座標 rect，放大 zoom 倍）；children 用錄影 CSS 座標疊強調框 */
export const Crop: React.FC<{ R: Rec; recT: number; rect: Rect; zoom: number; children?: (z: number) => React.ReactNode }> = ({ R, recT, rect, zoom, children }) => {
  const i = Math.max(0, Math.min(R.m.frames.length - 1, Math.round(recT * R.m.fps)));
  return (
    <div style={{ position: 'relative', width: rect.w * zoom, height: rect.h * zoom, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: -rect.x * zoom, top: -rect.y * zoom, width: R.W, height: R.H, transformOrigin: '0 0', transform: `scale(${zoom})` }}>
        <Img src={staticFile(`${R.dir}/${R.m.frames[i]}`)} style={{ position: 'absolute', left: 0, top: 0, width: R.W, height: R.H }} />
        {children?.(zoom)}
      </div>
    </div>
  );
};

/** 手機框：深墨機身（token）＋圓角螢幕 */
export const Phone: React.FC<{ k: number; cx: number; cy: number; children: React.ReactNode }> = ({ k, cx, cy, children }) => {
  const w = 390 * k, h = 844 * k, p = 14, b = 3;
  return (
    <div
      style={{
        position: 'absolute', boxSizing: 'content-box', left: cx - (w + 2 * p + 2 * b) / 2, top: cy - (h + 2 * p + 2 * b) / 2, width: w, height: h, padding: p,
        background: color.fg, border: `${b}px solid ${color.borderInk}`, borderRadius: 58, boxShadow: `8px 8px 0 ${color.borderInk}`,
      }}
    >
      <div style={{ width: w, height: h, borderRadius: 44, overflow: 'hidden', position: 'relative', background: color.canvas }}>{children}</div>
    </div>
  );
};
export const FULL_S: Rect = { x: 0, y: 0, w: 390, h: 844 };
export const phone = (recT: number, hls?: (z: number) => React.ReactNode, k = 1.0, cx = 480, cy = 540) => (
  <Phone k={k} cx={cx} cy={cy}>
    <Crop R={S} recT={recT} rect={FULL_S} zoom={k}>{hls}</Crop>
  </Phone>
);

/** 高亮框：固定 spark 螢光底（零基礎主線）；pad 讓框略大於文字 */
export const Mark: React.FC<{ b: Box; z: number; at: number; pad?: number }> = ({ b, z, at, pad = 4 }) => (
  <HighlightBox marker x={b.x - pad} y={b.y - pad} w={b.width + 2 * pad} h={b.height + 2 * pad} start={at} end={999} zoom={z} />
);

export const sm = (student as unknown as { marks: Record<string, { box: Box; phraseBox?: Box }> }).marks;
export const ev = (R: Rec, name: string) => R.m.events.find((e) => e.type === 'box' && e.name === name)!.box as unknown as Box;
/** 推薦理由「零基礎也能參加」：錄影標記的 phraseBox 只有「零基礎」三字，往右延伸到七字 */
export const REASON: Box = { ...sm.aiReason.phraseBox!, width: 98 };
/** 「新手資訊建議補填：…」：錄影標記的方框是整列寬，收到文字寬 */
export const MISSING = (): Box => ({ x: 130, y: ev(PO, 'missingFields').y, width: 326, height: 20 });

// ---- 官方段共用裁切（站台頁首含帳號名與通知數，一律裁掉：y < 70）----
// 視窗內容 1340×640，靠左（右上角留給交接箱）。放大 2 倍時看 670×320 的錄影區塊。
export const PAGE: Rect = { x: 0, y: 70, w: 1280, h: 611 };
export const PAGE_Z = 1.047;
export const WIN_CX = 732;
export const zr = (cx: number, cy: number): Rect => ({ x: cx - 335, y: cy - 160, w: 670, h: 320 });
export const zv = (cx: number, cy: number): View => ({ cx, cy, zoom: 2 });

export const Win: React.FC<{ R: Rec; recT: number; rect: Rect; zoom: number; url: string; cy?: number; cx?: number; to?: View; push?: [number, number]; overlay?: (z: number) => React.ReactNode }> = ({ R, recT, rect, zoom, url, cy = 470, cx = WIN_CX, to, push, overlay }) => (
  <BrowserWindow w={rect.w * zoom} h={rect.h * zoom} cx={cx} cy={cy} url={url}>
    <RecCrop src={R} r={rect} zoom={zoom} recT={recT} to={to} push={push} overlay={overlay} />
  </BrowserWindow>
);

/** 放大鏡：真實錄影的同一塊畫面放大，高亮一樣。位置在手機右上方，字幕面板在其下方、不重疊 */
export const Magnifier: React.FC<{ R: Rec; recT: number; rect: Rect; zoom: number; box: Box; at: number; pad?: number }> = ({ R, recT, rect, zoom, box, at, pad }) => {
  const t = useT();
  const k = prog(t, at, at + 0.45, springEase);
  return (
    <div
      style={{
        position: 'absolute', left: 760, top: 70, border: `3px solid ${color.borderInk}`, borderRadius: 28, overflow: 'hidden', background: color.surface,
        boxShadow: `8px 8px 0 ${color.borderInk}`, opacity: k, transform: `scale(${0.8 + 0.2 * k})`, transformOrigin: '0 0',
      }}
    >
      <Crop R={R} recT={recT} rect={rect} zoom={zoom}>{(z) => <Mark b={box} z={z} at={at + 0.2} pad={pad} />}</Crop>
    </div>
  );
};

/** 點擊提示圈（錄影的點擊在別的畫面時間，這裡在同一幀上補畫位置一致的圈） */
export const TapRing: React.FC<{ x: number; y: number; z: number; at: number }> = ({ x, y, z, at }) => {
  const t = useT();
  const k = prog(t, at, at + 0.6);
  if (t < at) return null;
  const s = 30 + 30 * k;
  return <div style={{ position: 'absolute', left: x - s, top: y - s, width: 2 * s, height: 2 * s, borderRadius: 999, border: `${3 / z}px solid ${color.fg}`, opacity: 1 - k, boxSizing: 'border-box' }} />;
};

export const Pop: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const t = useT();
  const k = prog(t, 0, 0.35, springEase);
  return <AbsoluteFill style={dotPaper}><div style={{ position: 'absolute', inset: 0, transform: `scale(${0.88 + 0.12 * k})` }}>{children}</div></AbsoluteFill>;
};


/** 交接箱（右上角縮小版）。start/end 是拍內秒數；settled＝已打勾一陣子，不重播彈出動畫 */
export const Stash: React.FC<{ start: number; end: number; done: 0 | 1 | 2 | 3; settled?: boolean }> = ({ start, end, done, settled }) => {
  const items = beat('o-before').labels![0].split('／');
  const asks = beat('o-before').labels![1].split('／') as [string, string, string];
  return (
    <Sequence from={Math.round(start * FPS)} durationInFrames={Math.max(1, Math.round((end - start) * FPS))} layout="none">
      <Sequence from={settled ? -60 : 0} layout="none">
        <HandoverBox items={items} asks={asks} done={done} compact entered={done > 0} />
      </Sequence>
    </Sequence>
  );
};
