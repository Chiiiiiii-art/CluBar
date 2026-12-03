import { PersonTag } from '../components/PersonTag';
import { ChannelHop, FloatTiles } from '../components/ChannelHop';
import { EndCard } from '../components/EndCard';
import { BookendGrad } from '../components/BookendGrad';
import { BookendWhip } from '../components/BookendWhip';
import React from 'react';
import type { BeatOpts } from './shared';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { color } from '../tokens';
import { fontFamily, display } from '../font';
import { onBeat } from '../timeline';
import { minHold } from '../subtitle-rules';
import { prog, springEase } from '../time';
import { BEATS, beatStart } from './copy';
import { S, PO, Segs, Crop, Mark, phone, Win, HO, REASON, MISSING, PAGE, PAGE_Z, zv, ev, beat, segLens, visStart, visEnd, useBeatT, Rect, Box, Rec } from './shared';

export const Open: React.FC = () => {
  const lens = segLens('open', [1.8, 3.4]);
  const t = useBeatT();
  const role = ev(HO, 'roleBadge');
  // 標籤 0.15 秒落下、停到第一段結束（≈1.8 秒），可讀 ≥1.6 秒
  const drop = prog(t, 0.15, 0.5, springEase);
  // S8：第 0 格 Logo 已完整在畫面上，只做輕微呼吸（週期 ≈ 兩拍）
  const breathe = 1 + 0.012 * Math.sin((2 * Math.PI * t) / (2 * 60 / 82));
  return (
    <Segs
      segs={[
        {
          len: lens[0], from: 0,
          render: () => (
            <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', fontFamily, color: color.fg }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 56, transform: `scale(${breathe})` }}>
                <Img src={staticFile('brand/clubar-logo-1024.webp')} style={{ width: 320, height: 320, borderRadius: 68, boxShadow: `6px 6px 0 ${color.borderInk}`, transform: 'rotate(-2deg)' }} />
                <div style={{ ...display, fontSize: 280, lineHeight: 1 }}>社團聚</div>
              </div>
              <div
                style={{
                  position: 'absolute', top: 744, padding: '12px 44px', fontWeight: 700, fontSize: 56, background: color.fg, color: color.spark, borderRadius: 999,
                  opacity: Math.min(1, drop), transform: `translateY(${(1 - drop) * -80}px)`,
                }}
              >
                {beat('open').labels![0]}
              </div>
            </AbsoluteFill>
          ),
        },
        // 鏡頭一：手機往上滑過一張作品卡（錄影裡真實的捲動）
        { len: lens[1], from: 8.9, render: (r) => <BookendWhip id="bk-whip-a" len={lens[1]} enter={false}>{phone(r, undefined, 1.2, 960, 270)}</BookendWhip> },
        // 鏡頭二：管理頁推到「你的權限：社長」（頁首含帳號名，一律裁掉）
        {
          len: lens[2], from: 5.4,
          render: (r) => (
            <BookendWhip id="bk-whip-b" len={lens[2]} exit={false}>
              <Win R={HO} recT={r} rect={PAGE} zoom={PAGE_Z} url="/clubs/ncu-art/manage" cx={960} cy={432} to={zv(345, 235)} push={[0.2, 0.8]} overlay={(z) => <Mark b={{ x: 207, y: role.y, width: 114, height: role.height }} z={z} at={0.7} />} />
            </BookendWhip>
          ),
        },
      ]}
    />
  );
};

/** 收尾兩張錄影裁切，縮成貼紙（0.6×）斜貼在標題左右後方，各自 220ms 啪一下貼上。 */
const ZOOM = 3.6, STK = 0.6;
const Sticker: React.FC<{ R: Rec; recT: number; rect: Rect; box: Box; cx: number; cy: number; rot: number; land: number }> = ({ R, recT, rect, box, cx, cy, rot, land }) => {
  const t = useBeatT();
  const k = prog(t, land, land + 0.22, springEase);
  return (
    <div style={{ position: 'absolute', left: cx, top: cy, transform: `translate(-50%, -50%) rotate(${rot}deg) scale(${STK * (1.3 - 0.3 * k)})`, opacity: Math.min(1, k * 3), border: `3px solid ${color.borderInk}`, borderRadius: 24, overflow: 'hidden', boxShadow: `8px 8px 0 ${color.borderInk}`, background: color.surface }}>
      <Crop R={R} recT={recT} rect={rect} zoom={ZOOM}>{(z) => <Mark b={box} z={z} at={land + 0.1} />}</Crop>
    </div>
  );
};

export const Close: React.FC = () => {
  const t = useBeatT();
  const vs = visStart('close');
  const landA = 0.1, landB = onBeat(vs + 0.4) - vs;
  const rA: Rect = { x: 20, y: 648, w: 350, h: 50 }, rB: Rect = { x: 122, y: 466, w: 350, h: 44 };
  const k = prog(t, 0.05, 0.4, springEase);
  return (
    <AbsoluteFill>
      <Sticker R={S} recT={10.4} rect={rA} box={REASON} cx={470} cy={470} rot={-2.5} land={landA} />
      <Sticker R={PO} recT={7.6} rect={rB} box={MISSING()} cx={1445} cy={665} rot={2} land={landB} />
      <Img src={staticFile('brand/clubar-logo-1024.webp')} style={{ position: 'absolute', left: 860, top: 250, width: 200, height: 200, borderRadius: 44, boxShadow: `6px 6px 0 ${color.borderInk}`, transform: `rotate(-2deg) scale(${Math.max(0, k)})`, opacity: Math.min(1, k * 2) }} />
      <div style={{ ...display, position: 'absolute', left: 0, right: 0, top: 560 - 72, textAlign: 'center', fontSize: 128, color: color.fg, opacity: Math.min(1, k * 2), transform: `translateY(${(1 - k) * 30}px)` }}>{beat('close').lines[0]}</div>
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
