import React from 'react';
import { color } from '../tokens';

/** A3：36×20 入口小票根。surface 底、border-ink 2px、兩側半圓缺口、中段 cobalt 實心短橫條，無文字。 */
export const EntryStub: React.FC<{ style?: React.CSSProperties }> = ({ style }) => (
  <svg width={40} height={24} viewBox="-2 -2 40 24" style={{ overflow: 'visible', ...style }}>
    <path
      d="M0 0H36V6.5A3.5 3.5 0 0 0 36 13.5V20H0V13.5A3.5 3.5 0 0 0 0 6.5Z"
      fill={color.surface}
      stroke={color.borderInk}
      strokeWidth={2}
      strokeLinejoin="round"
    />
    <rect x={10} y={8} width={16} height={4} rx={1} fill={color.cobalt} />
  </svg>
);
