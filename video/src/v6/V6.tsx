import React from 'react';
import { AbsoluteFill, Audio, Img, interpolate, Sequence, staticFile } from 'remotion';
import { MUSIC, snap } from '../timeline';
import { color, dotPaper } from '../tokens';
import { fontFamily } from '../font';
import { prog, springEase, useT } from '../time';
import { Subtitles } from '../components/Subtitle';
import { BrowserWindow } from '../components/BrowserWindow';
import { HighlightBox } from '../components/HighlightBox';
import { Cursor, type Manifest } from '../components/Recording';
import { ChannelHop } from '../components/ChannelHop';
import { HandoverBox } from '../components/HandoverBox';
import { CompareCard } from '../components/CompareCard';
import { PersonTag } from '../components/PersonTag';
import { EndCard } from '../components/EndCard';
import { BEATS, V6_SUBS, V6_TOTAL, beatStart } from './copy';
import student from '../../public/rec/v6-student/manifest.json';
import handover from '../../public/rec/v6-handover/manifest.json';
import procedures from '../../public/rec/v6-procedures/manifest.json';
import poster from '../../public/rec/v6-poster/manifest.json';

const FPS = 30;
type Rect = { x: number; y: number; w: number; h: number };
type Box = { x: number; y: number; width: number; height: number };
type Rec = { dir: string; m: Manifest; W: number; H: number };
const mk = (dir: string, m: unknown, W: number, H: number): Rec => ({ dir: `rec/${dir}`, m: m as Manifest, W, H });
const S = mk('v6-student', student, 390, 844);
const HO = mk('v6-handover', handover, 1280, 800);
const PR = mk('v6-procedures', procedures, 1280, 800);
const PO = mk('v6-poster', poster, 1280, 800);

/** C3 的 N：使用者自己的操作時間（剪掉 AI 等待）＝ 卡位完成 − 結果出現 */
const LOG = (student as unknown as { log: { resultsAt: number; rsvpDoneAt: number } }).log;
export const N_SECONDS = Math.round(LOG.rsvpDoneAt - LOG.resultsAt);

const beat = (id: string) => BEATS.find((b) => b.id === id)!;
const beatIdx = (id: string) => BEATS.findIndex((b) => b.id === id);
/** 畫面剪點吸附到拍點；字幕不吸附 */
const visStart = (id: string) => snap(beatStart(id));
const visEnd = (id: string) => (beatIdx(id) === BEATS.length - 1 ? V6_TOTAL : snap(beatStart(BEATS[beatIdx(id) + 1].id)));
/** 拍內剪點（相對拍起點的秒數，吸附後）→ 各段長度 */
const segLens = (id: string, offs: number[]) => {
  const pts = [visStart(id), ...offs.map((o) => snap(beatStart(id) + o)), visEnd(id)];
  return pts.slice(1).map((p, i) => p - pts[i]);
};
const starts = (lens: number[]) => lens.map((_, i) => lens.slice(0, i).reduce((a, b) => a + b, 0));

/** 「零基礎」每次出現都用同一種 spark 高亮 */
const hl = (text: string) =>
  text.split('零基礎').flatMap((p, i, a) => [
    p,
    i < a.length - 1 ? (
      <span key={i} style={{ whiteSpace: 'nowrap', background: color.spark, borderRadius: 8, padding: '0 6px', boxShadow: `inset 0 0 0 2px ${color.borderInk}` }}>零基礎</span>
    ) : null,
  ]);

/** 左下角出處（C1–C4） */
const Note: React.FC<{ text: string; dur: number }> = ({ text, dur }) => {
  const t = useT();
  const o = interpolate(t, [0.2, 0.5, dur - 0.5, dur - 0.2], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return <div style={{ position: 'absolute', left: 96, bottom: 48, fontFamily, fontWeight: 500, fontSize: 30, color: color.fgMuted, opacity: o }}>{hl(text)}</div>;
};

/** 拍的容器：Sequence（吸附後起訖）＋ 角落出處 */
const Beat: React.FC<{ id: string; children: React.ReactNode }> = ({ id, children }) => {
  const from = Math.round(visStart(id) * FPS);
  const dur = Math.round(visEnd(id) * FPS) - from;
  const note = beat(id).note;
  return (
    <Sequence from={from} durationInFrames={dur}>
      {children}
      {note && <Note text={note} dur={dur / FPS} />}
    </Sequence>
  );
};

type Seg = { len: number; from: number; render: (recT: number) => React.ReactNode };
const Body: React.FC<{ s: Seg }> = ({ s }) => {
  const t = useT();
  return <>{s.render(s.from + t)}</>;
};
/** 依序播放錄影片段；每段自成 Sequence，內部的 HighlightBox／入場動畫以「該段開頭」為 0 */
const Segs: React.FC<{ segs: Seg[] }> = ({ segs }) => {
  const st = starts(segs.map((s) => s.len));
  const fr = (sec: number) => Math.round(sec * FPS);
  return (
    <>
      {segs.map((s, i) => {
        const from = fr(st[i]);
        const end = i === segs.length - 1 ? fr(st[i] + s.len) : fr(st[i + 1]);
        return (
          <Sequence key={i} from={from} durationInFrames={Math.max(1, end - from)} layout="none">
            <Body s={s} />
          </Sequence>
        );
      })}
    </>
  );
};

/** 錄影的一塊（錄影 CSS 座標 rect，放大 zoom 倍）；children 用錄影 CSS 座標疊強調框 */
const Crop: React.FC<{ R: Rec; recT: number; rect: Rect; zoom: number; cursor?: boolean; children?: (z: number) => React.ReactNode }> = ({ R, recT, rect, zoom, cursor, children }) => {
  const i = Math.max(0, Math.min(R.m.frames.length - 1, Math.round(recT * R.m.fps)));
  return (
    <div style={{ position: 'relative', width: rect.w * zoom, height: rect.h * zoom, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: -rect.x * zoom, top: -rect.y * zoom, width: R.W, height: R.H, transformOrigin: '0 0', transform: `scale(${zoom})` }}>
        <Img src={staticFile(`${R.dir}/${R.m.frames[i]}`)} style={{ position: 'absolute', left: 0, top: 0, width: R.W, height: R.H }} />
        {children?.(zoom)}
        {cursor && <Cursor m={R.m} recT={recT} zoom={zoom} />}
      </div>
    </div>
  );
};

const Win: React.FC<{ R: Rec; recT: number; rect: Rect; zoom: number; cy?: number; children?: (z: number) => React.ReactNode }> = ({ R, recT, rect, zoom, cy = 470, children }) => (
  <BrowserWindow w={rect.w * zoom} h={rect.h * zoom} cy={cy} url="localhost:3100">
    <Crop R={R} recT={recT} rect={rect} zoom={zoom} cursor>{children}</Crop>
  </BrowserWindow>
);

/** 手機框：深墨機身（token）＋圓角螢幕 */
const Phone: React.FC<{ k: number; cx: number; cy: number; children: React.ReactNode }> = ({ k, cx, cy, children }) => {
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
const FULL_S: Rect = { x: 0, y: 0, w: 390, h: 844 };
const phone = (recT: number, hls?: (z: number) => React.ReactNode, k = 1.0, cx = 480, cy = 540) => (
  <Phone k={k} cx={cx} cy={cy}>
    <Crop R={S} recT={recT} rect={FULL_S} zoom={k}>{hls}</Crop>
  </Phone>
);

/** 高亮框：固定 spark 螢光底（零基礎主線）；pad 讓框略大於文字 */
const Mark: React.FC<{ b: Box; z: number; at: number; pad?: number }> = ({ b, z, at, pad = 4 }) => (
  <HighlightBox marker x={b.x - pad} y={b.y - pad} w={b.width + 2 * pad} h={b.height + 2 * pad} start={at} end={999} zoom={z} />
);

const sm = (student as unknown as { marks: Record<string, { box: Box; phraseBox?: Box }> }).marks;
const ev = (R: Rec, name: string) => R.m.events.find((e) => e.type === 'box' && e.name === name)!.box as unknown as Box;
/** 推薦理由「零基礎也能參加」：錄影標記的 phraseBox 只有「零基礎」三字，往右延伸到七字 */
const REASON: Box = { ...sm.aiReason.phraseBox!, width: 98 };
/** 「新手資訊建議補填：…」：錄影標記的方框是整列寬，收到文字寬 */
const MISSING = (): Box => ({ x: 130, y: ev(PO, 'missingFields').y, width: 326, height: 20 });

// ---- 官方段共用裁切（站台頁首含帳號名與通知數，一律裁掉：y < 70）----
const PAGE: Rect = { x: 0, y: 70, w: 1280, h: 630 };
const PAGE_Z = 1.1;
const CARD: Rect = { x: 60, y: 100, w: 1160, h: 190 };
const CARD_Z = 1.45;

// ---- 各拍 ----
const Open: React.FC = () => {
  const lens = segLens('open', [2.1, 3.6]);
  const t = useT();
  const a = prog(t, 0, 0.6, springEase), b = prog(t, 0.35, 0.95, springEase);
  return (
    <Segs
      segs={[
        {
          len: lens[0], from: 0,
          render: () => (
            <AbsoluteFill style={{ ...dotPaper, alignItems: 'center', justifyContent: 'center', paddingBottom: 140, fontFamily, color: color.fg }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 48, opacity: a, transform: `scale(${0.7 + 0.3 * a})` }}>
                <Img src={staticFile('brand/clubar-logo-1024.webp')} style={{ width: 240, height: 240, borderRadius: 52, border: `4px solid ${color.borderInk}` }} />
                <div style={{ fontWeight: 700, fontSize: 200, lineHeight: 1 }}>社團聚</div>
              </div>
              <div
                style={{
                  marginTop: 64, padding: '14px 44px', fontWeight: 700, fontSize: 60, background: color.spark, border: `3px solid ${color.borderInk}`, borderRadius: 999,
                  boxShadow: `4px 4px 0 ${color.borderInk}`, opacity: b, transform: `translateY(${(1 - b) * 30}px)`,
                }}
              >
                {beat('open').labels![0]}
              </div>
            </AbsoluteFill>
          ),
        },
        { len: lens[1], from: 10.4, render: (r) => <AbsoluteFill style={dotPaper}>{phone(r, undefined, 0.82, 960, 440)}</AbsoluteFill> },
        { len: lens[2], from: 6.5, render: (r) => <AbsoluteFill style={dotPaper}><Win R={HO} recT={r} rect={PAGE} zoom={PAGE_Z} /></AbsoluteFill> },
      ]}
    />
  );
};

const SNow1: React.FC = () => (
  <Segs segs={[{ len: visEnd('s-now1') - visStart('s-now1'), from: 0.7, render: (r) => phone(r) }]} />
);

const SAi: React.FC = () => {
  const lens = segLens('s-ai', [3.4]);
  const post = sm.postBeginner.phraseBox!;
  return (
    <Segs
      segs={[
        { len: lens[0], from: 10.1, render: (r) => phone(r, (z) => <Mark b={REASON} z={z} at={0.6} />) },
        { len: lens[1], from: 17.1, render: (r) => phone(r, (z) => <Mark b={post} z={z} at={0.4} />) },
      ]}
    />
  );
};

const SRsvp: React.FC = () => {
  const lens = segLens('s-rsvp', [2.2, 3.1]);
  const tag = sm.beginnerTag.box;
  return (
    <Segs
      segs={[
        { len: lens[0], from: 26.5, render: (r) => phone(r, (z) => <Mark b={tag} z={z} at={0.5} pad={3} />) },
        { len: lens[1], from: 30.9, render: (r) => phone(r) },
        { len: lens[2], from: 34.5, render: (r) => phone(r) },
      ]}
    />
  );
};

/** 交接箱（右上角縮小版）。start/end 是拍內秒數；settled＝已打勾一陣子，不重播彈出動畫 */
const Stash: React.FC<{ start: number; end: number; done: 0 | 1 | 2 | 3; settled?: boolean }> = ({ start, end, done, settled }) => {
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

const OBox1: React.FC = () => {
  const lens = segLens('o-box1', [1.8, 2.5, 4.5]);
  const st = starts(lens);
  const total = lens.reduce((a, b) => a + b, 0);
  const role = ev(HO, 'roleBadge');
  return (
    <>
      <Segs
        segs={[
          // 邀請卡文字寫著前社長的「攝影社副社」，所以只裁右側按鈕區（x ≥ 780）
          { len: lens[0], from: 1.2, render: (r) => <Win R={HO} recT={r} rect={{ x: 790, y: 178, w: 396, h: 76 }} zoom={2} cy={680} /> },
          { len: lens[1], from: 3.8, render: (r) => <Win R={HO} recT={r} rect={CARD} zoom={CARD_Z} cy={680} /> },
          {
            len: lens[2], from: 5.4,
            // 「你的權限：社長」只框這七個字（錄影標記的方框含前面的校名）
            render: (r) => <Win R={HO} recT={r} rect={PAGE} zoom={PAGE_Z}>{(z) => <Mark b={{ x: 207, y: role.y, width: 114, height: role.height }} z={z} at={0.5} />}</Win>,
          },
          { len: lens[3], from: 8.6, render: (r) => <Win R={HO} recT={r} rect={PAGE} zoom={PAGE_Z} /> },
        ]}
      />
      <Stash start={0} end={st[2]} done={0} />
      <Stash start={st[2]} end={total} done={1} />
    </>
  );
};

const OBox2: React.FC = () => {
  const lens = segLens('o-box2', [3.0]);
  return (
    <>
      <Segs
        segs={[
          { len: lens[0], from: 0.3, render: (r) => <Win R={PR} recT={r} rect={{ x: 40, y: 72, w: 1200, h: 148 }} zoom={1.4} cy={560} /> },
          { len: lens[1], from: 3.95, render: (r) => <Win R={PR} recT={r} rect={PAGE} zoom={PAGE_Z} /> },
        ]}
      />
      <Stash start={0} end={lens[0]} done={1} settled />
      <Stash start={lens[0]} end={lens[0] + lens[1]} done={2} />
    </>
  );
};

const OBox3: React.FC = () => {
  const lens = segLens('o-box3', [2.0]);
  return (
    <>
      <Segs
        segs={[
          { len: lens[0], from: 0.6, render: (r) => <Win R={PO} recT={r} rect={PAGE} zoom={PAGE_Z} /> },
          { len: lens[1], from: 7.2, render: (r) => <Win R={PO} recT={r} rect={PAGE} zoom={PAGE_Z}>{(z) => <Mark b={MISSING()} z={z} at={0.6} />}</Win> },
        ]}
      />
      <Stash start={0} end={lens[0]} done={2} settled />
      <Stash start={lens[0]} end={lens[0] + lens[1]} done={3} />
    </>
  );
};

/** 收尾兩張靜幀：左＝學生搜尋的推薦理由、右＝社長上傳海報後的補填提醒，都高亮同一個「零基礎」 */
const StillCard: React.FC<{ R: Rec; recT: number; rect: Rect; zoom: number; box: Box }> = ({ R, recT, rect, zoom, box }) => {
  const t = useT();
  const k = prog(t, 0, 0.5, springEase);
  return (
    <div style={{ border: `3px solid ${color.borderInk}`, borderRadius: 24, overflow: 'hidden', boxShadow: `8px 8px 0 ${color.borderInk}`, background: color.surface, opacity: k, transform: `scale(${0.85 + 0.15 * k})` }}>
      <Crop R={R} recT={recT} rect={rect} zoom={zoom}>{(z) => <Mark b={box} z={z} at={0.5} />}</Crop>
    </div>
  );
};
const Close: React.FC = () => {
  const t = useT();
  const k = prog(t, 0.2, 0.8, springEase);
  return (
    <AbsoluteFill style={{ ...dotPaper, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 40, paddingBottom: 140 }}>
      <StillCard R={S} recT={10.4} rect={{ x: 20, y: 648, w: 350, h: 50 }} zoom={2.1} box={REASON} />
      <Img src={staticFile('brand/clubar-logo-1024.webp')} style={{ width: 200, height: 200, borderRadius: 44, border: `4px solid ${color.borderInk}`, transform: `scale(${0.6 + 0.4 * k})`, opacity: k }} />
      <StillCard R={PO} recT={7.6} rect={{ x: 122, y: 466, w: 350, h: 44 }} zoom={2.1} box={MISSING()} />
    </AbsoluteFill>
  );
};

/** 學生錄影拍的字幕放右側（大字）；其他拍用下方字幕膠囊 */
const inSide = (s: { start: number }) => s.start >= beatStart('s-now1') && s.start < beatStart('s-compare');
const sideSubs = V6_SUBS.filter(inSide);
const bottomSubs = V6_SUBS.filter((s) => !inSide(s));

const SideSubs: React.FC = () => {
  const t = useT();
  const s = sideSubs.find((x) => t >= x.start && t < x.end);
  if (!s) return null;
  const o = interpolate(t, [s.start, s.start + 0.15, s.end - 0.15, s.end], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div style={{ position: 'absolute', left: 860, width: 960, top: 0, bottom: 0, display: 'flex', alignItems: 'center', opacity: o }}>
      <div
        style={{
          fontFamily, fontWeight: 700, fontSize: 76, lineHeight: 1.4, textWrap: 'balance', color: color.fg, background: color.surface, border: `3px solid ${color.borderInk}`,
          boxShadow: `6px 6px 0 ${color.fg}`, borderRadius: 40, padding: '36px 56px 40px',
        }}
      >
        {hl(s.text)}
      </div>
    </div>
  );
};

const db = (v: number) => 10 ** (v / 20);
const V6Music: React.FC = () => (
  <Audio
    src={staticFile(MUSIC.file)}
    trimBefore={Math.round(MUSIC.offset * FPS)}
    volume={(f) =>
      db(MUSIC.bodyDb) * interpolate(f / FPS, [0, MUSIC.fadeIn, V6_TOTAL - MUSIC.fadeOutSec, V6_TOTAL], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
    }
  />
);

export const V6: React.FC = () => (
  <AbsoluteFill style={dotPaper}>
    <Beat id="open"><Open /></Beat>
    <Beat id="s-who"><PersonTag name="小安" tag={beat('s-who').labels![0]} /></Beat>
    <Beat id="s-before"><ChannelHop at={0} /></Beat>
    <Beat id="s-now1"><SNow1 /></Beat>
    <Beat id="s-ai"><SAi /></Beat>
    <Beat id="s-rsvp"><SRsvp /></Beat>
    <Beat id="s-compare"><CompareCard before="Dcard、IG：不知道哪一社收新手" after={`一句話：找到美術社，${N_SECONDS} 秒報名`} at={0} /></Beat>
    <Beat id="o-who"><PersonTag name="阿哲" tag={beat('o-who').labels![0]} /></Beat>
    <Beat id="o-before">
      <HandoverBox items={beat('o-before').labels![0].split('／')} asks={beat('o-before').labels![1].split('／') as [string, string, string]} done={0} />
    </Beat>
    <Beat id="o-box1"><OBox1 /></Beat>
    <Beat id="o-box2"><OBox2 /></Beat>
    <Beat id="o-box3"><OBox3 /></Beat>
    <Beat id="o-compare">
      <div style={{ position: 'absolute', inset: 0, transform: 'translateY(120px)' }}><CompareCard before="以前：一直問前社長" after="現在：社團自己記得" at={0} /></div>
      <Stash start={0} end={99} done={3} settled />
    </Beat>
    <Beat id="close"><Close /></Beat>
    <Beat id="end"><EndCard url="clubar-kappa.vercel.app" qrSrc="brand/qr-v6.png" /></Beat>
    <Subtitles subs={bottomSubs} />
    <SideSubs />
    <V6Music />
  </AbsoluteFill>
);
