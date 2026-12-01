import React from 'react';
import { interpolate } from 'remotion';
import { fontFamily } from '../font';
import { color } from '../tokens';
import { useT } from '../time';

export type Sub = { start: number; end: number; text: string };

/** 字數：空白不算，其餘（含標點、數字、英文字母）各算 1 字 */
export const charCount = (s: string) => Array.from(s.replace(/\s/g, '')).length;
export const minHold = (s: string) => charCount(s) / 4.5 + 0.5;

/** A6 停留檢查：任何一則短於 字數÷4.5＋0.5 秒、超過 16 字、或彼此重疊，就丟錯讓渲染失敗。 */
export function checkSubtitles(subs: Sub[]) {
  subs.forEach((s, i) => {
    const need = minHold(s.text);
    if (s.end - s.start + 1e-6 < need)
      throw new Error(`字幕停留太短：「${s.text}」${(s.end - s.start).toFixed(2)}s < ${need.toFixed(2)}s`);
    if (charCount(s.text) > 16) throw new Error(`字幕超過 16 字：「${s.text}」`);
    const next = subs[i + 1];
    if (next && next.start < s.end - 1e-6) throw new Error(`字幕重疊：「${s.text}」與「${next.text}」`);
  });
  return subs;
}

/** A6：字幕膠囊。150ms 淡入淡出；框底距畫面底 112px（來源小字在其下）。 */
export const Subtitles: React.FC<{ subs: Sub[] }> = ({ subs }) => {
  const t = useT();
  const s = subs.find((x) => t >= x.start && t < x.end);
  if (!s) return null;
  const opacity = interpolate(t, [s.start, s.start + 0.15, s.end - 0.15, s.end], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 112, display: 'flex', justifyContent: 'center', opacity }}>
      <div
        style={{
          fontFamily,
          fontWeight: 700,
          fontSize: 56,
          lineHeight: 1.25,
          color: color.fg,
          background: color.surface,
          border: `2px solid ${color.borderInk}`,
          boxShadow: `2px 2px 0 ${color.fg}`,
          borderRadius: 999,
          padding: '10px 40px 12px',
          whiteSpace: 'nowrap',
        }}
      >
        {s.text}
      </div>
    </div>
  );
};
