import React from 'react';
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { color, dotPaper } from '../tokens';
import { fontFamily } from '../font';
import { ScallopStamp } from './ScallopStamp';

/** B2／B6：人物圖示＋姓名＋標籤。於 Sequence 內使用，約 0.8 秒入場後靜止。 */
export const PersonTag: React.FC<{ name: string; tag: string }> = ({ name, tag }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 12, stiffness: 140 } });
  const s2 = spring({ frame: frame - 8, fps, config: { damping: 14, stiffness: 140 } });
  return (
    <AbsoluteFill style={{ ...dotPaper, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 90, paddingBottom: 140 }}>
      <div style={{ position: 'relative', width: 360, height: 360, transform: `scale(${s}) rotate(${(1 - s) * -10}deg)` }}>
        <ScallopStamp size={340} state="bright" borderPx={4} shadowPx={8} />
        <svg viewBox="0 0 100 100" width={340} height={340} style={{ position: 'absolute', left: 0, top: 0 }}>
          <circle cx="50" cy="38" r="15" fill={color.fg} />
          <path d="M22 74 C22 62 34 56 50 56 C66 56 78 62 78 74 Q78 77 75 77 L25 77 Q22 77 22 74 Z" fill={color.fg} />
        </svg>
      </div>
      <div style={{ opacity: s2, transform: `translateX(${(1 - s2) * 60}px)` }}>
        <div style={{ fontFamily, fontWeight: 700, fontSize: 168, lineHeight: 1.1, color: color.fg }}>{name}</div>
        <div
          style={{
            display: 'inline-block', marginTop: 24, padding: '14px 36px', fontFamily, fontWeight: 700, fontSize: 56,
            background: color.surface, color: color.fg, border: `3px solid ${color.borderInk}`, borderRadius: 999, boxShadow: `4px 4px 0 ${color.borderInk}`,
          }}
        >
          {tag}
        </div>
      </div>
    </AbsoluteFill>
  );
};
