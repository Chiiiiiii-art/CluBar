import React from 'react';
import { Img, staticFile } from 'remotion';
import { color } from '../tokens';

export type RecEvent = { t: number; type: string; x?: number; y?: number; name?: string; box?: { x: number; y: number; width: number; height: number } };
export type Manifest = { fps: number; frames: string[]; events: RecEvent[] };

/** 錄影某一時刻的畫面（1280×800 CSS 座標；圖本身 2560×1600） */
export const RecFrame: React.FC<{ dir: string; m: Manifest; recT: number }> = ({ dir, m, recT }) => {
  const i = Math.max(0, Math.min(m.frames.length - 1, Math.round(recT * m.fps)));
  return <Img src={staticFile(`${dir}/${m.frames[i]}`)} style={{ position: 'absolute', left: 0, top: 0, width: 1280, height: 800 }} />;
};

/** 錄影時記下的游標位置（線性內插） */
export function mouseAt(m: Manifest, recT: number) {
  const moves = m.events.filter((e) => e.type === 'move');
  let prev = moves[0];
  for (const e of moves) {
    if (e.t > recT) {
      const k = (recT - prev.t) / Math.max(1e-6, e.t - prev.t);
      return { x: prev.x! + (e.x! - prev.x!) * k, y: prev.y! + (e.y! - prev.y!) * k };
    }
    prev = e;
  }
  return { x: prev.x!, y: prev.y! };
}

/**
 * A12：游標。CDP 擷取不含系統游標，照錄影時記下的路徑重畫：箭頭＋點擊時 fg 圓圈漣漪。
 * zoom 傳入外層放大倍率，讓游標在成片上維持固定大小。
 */
export const Cursor: React.FC<{ m: Manifest; recT: number; zoom: number; offset?: { x: number; y: number } }> = ({ m, recT, zoom, offset }) => {
  const p = mouseAt(m, recT);
  const x = p.x + (offset?.x ?? 0), y = p.y + (offset?.y ?? 0);
  const s = 1.5 / zoom;
  const click = m.events.filter((e) => e.type === 'click' && recT >= e.t && recT < e.t + 0.45).pop();
  const k = click ? (recT - click.t) / 0.45 : 0;
  return (
    <>
      {click && (
        <div
          style={{
            position: 'absolute',
            left: click.x! - 22 * s * (0.4 + k),
            top: click.y! - 22 * s * (0.4 + k),
            width: 44 * s * (0.4 + k),
            height: 44 * s * (0.4 + k),
            borderRadius: 999,
            border: `${3 * s}px solid ${color.fg}`,
            opacity: 1 - k,
          }}
        />
      )}
      <svg
        width={24}
        height={24}
        viewBox="0 0 24 24"
        style={{ position: 'absolute', left: x, top: y, transform: `scale(${s * (click && k < 0.25 ? 0.88 : 1)})`, transformOrigin: '0 0', overflow: 'visible' }}
      >
        <path d="M1 1 L1 19 L6 14.5 L9.5 22 L13 20.5 L9.6 13.2 L16 13.2 Z" fill={color.fg} stroke={color.surface} strokeWidth={1.6} strokeLinejoin="round" />
      </svg>
    </>
  );
};
