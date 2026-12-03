import React from 'react';
import { color } from '../tokens';
import { prog, springEase, useT } from '../time';
import { HB_BIG, hbMarkCenter } from './HandoverBox';

const ROW_CHARS = [5, 5, 8]; // 三個問題的字數（72px 全形字）；氣泡從問題尾端射向畫面外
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
          const x0 = HB_BIG.x + 36 + 112 + 28 + 72 * ROW_CHARS[i] + 70, y0 = c.y;
          const k = prog(u, 0.12, FLIGHT, (x) => x * x * x); // 先慢後快，像被丟出去
          const grow = prog(u, 0, 0.2, springEase);
          // 安全區 x 80–1840、y 80–1000：起點往左收，往右上飛到 x≤1740 就淡出（「飛向畫面外」改成「淡出」）
          const sx = Math.min(x0, 1772); // 第三列問題字尾到 1714，氣泡不能壓字
          const x = sx + k * (Math.max(sx, 1740) - sx), y = y0 - k * Math.min(240 + i * 50, y0 - 140);
          return (
            <div key={`${i}-${j}`} style={{ position: 'absolute', left: x - 55, top: y - 39, width: 110, height: 78, opacity: 1 - prog(k, 0.55, 1), transform: `scale(${grow}) rotate(${-10 * k}deg)` }}>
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
