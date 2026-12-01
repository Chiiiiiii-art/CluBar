import React from 'react';
import { interpolate } from 'remotion';
import { ZoomPan } from '../components/ZoomPan';
import { Cursor, RecFrame } from '../components/Recording';
import { BrowserWindow } from '../components/BrowserWindow';
import { HighlightBox } from '../components/HighlightBox';
import { inOut, prog, useT } from '../time';
import { ACT, CUT } from '../timeline';

const A = (s: number) => ACT.a2 + s; // 第二幕相對秒數
import { R1, R1_EVENTS as E } from './r1';

// 第二幕 ACT.a2+1 – ACT.a3（R1 語意探索）。三個鏡頭都放在瀏覽器視窗裡（網址列照實寫 localhost:3000），彼此跳剪。
// 入鏡限制：不含 hero 標題、右側「本週可參加」、頁首名片；結果只有創遊社與美術社。

type Rect = { x: number; y: number; w: number; h: number };
const center = (r: Rect) => ({ cx: r.x + r.w / 2, cy: r.y + r.h / 2 });

/** 錄影裁切塊：r 是錄影 CSS 座標，zoom 固定或 from→to 緩推 */
const Crop: React.FC<{
  r: Rect;
  zoom: number;
  recT: number;
  to?: { cx: number; cy: number; zoom: number };
  push?: [number, number];
  cursorOffset?: { x: number; y: number };
  cursor?: boolean;
  overlay?: (zoom: number) => React.ReactNode;
  style?: React.CSSProperties;
}> = ({ r, zoom, recT, to, push, cursor = true, cursorOffset, overlay, style }) => (
  <ZoomPan w={r.w * zoom} h={r.h * zoom} frame={false} from={{ ...center(r), zoom }} to={to} start={push?.[0]} end={push?.[1]} style={{ position: 'relative', ...style }}>
    {(z) => (
      <>
        <RecFrame {...R1} recT={recT} />
        {overlay?.(z)}
        {cursor && <Cursor m={R1.m} recT={recT} zoom={z} offset={cursorOffset} />}
      </>
    )}
  </ZoomPan>
);

// ── 鏡頭 1（CUT.peelEnd – a+5.5）：頁首 Logo＋搜尋框，2.0 倍。逐字輸入後按「搜尋」，a+5.0–5.5 是等待（之後跳剪）
const Z1 = 2.0;
const LOGO: Rect = { x: 80, y: 10, w: 124, h: 44 }; // 頁首 Logo 區塊（不含導覽分頁、登入鈕）
const BAR: Rect = { x: 102, y: 258, w: 598, h: 84 }; // 搜尋框外框＋12px
const PAD = 32, GAP = 20;
const W1 = BAR.w * Z1 + PAD * 2, H1 = PAD + LOGO.h * Z1 + GAP + BAR.h * Z1 + PAD;
const rec1 = (t: number) => E.clickSearchbox - 0.9 + (Math.max(A(1), t) - A(1)); // a+1.9 點進搜尋框

const Shot1: React.FC<{ t: number }> = ({ t }) => {
  const recT = rec1(t);
  // 打字時游標往下移出輸入框，打完再回來點「搜尋」
  const away = prog(recT, E.typeStart - 0.1, E.typeStart + 0.25, inOut) * (1 - prog(recT, E.typeEnd, E.typeEnd + 0.35, inOut));
  const opacity = interpolate(t, [CUT.peelEnd, CUT.peelEnd + 0.3], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <BrowserWindow w={W1} h={H1} opacity={opacity}>
      <div style={{ padding: PAD, display: 'flex', flexDirection: 'column', gap: GAP }}>
        <Crop r={LOGO} zoom={Z1} recT={recT} cursor={false} />
        <Crop r={BAR} zoom={Z1} recT={recT} cursorOffset={{ x: 40 * away, y: 70 * away }} />
      </div>
    </BrowserWindow>
  );
};

// ── 鏡頭 2（a+5.5 – a+13）：社團動態結果，只放大前兩張卡（創遊社、美術社），1.85 倍。第三張起任何一格都不入鏡。
// 結果欄是 CSS 多欄：前兩張並排時一個視窗框兩張；上下排時視窗框一張，a+8.9 起往下移到第二張。
// 視窗左右只到第一欄外 12px，第二欄（x ≥ 461）永遠在框外。強調框在 a+8.0、a+9.5 各框一張的推薦理由。
const Z2 = 1.85, M = 12;
const [C0, C1] = E.cards;
const SIDE = Math.abs(C0.y - C1.y) < 4;
const R2: Rect = SIDE
  ? { x: C0.x - M, y: C0.y - M, w: C1.x + C1.width - C0.x + 2 * M, h: C0.height + 2 * M }
  : { x: C0.x - M, y: C0.y - M, w: C0.width + 2 * M, h: C0.height + 2 * M };
const R2B = SIDE ? R2 : { ...R2, y: C1.y - M };
// 自我檢查：第三張卡（E.cards[2]）不可進入鏡頭 2 的任何取景（含推鏡過程的聯集範圍）
{
  const C2 = E.cards[2];
  if (C2) {
    const x0 = R2.x, x1 = R2.x + R2.w, y0 = Math.min(R2.y, R2B.y), y1 = Math.max(R2.y + R2.h, R2B.y + R2B.h);
    const overlap = C2.x < x1 && C2.x + C2.width > x0 && C2.y < y1 && C2.y + C2.height > y0;
    if (overlap) throw new Error('鏡頭 2 會拍到第三張結果卡');
  }
}
const rec2 = (t: number) => Math.min(E.scrolled + (t - A(5.5)), E.scrollBack - 0.05); // 錄影只停 4 秒，之後停格
const Shot2: React.FC<{ t: number }> = ({ t }) => (
  <BrowserWindow w={R2.w * Z2} h={R2.h * Z2}>
    <Crop
      r={R2}
      zoom={Z2}
      recT={rec2(t)}
      cursor={false}
      to={{ ...center(R2B), zoom: Z2 }}
      push={[A(8.9), A(9.4)]}
      overlay={(z) =>
        [C0, C1].map((c, i) => (
          // 推薦理由列：卡片上緣下 196px、高 54px（以錄影畫面量測）
          <HighlightBox key={i} x={c.x + 8} y={c.y + 196} w={c.width - 16} h={54} start={A(8.0 + 1.5 * i)} end={A(9.0 + 1.5 * i)} zoom={z} />
        ))
      }
    />
  </BrowserWindow>
);

// ── 鏡頭 3（a+13 – a+20）：點「近期活動」→ 頁面慢慢捲到整張美術社活動卡（照片、推薦理由、標籤、標題）。
// 先用 1.0 倍看分頁與捲動，a+16.4 起視窗收成活動卡比例、推到整張卡填滿視窗（照片不裁切）。
// 推薦理由是大型語言模型寫的（候選用關鍵字），畫面不另外宣稱 AI。
const EVT: Rect = { x: 74, y: 86, w: 1132, h: 714 };
// 點分頁前後（結果還沒換成活動）只取分頁鈕那一條：下面還是社團動態結果，第三張卡（含沒有來源的數字）不可入鏡
const EVT_TOP: Rect = { x: 74, y: 108, w: 1132, h: 68 }; // 只到分頁列上下，避開上方 hero 與「本週可參加」藍色區塊下緣
const AC = E.artEventCard;
const CARD: Rect = { x: AC.x - M, y: AC.y - M, w: AC.width + 2 * M, h: AC.height + 2 * M };
const Z3B = 740 / CARD.h;
const rec3 = (t: number) =>
  t < A(13.7) ? E.clickEvents - 0.7 + (t - A(13)) : t < A(14) ? E.clickEvents + (t - A(13.7)) : Math.min(E.eventsResult + (t - A(14)), E.end);
const Shot3: React.FC<{ t: number }> = ({ t }) => {
  const before = t < A(14); // A(14) 跳剪到活動結果
  const top = before ? EVT_TOP : EVT;
  const k = prog(t, A(16.4), A(17.4), inOut);
  const lerp = (a: number, b: number) => a + (b - a) * k;
  const w = lerp(top.w, CARD.w * Z3B), h = lerp(top.h, CARD.h * Z3B);
  const v = { cx: lerp(top.x + top.w / 2, CARD.x + CARD.w / 2), cy: lerp(top.y + top.h / 2, CARD.y + CARD.h / 2), zoom: lerp(1, Z3B) };
  const recT = rec3(t);
  return (
    <BrowserWindow w={w} h={h}>
      <ZoomPan w={w} h={h} frame={false} from={v} style={{ position: 'relative' }}>
        {(z) => (
          <>
            <RecFrame {...R1} recT={recT} />
            <Cursor m={R1.m} recT={recT} zoom={z} />
          </>
        )}
      </ZoomPan>
    </BrowserWindow>
  );
};

export const R1Search: React.FC = () => {
  const t = useT();
  if (t < CUT.peelEnd || t >= ACT.a3) return null;
  if (t < A(5.5)) return <Shot1 t={t} />;
  if (t < A(13)) return <Shot2 t={t} />;
  return <Shot3 t={t} />;
};
