import React from 'react';
import { Img, staticFile } from 'remotion';
import { fontFamily } from '../font';
import { color } from '../tokens';
import { inOut, outSoft, prog, springEase, useT } from '../time';
import { ACT } from '../timeline';
import { ScallopStamp, type StampState } from '../components/ScallopStamp';
import { RecCrop } from '../components/RecCrop';
import { R3 } from './recs';
import { TICKET_RECT } from './Act4';

// 第五幕 ACT.a5 – ACT.end：A13 貼紙簿（第 12 格留空）→ A14 片尾 Logo＋隊名。
const A = (s: number) => ACT.a5 + s;
export const TEAM = 'Chiiiiiii-art';
const FILL: StampState[] = ['bright', 'arts', 'academic', 'recreation', 'bright', 'sports', 'service', 'social', 'bright', 'arts']; // 10 枚無名章

export const Act5: React.FC = () => {
  const t = useT();
  if (t < ACT.a5 || t > ACT.end) return null;
  // 貼紙簿：4×3 格，格 220×190，間距 24；a5+4 起縮小退到上方並淡化
  const CW = 220, CH = 190, G = 24;
  const BW = 4 * CW + 3 * G + 2 * 48, BH = 3 * CH + 2 * G + 2 * 40;
  const exit = inOut(prog(t, A(4), A(4.8)));
  const enter = outSoft(prog(t, A(0), A(0.5)));
  const bookScale = 1 - 0.55 * exit;
  const bookY = 470 - 300 * exit;
  const cells = Array.from({ length: 12 }, (_, i) => ({ c: i % 4, r: Math.floor(i / 4) }));
  const bounce = (a: number) => {
    const p = prog(t, a, a + 0.4);
    return p > 0 && p < 1 ? 1 + 0.06 * Math.sin(Math.PI * p) : 1;
  };
  const end = prog(t, A(4.4), A(5.0));
  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: 960 - BW / 2,
          top: bookY - BH / 2,
          width: BW,
          height: BH,
          background: color.surface,
          border: `2px solid ${color.borderInk}`,
          borderRadius: 20,
          boxShadow: `6px 6px 0 ${color.borderInk}`,
          transform: `scale(${bookScale * (0.96 + 0.04 * enter)})`,
          opacity: enter * (1 - 0.8 * exit),
        }}
      >
        {cells.map(({ c, r }, i) => {
          const left = 48 + c * (CW + G), top = 40 + r * (CH + G);
          const cx = left + CW / 2, cy = top + CH / 2;
          if (i === 0) {
            // 入場券貼紙（真實畫面）貼進第一格
            const k = springEase(prog(t, A(0.1), A(0.5)));
            const z = Math.min((CW - 16) / TICKET_RECT.w, (CH - 16) / TICKET_RECT.h);
            return (
              <div key={i} style={{ position: 'absolute', left: cx - (TICKET_RECT.w * z) / 2, top: cy - (TICKET_RECT.h * z) / 2, transform: `rotate(-4deg) scale(${k})`, filter: `drop-shadow(3px 3px 0 ${color.borderInk})` }}>
                <div style={{ borderRadius: 8, overflow: 'hidden', border: `2px solid ${color.surface}` }}>
                  <RecCrop src={R3.src} r={TICKET_RECT} zoom={z} recT={R3.t('end')} cursor={false} />
                </div>
              </div>
            );
          }
          if (i === 11) {
            // 第 12 格：空的 fg-muted 2px 虛線框，a5+1.0 與 a5+2.5 各輕彈一次
            const s = bounce(A(1.0)) * bounce(A(2.5));
            return <div key={i} style={{ position: 'absolute', left: left + 12, top: top + 12, width: CW - 24, height: CH - 24, border: `2px dashed ${color.fgMuted}`, borderRadius: 16, transform: `scale(${s})` }} />;
          }
          const pop = springEase(prog(t, A(0.05 * i), A(0.05 * i + 0.3)));
          return (
            <div key={i} style={{ position: 'absolute', left: cx - 66, top: cy - 66, transform: `rotate(${((i * 37) % 17) - 8}deg) scale(${pop})` }}>
              <ScallopStamp size={132} state={FILL[i - 1]} />
            </div>
          );
        })}
      </div>
      {end > 0 && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 400, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28, opacity: end }}>
          <Img src={staticFile('brand/clubar-logo-1024.webp')} style={{ width: 280, height: 280 }} />
          <div style={{ fontFamily, fontWeight: 700, fontSize: 40, color: color.fg }}>{TEAM}</div>
        </div>
      )}
    </>
  );
};
