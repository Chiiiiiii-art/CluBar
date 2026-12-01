import React from 'react';
import { color } from '../tokens';

// 扇貝路徑抄自產品 src/components/ui/ClubMark.tsx 的 SCALLOP_PATH（viewBox 0 0 64 64）
export const SCALLOP_PATH =
  'M32 3l6.8 5.2L47 6.5l3.1 7.9 8.2 2.4-1.1 8.5 5.8 6.4-5.8 6.4 1.1 8.5-8.2 2.4L47 57.5l-8.2-1.7L32 61l-6.8-5.2L17 57.5l-3.1-7.9-8.2-2.4 1.1-8.5L1 32l5.8-6.4-1.1-8.5 8.2-2.4L17 6.5l8.2 1.7z';

export type StampState = 'bright' | 'faint' | 'demo' | keyof typeof color.domainSoft;

/** A1：無字扇貝章。size 是外框邊長（px）；border 以畫面 px 計，自動換算成 viewBox 單位。 */
export const ScallopStamp: React.FC<{
  size: number;
  state: StampState;
  /** 外框改色（微閃用 cobalt） */
  stroke?: string;
  borderPx?: number;
  /** 硬陰影位移（px）；0＝無陰影。淡章一律無陰影。 */
  shadowPx?: number;
  /** 微閃：在原外框上疊一層 cobalt 3px 外框，0–1 不透明度（形狀與陰影不動，不會錯位） */
  glow?: number;
  style?: React.CSSProperties;
}> = ({ size, state, stroke, borderPx, shadowPx = 3, glow = 0, style }) => {
  const k = 64 / size; // 畫面 px → viewBox 單位
  const faint = state === 'faint';
  const fill =
    state === 'bright' ? color.spark : faint ? color.surfaceSunken : state === 'demo' ? color.surface : color.domainSoft[state];
  const bw = (borderPx ?? (faint ? 1.5 : 2)) * k;
  return (
    <svg
      viewBox="-2 -2 68 68"
      width={size * (68 / 64)}
      height={size * (68 / 64)}
      style={{
        overflow: 'visible',
        opacity: faint ? 0.7 : 1,
        filter: faint || shadowPx === 0 ? undefined : `drop-shadow(${shadowPx}px ${shadowPx}px 0 ${color.borderInk})`,
        ...style,
      }}
    >
      <path d={SCALLOP_PATH} fill={fill} stroke={stroke ?? (faint ? color.fgFaint : color.borderInk)} strokeWidth={bw} strokeLinejoin="round" />
      {glow > 0 && <path d={SCALLOP_PATH} fill="none" stroke={color.cobalt} strokeWidth={3 * k} strokeLinejoin="round" opacity={glow} />}
      {state === 'demo' && (
        <path
          d={SCALLOP_PATH}
          transform="translate(32 32) scale(0.8) translate(-32 -32)"
          fill="none"
          stroke={color.borderInk}
          strokeWidth={(2 * k) / 0.8}
          strokeDasharray={`${(8 * k) / 0.8} ${(6 * k) / 0.8}`}
        />
      )}
    </svg>
  );
};
