import React from 'react';

/** 單向動態模糊：sx＝水平、sy＝垂直的模糊半徑（px）。兩者皆 0 時不加濾鏡，省算力。 */
export const BookendBlur: React.FC<{ id: string; sx?: number; sy?: number; style?: React.CSSProperties; children: React.ReactNode }> = ({ id, sx = 0, sy = 0, style, children }) => {
  const on = sx > 0.5 || sy > 0.5;
  return (
    <div style={{ position: 'absolute', inset: 0, ...style, filter: on ? `url(#${id})` : undefined }}>
      {on && (
        <svg width={0} height={0} style={{ position: 'absolute' }}>
          <filter id={id} x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation={`${sx} ${sy}`} />
          </filter>
        </svg>
      )}
      {children}
    </div>
  );
};
