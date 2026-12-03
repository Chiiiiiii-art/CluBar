import { PersonTag } from '../components/PersonTag';
import { ChannelHop, FloatTiles } from '../components/ChannelHop';
import { EndCard } from '../components/EndCard';
import { BookendGrad } from '../components/BookendGrad';
import { BookendWhip } from '../components/BookendWhip';
import React from 'react';
import type { BeatOpts } from './shared';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { color } from '../tokens';
import { fontFamily } from '../font';
import { MUSIC, onBeat } from '../timeline';
import { minHold } from '../subtitle-rules';
import { inOut, outSoft, prog, springEase } from '../time';
import { BEATS, beatStart } from './copy';
import { S, PO, Segs, Crop, Mark, phone, Win, HO, REASON, MISSING, PAGE, PAGE_Z, zv, ev, beat, segLens, visStart, visEnd, useBeatT, Rect, Box, Rec } from './shared';

export const Open: React.FC = () => {
  const lens = segLens('open', [1.5, 3.2]);
  const t = useBeatT();
  const role = ev(HO, 'roleBadge');
  // B1 標籤：0.6 秒落下、1.3 秒前收起，把位置讓給字幕 tagline
  const drop = prog(t, 0.6, 0.95, springEase);
  const clear = prog(t, 1.12, 1.3);
  // S8：第 0 格 Logo 已完整在畫面上，只做輕微呼吸（週期 ≈ 兩拍）
  const breathe = 1 + 0.012 * Math.sin((2 * Math.PI * t) / (2 * 60 / 82));
  return (
    <Segs
      segs={[
        {
          len: lens[0], from: 0,
          render: () => (
            <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', paddingBottom: 140, fontFamily, color: color.fg }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 56, transform: `scale(${breathe})` }}>
                <Img src={staticFile('brand/clubar-logo-1024.webp')} style={{ width: 320, height: 320, borderRadius: 68, border: `5px solid ${color.borderInk}` }} />
                <div style={{ fontWeight: 700, fontSize: 280, lineHeight: 1 }}>社團聚</div>
              </div>
              <div
                style={{
                  marginTop: 70, padding: '16px 52px', fontWeight: 700, fontSize: 68, background: color.spark, border: `3px solid ${color.borderInk}`, borderRadius: 999,
                  boxShadow: `4px 4px 0 ${color.borderInk}`, opacity: Math.min(1, drop) * (1 - clear), transform: `translateY(${(1 - drop) * -120 - clear * 40}px)`,
                }}
              >
                {beat('open').labels![0]}
              </div>
            </AbsoluteFill>
          ),
        },
        // 鏡頭一：手機往上滑過一張作品卡（錄影裡真實的捲動）
        { len: lens[1], from: 8.9, render: (r) => <BookendWhip id="bk-whip-a" len={lens[1]} enter={false}>{phone(r, undefined, 1.5, 960, 400)}</BookendWhip> },
        // 鏡頭二：管理頁推到「你的權限：社長」（頁首含帳號名，一律裁掉）
        {
          len: lens[2], from: 5.4,
          render: (r) => (
            <BookendWhip id="bk-whip-b" len={lens[2]} exit={false}>
              <Win R={HO} recT={r} rect={PAGE} zoom={PAGE_Z} url="/clubs/ncu-art/manage" cx={960} cy={500} to={zv(345, 235)} push={[0.2, 0.8]} overlay={(z) => <Mark b={{ x: 207, y: role.y, width: 114, height: role.height }} z={z} at={0.7} />} />
            </BookendWhip>
          ),
        },
      ]}
    />
  );
};

/** 收尾兩張靜幀：左＝學生搜尋的推薦理由、右＝社長上傳海報後的補填提醒，都高亮同一個「零基礎」。從 from 方向沿拍點滑入。 */
const ZOOM = 3.6;
const StillCard: React.FC<{ R: Rec; recT: number; rect: Rect; box: Box; left: number; top: number; fromX: number | null; land: number }> = ({ R, recT, rect, box, left, top, fromX, land }) => {
  const t = useBeatT();
  const k = fromX === null ? prog(t, -0.25, 0.25, outSoft) : prog(t, land - 0.45, land, outSoft);
  const x = left + (fromX === null ? 0 : (1 - k) * (fromX - left)) + prog(t, land, land + 3, inOut) * (fromX === null ? 24 : -24);
  return (
    <div style={{ position: 'absolute', left: x, top, border: `3px solid ${color.borderInk}`, borderRadius: 24, overflow: 'hidden', boxShadow: `8px 8px 0 ${color.borderInk}`, background: color.surface, ...(fromX === null ? { opacity: k, transform: `scale(${0.92 + 0.08 * k})` } : {}) }}>
      <Crop R={R} recT={recT} rect={rect} zoom={ZOOM}>{(z) => <Mark b={box} z={z} at={land + 0.1} />}</Crop>
    </div>
  );
};
const hlCenter = (b: Box, r: Rect, left: number, top: number) => ({ x: left + 3 + (b.x + b.width / 2 - r.x) * ZOOM, y: top + 3 + (b.y + b.height / 2 - r.y) * ZOOM });

export const Close: React.FC = () => {
  const t = useBeatT();
  const vs = visStart('close');
  const landA = 0.1, landB = onBeat(vs + 0.4) - vs;
  const lineAt = landB + 0.4, lineDur = 1.0;
  const p = prog(t, lineAt, lineAt + lineDur, inOut);
  const k = prog(t, lineAt + lineDur / 2, lineAt + lineDur / 2 + 0.5, springEase); // 線接到 Logo 時彈出
  const rA: Rect = { x: 20, y: 648, w: 350, h: 50 }, rB: Rect = { x: 122, y: 466, w: 350, h: 44 };
  const bA = REASON, bB = MISSING();
  const A = hlCenter(bA, rA, 90, 150), B = hlCenter(bB, rB, 570, 660), L = { x: 960, y: 500 };
  const len1 = Math.hypot(L.x - A.x, L.y - A.y), len2 = Math.hypot(B.x - L.x, B.y - L.y);
  const drawn = p * (len1 + len2);
  const PERIOD = 60 / MUSIC.bpm;
  const ph = ((((vs + t + MUSIC.offset - MUSIC.firstBeat) / PERIOD) % 1) + 1) % 1; // 拍內相位，連線後每拍從 Logo 擴一圈
  const ring = t > lineAt + lineDur / 2 ? ph : 1;
  return (
    <AbsoluteFill>
      <svg width={1920} height={1080} style={{ position: 'absolute', left: 0, top: 0 }}>
        {drawn > 2 && <polyline points={`${A.x},${A.y} ${L.x},${L.y} ${B.x},${B.y}`} fill="none" stroke={color.fg} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${drawn} 99999`} />}
        <circle cx={L.x} cy={L.y} r={110 + 280 * ring} fill="none" stroke={color.fg} strokeWidth={5} opacity={(1 - ring) * 0.5} />
      </svg>
      <StillCard R={S} recT={10.4} rect={rA} box={bA} left={90} top={150} fromX={null} land={landA} />
      <StillCard R={PO} recT={7.6} rect={rB} box={bB} left={570} top={660} fromX={1950} land={landB} />
      <Img src={staticFile('brand/clubar-logo-1024.webp')} style={{ position: 'absolute', left: L.x - 100, top: L.y - 100, width: 200, height: 200, borderRadius: 44, border: `4px solid ${color.borderInk}`, transform: `scale(${Math.max(0, k)})`, opacity: Math.min(1, k * 2) }} />
    </AbsoluteFill>
  );
};

/** 副標第二句出現的時間（相對該拍吸附起點的秒數） */
const line2At = (id: string) => beatStart(id) + minHold(BEATS.find((b) => b.id === id)!.lines[0]) - visStart(id);

export const SWho: React.FC = () => (
  <>
    <PersonTag name="小安" tag={beat('s-who').labels![0]} />
    <FloatTiles at={line2At('s-who')} />
  </>
);
export const SBefore: React.FC = () => <ChannelHop id="s-before" />;
export const OWho: React.FC = () => {
  const l2 = line2At('o-who');
  return (
    <>
      <PersonTag name="阿哲" tag={beat('o-who').labels![0]} />
      <BookendGrad at={1.2} stamp={l2 + 0.15} leave={l2 + 1.1} />
    </>
  );
};
export const End: React.FC = () => {
  const vs = visStart('end');
  return <EndCard url="clubar-kappa.vercel.app" qrSrc="brand/qr-v6.png" dur={visEnd('end') - vs} chipAt={onBeat(vs + 0.8) - vs} />;
};

/** 本段各拍的 Beat 設定（cam、overlap），V6.tsx 會套用 */
export const BOOKEND_OPTS: Record<string, BeatOpts> = {
  's-who': { overlap: 0.25 },
  's-before': { overlap: 0.3, note: false },
  'o-who': { overlap: 0.25 },
  'close': { overlap: 0.25 },
  'end': { overlap: 0.25 },
};
