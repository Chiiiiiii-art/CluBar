import React from 'react';
import { fontFamily } from '../font';
import { color } from '../tokens';

export const CHROME = 60;

/** 錄影外框：瀏覽器視窗（surface 底、border-ink 2px、硬陰影）＋網址列（照實寫錄影位址）。cx/cy＝視窗中心。 */
export const BrowserWindow: React.FC<{ w: number; h: number; cx?: number; cy?: number; opacity?: number; url?: string; children: React.ReactNode }> = ({ w, h, cx = 960, cy = 470, opacity = 1, url = 'localhost:3000', children }) => (
  <div
    style={{
      position: 'absolute',
      left: cx - w / 2,
      top: cy - (h + CHROME) / 2,
      width: w,
      height: h + CHROME,
      background: color.surface,
      border: `2px solid ${color.borderInk}`,
      borderRadius: 16,
      boxShadow: `4px 4px 0 ${color.borderInk}`,
      overflow: 'hidden',
      opacity,
      boxSizing: 'content-box',
    }}
  >
    <div style={{ height: CHROME - 2, borderBottom: `2px solid ${color.borderInk}`, display: 'flex', alignItems: 'center', gap: 10, padding: '0 24px' }}>
      {[0, 1, 2].map((i) => (
        <div key={i} style={{ width: 14, height: 14, borderRadius: 999, border: `2px solid ${color.borderInk}` }} />
      ))}
      <div style={{ marginLeft: 16, flex: 1, height: 36, borderRadius: 999, border: `1px solid ${color.line}`, display: 'flex', alignItems: 'center', padding: '0 18px', fontFamily, fontWeight: 500, fontSize: 22, color: color.fgMuted }}>
        {url}
      </div>
    </div>
    <div style={{ position: 'relative', width: w, height: h }}>{children}</div>
  </div>
);
