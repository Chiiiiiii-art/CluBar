import React from 'react';
import { ZoomPan, type View } from './ZoomPan';
import { Cursor, RecFrame, type Manifest } from './Recording';

export type Rect = { x: number; y: number; w: number; h: number };
export const rectCenter = (r: Rect) => ({ cx: r.x + r.w / 2, cy: r.y + r.h / 2 });
/** 錄影 boundingBox（x,y,width,height）外加邊距轉成 Rect */
export const pad = (b: { x: number; y: number; width: number; height: number }, m = 12): Rect => ({ x: b.x - m, y: b.y - m, w: b.width + 2 * m, h: b.height + 2 * m });

/**
 * 錄影裁切塊（真實像素）：r 是錄影 CSS 座標，輸出大小＝r × zoom。
 * to/push 可在同一個框裡緩推（倍率與中心），overlay 用錄影 CSS 座標疊強調框。
 */
export const RecCrop: React.FC<{
  src: { dir: string; m: Manifest };
  r: Rect;
  zoom: number;
  recT: number;
  to?: View;
  push?: [number, number];
  cursor?: boolean;
  overlay?: (zoom: number) => React.ReactNode;
  style?: React.CSSProperties;
}> = ({ src, r, zoom, recT, to, push, cursor = true, overlay, style }) => (
  <ZoomPan w={r.w * zoom} h={r.h * zoom} frame={false} from={{ ...rectCenter(r), zoom }} to={to} start={push?.[0]} end={push?.[1]} style={{ position: 'relative', ...style }}>
    {(z) => (
      <>
        <RecFrame {...src} recT={recT} />
        {overlay?.(z)}
        {cursor && <Cursor m={src.m} recT={recT} zoom={z} />}
      </>
    )}
  </ZoomPan>
);
