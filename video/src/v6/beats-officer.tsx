import { HandoverBox } from '../components/HandoverBox';
import { CompareCard } from '../components/CompareCard';
import React from 'react';
import type { BeatOpts } from './shared';
import { color } from '../tokens';
import { HO, PR, PO, Segs, Win, Mark, Stash, beat, ev, MISSING, PAGE, PAGE_Z, zr, zv, segLens, starts } from './shared';

export const OBox1: React.FC = () => {
  const lens = segLens('o-box1', [1.8, 2.5, 4.5]);
  const st = starts(lens);
  const total = lens.reduce((a, b) => a + b, 0);
  const role = ev(HO, 'roleBadge');
  const manage = '/clubs/ncu-art/manage';
  return (
    <>
      <Segs
        segs={[
          // 邀請卡文字寫著前社長的「攝影社副社」（到 x≈456 為止），所以只放大 x ≥ 485 的右半邊
          { len: lens[0], from: 1.2, render: (r) => <Win R={HO} recT={r} rect={zr(828, 235)} zoom={2} url="/me" /> },
          { len: lens[1], from: 3.8, render: (r) => <Win R={HO} recT={r} rect={zr(395, 235)} zoom={2} url="/me" /> },
          {
            len: lens[2], from: 5.4,
            // 「你的權限：社長」只框這七個字（錄影標記的方框含前面的校名）；放大到 2 倍
            render: (r) => (
              <Win R={HO} recT={r} rect={PAGE} zoom={PAGE_Z} url={manage} to={zv(345, 235)} push={[0.35, 1.0]} overlay={(z) => <Mark b={{ x: 207, y: role.y, width: 114, height: role.height }} z={z} at={0.6} />} />
            ),
          },
          { len: lens[3], from: 8.6, render: (r) => <Win R={HO} recT={r} rect={PAGE} zoom={PAGE_Z} url={manage} to={zv(400, 300)} push={[0.3, 0.9]} /> },
        ]}
      />
      <Stash start={0} end={st[2] + 0.6} done={0} />
      <Stash start={st[2] + 0.6} end={total} done={1} />
    </>
  );
};

export const OBox2: React.FC = () => {
  const lens = segLens('o-box2', [2.0]);
  return (
    <>
      <Segs
        segs={[
          // 首頁只留提示條：頁首（帳號名）與條下方（其他社團卡片）用底色蓋住，條放大到 2 倍
          {
            len: lens[0], from: 0.3,
            render: (r) => (
              <Win
                R={PR} recT={r} rect={{ x: 400 - 305, y: 115 - 145.5, w: 610, h: 291 }} zoom={2.2} url="/"
                overlay={() => (
                  <>
                    <div style={{ position: 'absolute', left: 0, top: -100, width: 1280, height: 184, background: color.canvas }} />
                    <div style={{ position: 'absolute', left: 0, top: 142, width: 1280, height: 800, background: color.canvas }} />
                  </>
                )}
              />
            ),
          },
          { len: lens[1], from: 3.95, render: (r) => <Win R={PR} recT={r} rect={PAGE} zoom={PAGE_Z} url="/clubs/ncu-art/manage" to={zv(420, 300)} push={[0.35, 1.0]} /> },
        ]}
      />
      <Stash start={0} end={lens[0] + 0.5} done={1} settled />
      <Stash start={lens[0] + 0.5} end={lens[0] + lens[1]} done={2} />
    </>
  );
};

export const OBox3: React.FC = () => {
  const lens = segLens('o-box3', [2.0]);
  const manage = '/clubs/ncu-art/manage';
  return (
    <>
      <Segs
        segs={[
          { len: lens[0], from: 0.6, render: (r) => <Win R={PO} recT={r} rect={PAGE} zoom={PAGE_Z} url={manage} to={zv(400, 330)} push={[0.2, 0.8]} /> },
          {
            len: lens[1], from: 7.2,
            render: (r) => <Win R={PO} recT={r} rect={zr(400, 330)} zoom={2} url={manage} to={zv(400, 440)} push={[0.2, 0.8]} overlay={(z) => <Mark b={MISSING()} z={z} at={0.6} />} />,
          },
        ]}
      />
      <Stash start={0} end={lens[0] + 0.6} done={2} settled />
      <Stash start={lens[0] + 0.6} end={lens[0] + lens[1]} done={3} />
    </>
  );
};

export const OBefore: React.FC = () => (
  <HandoverBox items={beat('o-before').labels![0].split('／')} asks={beat('o-before').labels![1].split('／') as [string, string, string]} done={0} />
);

export const OCompare: React.FC = () => (
  <>
    <div style={{ position: 'absolute', inset: 0, transform: 'translateY(120px)' }}><CompareCard before="以前：一直問前社長" after="現在：社團自己記得" at={0} /></div>
    <Stash start={0} end={99} done={3} settled />
  </>
);

/** 本段各拍的 Beat 設定（cam、overlap），V6.tsx 會套用 */
export const OFFICER_OPTS: Record<string, BeatOpts> = {};
