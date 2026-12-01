import React from 'react';
import { RecCrop, type Rect } from '../components/RecCrop';
import { BrowserWindow, CHROME } from '../components/BrowserWindow';
import { color } from '../tokens';
import { inOut, outSoft, prog, useT } from '../time';
import { ACT } from '../timeline';
import { R3 } from './recs';

// 第四幕 ACT.a4 – ACT.a5（卡位，一般會員帳號，活動 ncu-art-01）。
// 不入鏡：頁首名片、時間地點列（地點有「TBD 投票中」）、「1 人卡位」標籤、「卡位成功！」提示列。
const A = (s: number) => ACT.a4 + s;
const S = R3.src;
const title = R3.box('title'), cond = R3.box('conditions'), btn = R3.box('rsvpButton'), interest = R3.box('interestButton');
const stamp = R3.box('stamp1'), count = R3.box('avoidCount');

const TITLE: Rect = { x: title.x - 12, y: title.y - 52, w: Math.max(title.width, 470) + 24, h: title.height + 64 }; // 社團名＋大標
const COND: Rect = { x: cond.x - 12, y: cond.y - 14, w: 494, h: 110 }; // 「參加條件」與三個條件標籤
const BTNS: Rect = { x: btn.x - 10, y: btn.y - 8, w: interest.x + interest.width + 10 - (btn.x - 10), h: btn.height + 16 }; // 不含上方說明文字
// 卡位後：「✓已卡位」按鈕上緣到入場券卡下緣；上緣在「1 人卡位」標籤下方
const POST: Rect = { x: btn.x - 10, y: count.y + count.height + 6, w: 327, h: 332 };
if (POST.y < count.y + count.height) throw new Error('卡位後框住了「1 人卡位」');
export const TICKET_RECT: Rect = { x: 757, y: POST.y + 128, w: 307, h: POST.h - 128 }; // 入場券卡（撕成貼紙用）

const tv = R3.t('ticketVisible');
/** 蓋章那 1.2 秒用 0.5 倍慢放，其餘 1 倍 */
const recPost = (d: number) => tv - 0.1 + 0.5 * Math.min(d, 1.2) + Math.max(0, d - 1.2);

export const Act4: React.FC = () => {
  const t = useT();
  if (t < ACT.a4 || t >= ACT.a5) return null;
  const d = t - ACT.a4;
  if (d < 1) {
    return (
      <BrowserWindow w={TITLE.w * 1.6} h={TITLE.h * 1.6}>
        <RecCrop src={S} r={TITLE} zoom={1.6} recT={0.6 + d} cursor={false} />
      </BrowserWindow>
    );
  }
  if (d < 4) {
    return (
      <BrowserWindow w={COND.w * 1.8} h={COND.h * 1.8}>
        <RecCrop src={S} r={COND} zoom={1.8} recT={R3.t('scrolled') + 0.1 + (d - 1)} cursor={false} />
      </BrowserWindow>
    );
  }
  if (d < 5.5) {
    // 4–5 游標點「卡位」；5–5.5 等待（跳剪）
    return (
      <BrowserWindow w={BTNS.w * 2} h={BTNS.h * 2}>
        <RecCrop src={S} r={BTNS} zoom={2} recT={R3.t('click', 'rsvpButton') - 0.9 + (d - 4)} />
      </BrowserWindow>
    );
  }
  // 5.5–12：入場券＋「已卡位」印章（蓋章 0.5 倍慢放）；8.5 起推到印章 2.0 倍；10.5 起入場券撕成貼紙飛走
  const peel = prog(t, A(10.5), A(12), inOut);
  return (
    <>
      <div style={{ opacity: 1 - prog(t, A(10.3), A(10.8)) }}>
        <BrowserWindow w={POST.w * 1.8} h={POST.h * 1.8}>
          <RecCrop
            src={S}
            r={POST}
            zoom={1.8}
            recT={Math.min(recPost(d - 5.5), R3.t('end'))}
            to={{ cx: stamp.x + stamp.width / 2, cy: stamp.y + stamp.height / 2, zoom: 2.0 }}
            push={[A(8.5), A(10.0)]}
            cursor={false}
          />
        </BrowserWindow>
      </div>
      {d >= 10.3 && <TicketPeel k={peel} t={t} />}
    </>
  );
};

/** A15：入場券卡（同一段錄影的真實像素）被撕下成貼紙，翹起、縮小、飛向右上，交給貼紙簿 */
const TicketPeel: React.FC<{ k: number; t: number }> = ({ k, t }) => {
  const z = 1.8;
  const w = TICKET_RECT.w * z, h = TICKET_RECT.h * z;
  // 起點：卡位後視窗裡入場券的位置（視窗中心 960,470）
  const winTop = 470 - (POST.h * z + CHROME) / 2 + CHROME;
  const x0 = 960 - (POST.w * z) / 2 + (TICKET_RECT.x - POST.x) * z;
  const y0 = winTop + (TICKET_RECT.y - POST.y) * z;
  const lift = outSoft(Math.min(1, k * 2.5));
  const fly = inOut(Math.max(0, (k - 0.35) / 0.65));
  const scale = 1 - 0.55 * fly;
  const x = x0 + (1500 - x0) * fly, y = y0 + (-40 - y0) * fly - 24 * lift;
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: w,
        height: h,
        transform: `rotate(${-8 * lift + 14 * fly}deg) scale(${scale})`,
        transformOrigin: '0 0',
        filter: `drop-shadow(${4 + 8 * lift}px ${4 + 8 * lift}px 0 ${color.borderInk})`,
        opacity: 1 - prog(t, ACT.a5 - 0.15, ACT.a5),
      }}
    >
      <div style={{ position: 'absolute', inset: 0, borderRadius: 14, overflow: 'hidden', border: `3px solid ${color.surface}` }}>
        <RecCrop src={S} r={TICKET_RECT} zoom={z} recT={R3.t('end')} cursor={false} />
      </div>
    </div>
  );
};
