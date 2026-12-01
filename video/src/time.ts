import { Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { SPRING } from './tokens';

/** 全片絕對秒數（Sample 用 <Sequence from={-420}> 平移，所以元件內都以 Full 的秒數思考） */
export const useT = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return frame / fps;
};

export const springEase = Easing.bezier(...SPRING);
export const inOut = Easing.bezier(0.45, 0, 0.55, 1);
export const outSoft = Easing.bezier(0.22, 1, 0.36, 1); // --ease-out-soft

/** t 在 [a,b] 間 0→1（夾住），可給緩動 */
export const prog = (t: number, a: number, b: number, easing: (x: number) => number = (x) => x) =>
  interpolate(t, [a, b], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing });
