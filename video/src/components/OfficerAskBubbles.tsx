import React from 'react';
import { color } from '../tokens';
import { prog, springEase, useT } from '../time';
import { HB_BIG, hbMarkCenter } from './HandoverBox';

const ROW_CHARS = [5, 5, 8]; // 三個問題的字數（56px 全形字）；氣泡從問題尾端射向畫面外
const FLIGHT = 0.75;

/**
 * o-before：每個「？」射出一個小對話氣泡（只有形狀＋三個點，沒有字）飛向畫面外的「前社長」。
 * fires[i]＝第 i 個問號射出的時間（拍內秒數），同一組給 HandoverBox 讓問號跟著彈一下。於 Sequence 內使用。
 */
export const OfficerAskBubbles: React.FC<{ fires: number[][] }> = ({ fires }) => {
  const t = useT();
  return (
    <>
      {fires.flatMap((list, i) =>
        list.map((at, j) => {
          const u = t - at;
          if (u < 0 || u > FLIGHT + 0.1) return null;
          const c = hbMarkCenter(i);
          const x0 = HB_BIG.x + 36 + 112 + 28 + 56 * ROW_CHARS[i] + 70, y0 = c.y;
          const k = prog(u, 0.12, FLIGHT, (x) => x * x * x); // 先慢後快，像被丟出去
          const grow = prog(u, 0, 0.2, springEase);
          const x = x0 + k * (2160 - x0), y = y0 - k * (240 + i * 50);
          return (
            <div key={`${i}-${j}`} style={{ position: 'absolute', left: x - 55, top: y - 39, width: 110, height: 78, transform: `scale(${grow}) rotate(${-10 * k}deg)` }}>
              <div style={{ position: 'absolute', left: 14, bottom: -14, width: 28, height: 28, background: color.surface, border: `3px solid ${color.borderInk}`, borderTop: 'none', borderRight: 'none', transform: 'rotate(-30deg) skewX(20deg)' }} />
              <div
                style={{
                  position: 'absolute', inset: 0, background: color.surface, border: `3px solid ${color.borderInk}`, borderRadius: 30, boxShadow: `4px 4px 0 ${color.borderInk}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9,
                }}
              >
                {[0, 1, 2].map((d) => (
                  <div key={d} style={{ width: 11, height: 11, borderRadius: 999, background: color.fg }} />
                ))}
              </div>
            </div>
          );
        }),
      )}
    </>
  );
};
