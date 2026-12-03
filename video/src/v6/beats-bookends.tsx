import { PersonTag } from '../components/PersonTag';
import { ChannelHop } from '../components/ChannelHop';
import { EndCard } from '../components/EndCard';
import React from 'react';
import type { BeatOpts } from './shared';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { color, dotPaper } from '../tokens';
import { fontFamily } from '../font';
import { prog, springEase, useT } from '../time';
import { S, PO, Segs, Crop, Mark, Pop, phone, Win, HO, REASON, MISSING, beat, segLens, Rect, Box, Rec } from './shared';

export const Open: React.FC = () => {
  const lens = segLens('open', [1.5, 3.2]);
  const t = useT();
  const b = prog(t, 0.25, 0.75, springEase);
  // S8：第 0 格 Logo 已完整在畫面上，只做輕微呼吸（週期 ≈ 兩拍）
  const breathe = 1 + 0.012 * Math.sin((2 * Math.PI * t) / (2 * 60 / 82));
  return (
    <Segs
      segs={[
        {
          len: lens[0], from: 0,
          render: () => (
            <AbsoluteFill style={{ ...dotPaper, alignItems: 'center', justifyContent: 'center', paddingBottom: 140, fontFamily, color: color.fg }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 56, transform: `scale(${breathe})` }}>
                <Img src={staticFile('brand/clubar-logo-1024.webp')} style={{ width: 320, height: 320, borderRadius: 68, border: `5px solid ${color.borderInk}` }} />
                <div style={{ fontWeight: 700, fontSize: 280, lineHeight: 1 }}>社團聚</div>
              </div>
              <div
                style={{
                  marginTop: 70, padding: '16px 52px', fontWeight: 700, fontSize: 68, background: color.spark, border: `3px solid ${color.borderInk}`, borderRadius: 999,
                  boxShadow: `4px 4px 0 ${color.borderInk}`, opacity: b, transform: `translateY(${(1 - b) * 30}px)`,
                }}
              >
                {beat('open').labels![0]}
              </div>
            </AbsoluteFill>
          ),
        },
        { len: lens[1], from: 10.4, render: (r) => <Pop>{phone(r, undefined, 1.5, 960, 400)}</Pop> },
        {
          len: lens[2], from: 6.5,
          render: (r) => <Pop><Win R={HO} recT={r} rect={{ x: 0, y: 70, w: 1280, h: 520 }} zoom={1.38} url="/clubs/ncu-art/manage" cy={462} cx={960} /></Pop>,
        },
      ]}
    />
  );
};

/** 收尾兩張靜幀：左＝學生搜尋的推薦理由、右＝社長上傳海報後的補填提醒，都高亮同一個「零基礎」 */
export const StillCard: React.FC<{ R: Rec; recT: number; rect: Rect; zoom: number; box: Box }> = ({ R, recT, rect, zoom, box }) => {
  const t = useT();
  const k = prog(t, 0, 0.5, springEase);
  return (
    <div style={{ border: `3px solid ${color.borderInk}`, borderRadius: 24, overflow: 'hidden', boxShadow: `8px 8px 0 ${color.borderInk}`, background: color.surface, opacity: k, transform: `scale(${0.85 + 0.15 * k})` }}>
      <Crop R={R} recT={recT} rect={rect} zoom={zoom}>{(z) => <Mark b={box} z={z} at={0.5} />}</Crop>
    </div>
  );
};
export const Close: React.FC = () => {
  const t = useT();
  const k = prog(t, 0.2, 0.8, springEase);
  // 兩張靜幀放大 3.6 倍、斜角錯開（左上、右下），Logo 在中間
  const at = (left: number, top: number): React.CSSProperties => ({ position: 'absolute', left, top });
  return (
    <AbsoluteFill style={dotPaper}>
      <div style={at(90, 150)}><StillCard R={S} recT={10.4} rect={{ x: 20, y: 648, w: 350, h: 50 }} zoom={3.6} box={REASON} /></div>
      <Img src={staticFile('brand/clubar-logo-1024.webp')} style={{ ...at(860, 400), width: 200, height: 200, borderRadius: 44, border: `4px solid ${color.borderInk}`, transform: `scale(${0.6 + 0.4 * k})`, opacity: k }} />
      <div style={at(570, 660)}><StillCard R={PO} recT={7.6} rect={{ x: 122, y: 466, w: 350, h: 44 }} zoom={3.6} box={MISSING()} /></div>
    </AbsoluteFill>
  );
};

export const SWho: React.FC = () => <PersonTag name="小安" tag={beat('s-who').labels![0]} />;
export const SBefore: React.FC = () => <ChannelHop at={0} />;
export const OWho: React.FC = () => <PersonTag name="阿哲" tag={beat('o-who').labels![0]} />;
export const End: React.FC = () => <EndCard url="clubar-kappa.vercel.app" qrSrc="brand/qr-v6.png" />;

/** 本段各拍的 Beat 設定（cam、overlap），V6.tsx 會套用 */
export const BOOKEND_OPTS: Record<string, BeatOpts> = {};
