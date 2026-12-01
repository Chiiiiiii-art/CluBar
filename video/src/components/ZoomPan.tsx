import React from 'react';
import { color } from '../tokens';
import { inOut, prog, useT } from '../time';

export type View = { cx: number; cy: number; zoom: number };

/**
 * A9：把錄影（1280×800 CSS 座標、2 倍像素）的一塊放大進一個視窗。
 * w/h 是視窗在成片上的尺寸；from→to 在 start–end 間緩推（中心點與倍率）。
 * 倍率上限 2.2；超過 2.0 會警告（錄影只有 2 倍像素，再大就開始糊）。
 * 子元素用錄影的 CSS 座標擺（游標、強調框跟著一起放大）。
 */
export const ZoomPan: React.FC<{
  w: number;
  h: number;
  from: View;
  to?: View;
  start?: number;
  end?: number;
  frame?: boolean;
  style?: React.CSSProperties;
  children: (zoom: number) => React.ReactNode;
}> = ({ w, h, from, to = from, start = 0, end = 1, frame = true, style, children }) => {
  const t = useT();
  const k = prog(t, start, end, inOut);
  const v = { cx: from.cx + (to.cx - from.cx) * k, cy: from.cy + (to.cy - from.cy) * k, zoom: from.zoom + (to.zoom - from.zoom) * k };
  const maxZoom = Math.max(from.zoom, to.zoom);
  if (maxZoom > 2.2) throw new Error(`ZoomPan 倍率 ${maxZoom} 超過上限 2.2`);
  if (maxZoom > 2.0 && t === start) console.warn(`ZoomPan 倍率 ${maxZoom} > 2.0，請檢查清晰度`);
  return (
    <div
      style={{
        position: 'absolute',
        width: w,
        height: h,
        overflow: 'hidden',
        ...(frame && { border: `2px solid ${color.borderInk}`, borderRadius: 16, boxShadow: `4px 4px 0 ${color.borderInk}`, background: color.canvas }),
        ...style,
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: 1280,
          height: 800,
          transformOrigin: '0 0',
          transform: `translate(${w / 2 - v.cx * v.zoom}px, ${h / 2 - v.cy * v.zoom}px) scale(${v.zoom})`,
        }}
      >
        {children(v.zoom)}
      </div>
    </div>
  );
};
