import React from 'react';
import { StampWall } from '../components/StampWall';
import { PeelReveal } from '../components/PeelReveal';
import { useT } from '../time';
import { R1, R1_EVENTS } from './r1';
import { CUT } from '../timeline';

const c0 = R1_EVENTS.card0;

/** 第一幕 0–20 秒（119 張貼紙）＋ 20–21 撕章轉場 */
export const Act1: React.FC = () => {
  const t = useT();
  return (
    <>
      {t < 21 && <StampWall />}
      <PeelReveal
        times={{ rise: CUT.recede, curl: CUT.curl, flip: CUT.peel, out: CUT.peelOut, end: CUT.peelEnd }}
        // 背面：結果出現、捲動停穩後那一格（streamResult + 3 秒）的創遊社第一張卡
        back={{ ...R1, recT: R1_EVENTS.streamResult + 3, cx: c0.x + c0.width / 2, cy: c0.y + c0.height / 2, zoom: 1.1 }}
      />
    </>
  );
};
