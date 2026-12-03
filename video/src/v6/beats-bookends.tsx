import { PersonTag, PROP_AT } from '../components/PersonTag';
import { ChannelHop, FloatTiles, STOP, hopLand } from '../components/ChannelHop';
import { EndCard, END_T } from '../components/EndCard';
import { BookendGrad } from '../components/BookendGrad';
import { BookendWhip } from '../components/BookendWhip';
import React from 'react';
import type { BeatOpts } from './shared';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { color } from '../tokens';
import { fontFamily, display } from '../font';
import { MUSIC, onBeat } from '../timeline';
import { minHold } from '../subtitle-rules';
import { prog, springEase } from '../time';
import { BEATS, beatStart } from './copy';
import { S, PO, Segs, Crop, Mark, phone, Win, HO, REASON, MISSING, PAGE, PAGE_Z, zv, ev, beat, segLens, visStart, visEnd, useBeatT, Rect, Box, Rec } from './shared';

/** 開場時間常數（拍內秒數），音效表共用 */
const OPEN_ZOOM = 2; // F6：手機錄影改成上半部特寫（字高 ≥24px），整排標籤完整入鏡

export const Open: React.FC = () => {
  const lens = segLens('open', [1.8, 3.4]);
  const t = useBeatT();
  const role = ev(HO, 'roleBadge');
  // 第 0 格（縮圖）：Logo＋社團聚＋標語＋一張美術社真作品，全部已在畫面上；只做輕微呼吸
  const breathe = 1 + 0.012 * Math.sin((2 * Math.PI * t) / (2 * 60 / 82));
  return (
    <Segs
      segs={[
        {
          len: lens[0], from: 0,
          render: () => (
            <AbsoluteFill style={{ fontFamily, color: color.fg }}>
              <div style={{ position: 'absolute', left: 170, top: 250, transform: `scale(${breathe})`, transformOrigin: '0 50%' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 44 }}>
                  <Img src={staticFile('brand/clubar-logo-1024.webp')} style={{ width: 230, height: 230, borderRadius: 52, boxShadow: `6px 6px 0 ${color.borderInk}`, transform: 'rotate(-2deg)' }} />
                  <div style={{ ...display, fontSize: 210, lineHeight: 1 }}>社團聚</div>
                </div>
                <div style={{ display: 'inline-block', marginTop: 56, padding: '12px 40px', fontWeight: 700, fontSize: 52, background: color.fg, color: color.spark, borderRadius: 999, transform: 'rotate(-1.5deg)' }}>
                  {beat('open').labels![0]}
                </div>
              </div>
              {/* 美術社真作品（原比例 1414×2000，不裁切），−3° 貼紙 */}
              <div style={{ position: 'absolute', left: 1330, top: 200, padding: 14, background: color.surface, border: `3px solid ${color.borderInk}`, borderRadius: 20, boxShadow: `8px 8px 0 ${color.borderInk}`, transform: 'rotate(-3deg)' }}>
                <Img src={staticFile('stills/art-calendar-poster.jpg')} style={{ display: 'block', width: 380, height: 380 * 2000 / 1414, borderRadius: 8 }} />
              </div>
            </AbsoluteFill>
          ),
        },
        // 鏡頭一：手機上半部特寫，往上滑過一張作品卡（錄影裡真實的捲動）
        {
          len: lens[1], from: 7.9,
          render: (r) => (
            <BookendWhip id="bk-whip-a" len={lens[1]}>
              <div style={{ position: 'absolute', left: 960 - 195 * OPEN_ZOOM - 17, top: 96, padding: 14, background: color.fg, borderRadius: 48, boxShadow: `8px 8px 0 ${color.borderInk}` }}>
                <div style={{ borderRadius: 36, overflow: 'hidden' }}>
                  <Crop R={S} recT={r} rect={{ x: 0, y: 0, w: 390, h: 360 }} zoom={OPEN_ZOOM} />
                </div>
              </div>
            </BookendWhip>
          ),
        },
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

/** 收尾（F9）：只留 Logo＋大標，AI 截圖全部拿掉，單一焦點 */
const CLOSE_LAND = 0.25;
export const Close: React.FC = () => {
  const t = useBeatT();
  const k = prog(t, 0.05, 0.4, springEase);
  return (
    <AbsoluteFill>
      <Img src={staticFile('brand/clubar-logo-1024.webp')} style={{ position: 'absolute', left: 840, top: 170, width: 240, height: 240, borderRadius: 52, boxShadow: `6px 6px 0 ${color.borderInk}`, transform: `translateY(${Math.sin(t * 2.4) * 10}px) rotate(${-2 + 1.5 * Math.sin(t * 1.7)}deg) scale(${Math.max(0, k)})`, opacity: Math.min(1, k * 2) }} />
      <div style={{ ...display, position: 'absolute', left: 0, right: 0, top: 500, textAlign: 'center', fontSize: 144, color: color.fg, opacity: Math.min(1, k * 2), transform: `translateY(${(1 - k) * 30}px) scale(${1 + 0.02 * Math.max(0, t - 0.4)})` }}>{beat('close').lines[0]}</div>
    </AbsoluteFill>
  );
};

/** 副標第二句出現的時間（相對該拍吸附起點的秒數） */
const line2At = (id: string) => beatStart(id) + minHold(BEATS.find((b) => b.id === id)!.lines[0]) - visStart(id);

export const SWho: React.FC = () => (
  <>
    <PersonTag name="小安" tag={beat('s-who').labels![0]} prop="sketch" />
    <FloatTiles at={line2At('s-who')} />
  </>
);
export const SBefore: React.FC = () => <ChannelHop id="s-before" />;
export const OWho: React.FC = () => {
  const l2 = line2At('o-who');
  return (
    <>
      <PersonTag name="阿哲" tag={beat('o-who').labels![0]} prop="key" />
      <BookendGrad at={1.2} stamp={l2 + 0.15} leave={l2 + 1.1} />
    </>
  );
};
const END_URL = 'clubar-kappa.vercel.app';
export const End: React.FC = () => {
  const vs = visStart('end');
  return <EndCard url={END_URL} qrSrc="brand/qr-v6.png" dur={visEnd('end') - vs} />;
};

/** 本段各拍的 Beat 設定（cam、overlap），V6.tsx 會套用 */
export const BOOKEND_OPTS: Record<string, BeatOpts> = {
  's-who': { overlap: 0.25 },
  's-before': { overlap: 0.3, note: false },
  'o-who': { overlap: 0.25 },
  'close': { overlap: 0.25 },
  'end': { overlap: 0.25 },
};

/** 音效對位表：本段每個值得配音的事件（影片絕對秒數），由上面的動畫常數推得 */
const PERIOD = 60 / MUSIC.bpm;
const hopTabs = () => {
  const vs = visStart('s-before'), out: number[] = [];
  for (let k = onBeat(vs); k < vs + STOP; k += PERIOD) out.push(+k.toFixed(3));
  return out;
};
const openLens = segLens('open', [1.8, 3.4]);
const sBefore = visStart('s-before'), oWho = visStart('o-who'), endS = visStart('end');
const oL2 = line2At('o-who');
export const BOOKEND_SFX: { t: number; kind: string; pan?: number; dur?: number; n?: number }[] = [
  { t: 0, kind: 'logo' },
  { t: 0, kind: 'tagline' },
  { t: openLens[0], kind: 'whip' },
  { t: openLens[0] + openLens[1] - 0.125, kind: 'whip' },
  { t: visStart('s-who'), kind: 'person', pan: -0.3 },
  { t: visStart('s-who') + PROP_AT, kind: 'prop', pan: -0.4 },
  { t: visStart('s-who') + line2At('s-who'), kind: 'pop', pan: 0.4 },
  { t: sBefore, kind: 'scroll', dur: STOP },
  ...hopTabs().map((t, i) => ({ t, kind: 'tab', pan: i % 2 ? 0.3 : -0.3 })),
  { t: sBefore + STOP, kind: 'land' }, // 119 落地
  { t: sBefore + hopLand(sBefore), kind: 'stamp' }, // 0 個
  { t: oWho, kind: 'person', pan: -0.3 },
  { t: oWho + PROP_AT, kind: 'prop', pan: -0.4 },
  { t: oWho + 1.2, kind: 'pop', pan: 0.4 }, // 前社長滑入
  { t: oWho + oL2 + 0.15 + 0.28, kind: 'stamp', pan: 0.4 }, // 學士帽蓋下
  { t: visStart('close') + CLOSE_LAND, kind: 'title' },
  { t: endS + END_T.qr, kind: 'pop', pan: -0.4 },
  { t: endS + END_T.logo, kind: 'logo', pan: 0.3 },
  { t: endS + END_T.typeFrom, kind: 'type', dur: END_T.typeTo - END_T.typeFrom, n: END_URL.length, pan: 0.3 },
  { t: endS + END_T.team, kind: 'pop', pan: 0.3 },
];
