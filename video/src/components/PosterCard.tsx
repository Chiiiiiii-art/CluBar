import React from 'react';
import { Img, staticFile } from 'remotion';
import { color } from '../tokens';

/**
 * A10：海報原圖貼紙框。原比例（不裁切）：只給高度，寬度依原圖比例算。
 * surface 白邊 12px＋border-ink 2px＋3px 3px 0 硬陰影。
 */
export const PosterCard: React.FC<{ src: string; ratio: number; height: number; style?: React.CSSProperties }> = ({ src, ratio, height, style }) => (
  <div
    style={{
      position: 'absolute',
      padding: 12,
      background: color.surface,
      border: `2px solid ${color.borderInk}`,
      borderRadius: 12,
      boxShadow: `3px 3px 0 ${color.borderInk}`,
      ...style,
    }}
  >
    <Img src={staticFile(src)} style={{ display: 'block', height, width: height * ratio, borderRadius: 4 }} />
  </div>
);
