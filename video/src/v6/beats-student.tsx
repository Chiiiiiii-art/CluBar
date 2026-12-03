import React from 'react';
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
