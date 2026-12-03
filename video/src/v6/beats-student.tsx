import { interpolate } from 'remotion';
import { color } from '../tokens';
import { fontFamily } from '../font';
import { useT } from '../time';
import { CompareCard } from '../components/CompareCard';
import { V6_SUBS, beatStart } from './copy';
import { N_SECONDS, hl } from './shared';
import React from 'react';
import type { BeatOpts } from './shared';
import { S, Segs, phone, Mark, Magnifier, TapRing, sm, REASON, segLens, visStart, visEnd } from './shared';

export const SNow1: React.FC = () => (
  <Segs segs={[{ len: visEnd('s-now1') - visStart('s-now1'), from: 0.7, render: (r) => phone(r) }]} />
);

export const SAi: React.FC = () => {
  const lens = segLens('s-ai', [3.4]);
  const post = sm.postBeginner.phraseBox!;
  return (
    <Segs
      segs={[
        {
          len: lens[0], from: 10.1,
          render: (r) => (
            <>
              {phone(r, (z) => <Mark b={REASON} z={z} at={0.6} />)}
              <Magnifier R={S} recT={r} rect={{ x: 24, y: 648, w: 342, h: 52 }} zoom={2.6} box={REASON} at={0.7} />
            </>
          ),
        },
        {
          len: lens[1], from: 17.1,
          render: (r) => (
            <>
              {phone(r, (z) => <Mark b={post} z={z} at={0.4} />)}
              <Magnifier R={S} recT={r} rect={{ x: 8, y: 350, w: 308, h: 32 }} zoom={3} box={post} at={0.5} />
            </>
          ),
        },
      ]}
    />
  );
};

/** 活動頁：先停在資訊區（時間／地點／費用＋參加條件，高亮「零基礎可」＋放大鏡），再按「卡位」，切到「已卡位」 */
export const SRsvp: React.FC = () => {
  const lens = segLens('s-rsvp', [2.8, 3.7]);
  const tag = sm.beginnerTag.box;
  const tagRect = { x: 30, y: 290, w: 300, h: 48 };
  return (
    <Segs
      segs={[
        {
          len: lens[0], from: 26.5,
          // 錄影在 28.5 秒左右開始往下捲，資訊區只用到 28.2 秒，之後定格
          render: (r0) => {
            const r = Math.min(r0, 28.2);
            return (
            <>
              {phone(r, (z) => <Mark b={tag} z={z} at={0.4} pad={3} />)}
              <Magnifier R={S} recT={r} rect={tagRect} zoom={3} box={tag} at={0.5} pad={3} />
            </>
            );
          },
        },
        {
          len: lens[1], from: 28.2,
          render: () => {
            const r = 28.2;
            return (
            <>
              {phone(r, (z) => (<><Mark b={tag} z={z} at={-1} pad={3} /><TapRing x={336} y={806} z={z} at={0.15} /></>))}
              <Magnifier R={S} recT={r} rect={tagRect} zoom={3} box={tag} at={-1} pad={3} />
            </>
            );
          },
        },
        { len: lens[2], from: 34.5, render: (r) => phone(r) },
      ]}
    />
  );
};

export const SCompare: React.FC = () => <CompareCard before="Dcard、IG：不知道哪一社收新手" after={`一句話：找到美術社，${N_SECONDS} 秒報名`} at={0} />;

/** 學生錄影拍的字幕放右側（大字）；其他拍用下方字幕膠囊 */
export const inSide = (s: { start: number }) => s.start >= beatStart('s-now1') && s.start < beatStart('s-compare');
const sideSubs = V6_SUBS.filter(inSide);

export const SideSubs: React.FC = () => {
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


/** 本段各拍的 Beat 設定（cam、overlap），V6.tsx 會套用 */
export const STUDENT_OPTS: Record<string, BeatOpts> = {};
