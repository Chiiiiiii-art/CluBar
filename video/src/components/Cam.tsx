import React from 'react';
import { Easing, getInputProps, interpolate } from 'remotion';

/** 驗收用：--props='{"check":true}' 關掉慢推與質感，review.py 才量得到「內容」是否定格 */
export const CHECK = (getInputProps() as { check?: boolean }).check === true;
import { useT } from '../time';

/** 攝影機用 bezier（motion-design §2：鏡頭不用 spring） */
export const camEase = Easing.bezier(0.65, 0, 0.35, 1);

/** 關鍵時刻的推近：at＝拍內秒數（吸附起點算 0），to＝推到的倍率（疊在慢推之上），dur 預設 0.4 秒；之後停住直到下一個 punch */
export type Punch = { at: number; to: number; dur?: number };
export type CamOpts = { from?: number; to?: number; punch?: Punch[]; origin?: string };

/** S1 鏡頭層：整個 Sequence 期間從 from 慢推到 to；dur＝Sequence 總秒數，ov＝提前量（overlap），讓 punch 的 at 仍以吸附起點為 0 */
export const Cam: React.FC<CamOpts & { dur: number; ov?: number; children: React.ReactNode }> = ({ dur, ov = 0, from = 1, to = 1.04, punch = [], origin = '50% 50%', children }) => {
  const t = useT();
  const base = interpolate(t, [0, dur], [from, to], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: camEase }) ** (CHECK ? 0 : 1);
  let extra = 1;
  for (const p of punch) {
    const d = p.dur ?? 0.4;
    extra = interpolate(t - ov, [p.at, p.at + d], [extra, p.to], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: camEase });
  }
  return <div style={{ position: 'absolute', inset: 0, transformOrigin: origin, transform: `scale(${base * extra})` }}>{children}</div>;
};
