import React from 'react';
import { interpolate } from 'remotion';
import { fontFamily } from '../font';
import { color } from '../tokens';
import { useT } from '../time';

import { type Sub } from '../subtitle-rules';

export { type Sub, charCount, minHold, checkSubtitles } from '../subtitle-rules';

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
