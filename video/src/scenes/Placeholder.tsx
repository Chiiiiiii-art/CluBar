import React from 'react';
import { fontFamily } from '../font';
import { color } from '../tokens';
import { useT } from '../time';

/** 尚未製作的段落：只顯示段落名稱，正式版前全部替換 */
export const Placeholder: React.FC<{ from: number; to: number; label: string }> = ({ from, to, label }) => {
  const t = useT();
  if (t < from || t >= to) return null;
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ fontFamily, fontWeight: 500, fontSize: 36, color: color.fgMuted, border: `2px dashed ${color.fgMuted}`, borderRadius: 16, padding: '24px 48px' }}>
        暫位 {from.toFixed(1)}–{to.toFixed(1)} 秒：{label}
      </div>
    </div>
  );
};
