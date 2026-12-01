import React from 'react';
import { fontFamily } from '../font';
import { color } from '../tokens';
import { outSoft, prog, springEase, useT } from '../time';
import { ScallopStamp } from './ScallopStamp';
import { WALL_CENTER } from './StampWall';
import { ZoomPan } from './ZoomPan';
import { RecFrame, type Manifest } from './Recording';

export type PeelTimes = { rise: number; curl: number; flip: number; out: number; end: number };

/**
 * A5：第 120 枚空白示範章。從牆中央升起放大到 360px → 右下摺角翹起 → 3D 翻面撕下，
 * 背面是錄影 R1 創遊社第一張結果卡的靜態畫面＋「示意」貼紙 → 放大淡出接真實錄影。
 */
export const PeelReveal: React.FC<{
  times: PeelTimes;
  back: { dir: string; m: Manifest; recT: number; cx: number; cy: number; zoom: number };
}> = ({ times: T, back }) => {
  const t = useT();
  if (t < T.rise || t >= T.end) return null;
  const SIZE = 360;
  const center = { x: 960, y: 470 };
  const rise = springEase(prog(t, T.rise, T.rise + 0.8));
  const cx = WALL_CENTER.x + (center.x - WALL_CENTER.x) * rise;
  const cy = WALL_CENTER.y + (center.y - WALL_CENTER.y) * rise;
  const scale = 0.2 + 0.8 * rise;
  const curl = springEase(prog(t, T.curl, T.curl + 0.5));
  const flip = prog(t, T.flip, T.out, outSoft);
  // 翻面中途抬起：硬陰影 6px → 最高 14px（多 8px）再落回
  const lift = 8 * Math.sin(Math.PI * flip);
  const faceShadow = `drop-shadow(${6 + lift}px ${6 + lift}px 0 ${color.borderInk})`;
  const grow = 1 + 0.5 * prog(t, T.out, T.end, outSoft);
  const opacity = Math.min(prog(t, T.rise, T.rise + 0.15), 1 - prog(t, T.out + 0.05, T.end));
  const BW = 420, BH = 352;
  const face: React.CSSProperties = { position: 'absolute', backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' };

  return (
    <div style={{ position: 'absolute', left: cx, top: cy, perspective: 1800, opacity }}>
      <div
        style={{
          position: 'absolute',
          transformStyle: 'preserve-3d',
          transform: `scale(${scale * grow}) rotateZ(${-6 * Math.sin(Math.PI * flip)}deg) rotateY(${-180 * flip}deg)`,
        }}
      >
        {/* 正面：空白示範章＋摺角 */}
        <div style={{ ...face, left: -SIZE / 2, top: -SIZE / 2, width: SIZE, height: SIZE, filter: faceShadow }}>
          <ScallopStamp size={SIZE} state="demo" borderPx={4} shadowPx={0} style={{ position: 'absolute', left: (-SIZE * 2) / 64, top: (-SIZE * 2) / 64 }} />
          {curl > 0.01 && <Curl size={SIZE} k={curl} />}
        </div>
        {/* 背面：真實結果卡截圖（原比例，不變形）＋示意貼紙 */}
        <div style={{ ...face, left: -BW / 2, top: -BH / 2, width: BW, height: BH, transform: 'rotateY(180deg)', filter: faceShadow }}>
          <ZoomPan w={BW} h={BH} from={{ cx: back.cx, cy: back.cy, zoom: back.zoom }} style={{ boxShadow: 'none', borderWidth: 4 }}>
            {() => <RecFrame dir={back.dir} m={back.m} recT={back.recT} />}
          </ZoomPan>
          <div
            style={{
              position: 'absolute',
              left: -18,
              top: -20,
              transform: 'rotate(-6deg)',
              fontFamily,
              fontWeight: 700,
              fontSize: 28,
              color: color.fg,
              background: color.spark,
              border: `2px solid ${color.borderInk}`,
              boxShadow: `2px 2px 0 ${color.borderInk}`,
              borderRadius: 10,
              padding: '2px 14px 4px',
            }}
          >
            示意
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * 右下摺角：摺線兩端落在扇貝外緣的兩個尖角（viewBox 58.3,46.6 與 47,57.5），
 * 翻起的那片以摺線中點往章心方向翻進來，貼著章緣。k：0→1。
 */
const Curl: React.FC<{ size: number; k: number }> = ({ size, k }) => {
  const s = size / 64;
  const A = [58.3, 46.6], B = [47, 57.5];
  const M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
  // 摺線沿兩端往內收，k 越大翻起越多
  const a = [M[0] + (A[0] - M[0]) * k, M[1] + (A[1] - M[1]) * k];
  const b = [M[0] + (B[0] - M[0]) * k, M[1] + (B[1] - M[1]) * k];
  const dir = [32 - M[0], 32 - M[1]];
  const len = Math.hypot(dir[0], dir[1]);
  const tip = [M[0] + (dir[0] / len) * 9 * k, M[1] + (dir[1] / len) * 9 * k];
  const pt = (p: number[]) => `${p[0] * s},${p[1] * s}`;
  return (
    <svg width={size} height={size} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
      <polygon points={`${pt(a)} ${pt(b)} ${pt(tip)}`} fill={color.surfaceSunken} stroke={color.borderInk} strokeWidth={3} strokeLinejoin="round" />
    </svg>
  );
};
