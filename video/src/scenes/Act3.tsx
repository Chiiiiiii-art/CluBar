import React from 'react';
import { RecCrop, pad, type Rect } from '../components/RecCrop';
import { BrowserWindow } from '../components/BrowserWindow';
import { HighlightBox } from '../components/HighlightBox';
import { PosterCard } from '../components/PosterCard';
import { inOut, outSoft, prog, useT } from '../time';
import { ACT } from '../timeline';
import { R2 } from './recs';

// 第三幕 ACT.a3 – ACT.a4（AI 草稿，美術社社長帳號）。頁首整條（含使用者名片）與「嘿！」橫幅都不入鏡。
// AI 只填了標題、摘要、地點、費用；開始時間是空的，由幹部手動輸入。不按發布。
const A = (s: number) => ACT.a3 + s;
const S = R2.src;
const POSTER = { src: 'stills/art-calendar-poster.jpg', ratio: 1414 / 2000 }; // 美術社行事曆.jpg，原比例
const POSTER_X = 64;

// 錄影區塊（錄影 CSS 座標，取自 manifest 的 boundingBox）
const AI_CARD: Rect = { x: 98, y: 100, w: 1084, h: 260 }; // AI 海報辨識卡：標題、輸入框、上傳鈕
const RESULT = pad(R2.box('resultBlock'), 10);
const NOTICE = pad(R2.box('notice'), 14);
const TITLE_SUM: Rect = { x: 104, y: R2.box('titleField').y - 32, w: 1072, h: R2.box('summaryField').y + 44 + 10 - (R2.box('titleField').y - 32) };
const START: Rect = { x: 104, y: R2.box('startField').y - 36, w: 538, h: 90 };
const LOCFEE: Rect = { x: 104, y: R2.box('locationField').y - 30, w: 1072, h: R2.box('feeField').y + 44 + 10 - (R2.box('locationField').y - 30) };
const CONFIRM: Rect = { x: 104, y: R2.box('confirmLabel').y - 16, w: 616, h: R2.box('publishButton').y + 52 + 14 - (R2.box('confirmLabel').y - 16) };

const rec = (from: number, d0: number) => (t: number) => from + (t - A(d0));

export const Act3: React.FC = () => {
  const t = useT();
  if (t < ACT.a3 || t >= ACT.a4) return null;
  const d = t - ACT.a3;

  // 海報：2.0 從左滑入（高 820），4.5 縮到高 600，9.5–10.0 淡出
  const slide = outSoft(prog(t, A(2.0), A(2.6)));
  const shrink = inOut(prog(t, A(4.5), A(5.0)));
  const ph = 820 - 220 * shrink;
  const posterOpacity = 1 - prog(t, A(9.5), A(10.0));
  const poster = d >= 2 && d < 10 && (
    <PosterCard {...POSTER} height={ph} style={{ left: POSTER_X - (1 - slide) * 800, top: 470 - ph / 2 - 14, opacity: posterOpacity, transform: `rotate(${-2 * (1 - shrink)}deg)` }} />
  );
  const posterRight = POSTER_X + ph * POSTER.ratio + 28 + 40; // 海報右緣＋留白

  if (d < 2) {
    // 0–2：AI 海報辨識卡 1.6 倍，游標點「上傳海報圖 / PDF 自動辨識」
    return (
      <BrowserWindow w={AI_CARD.w * 1.6} h={AI_CARD.h * 1.6}>
        <RecCrop src={S} r={AI_CARD} zoom={1.6} recT={rec(R2.t('click', 'uploadButton') - 1.0, 0)(t)} />
      </BrowserWindow>
    );
  }
  if (d < 4.5) {
    // 2–4.5：海報滑入，右側同一張卡顯示「解析中...」（實測 6 秒以上的等待，4.5 跳剪）
    const z = (1920 - posterRight - 64) / AI_CARD.w;
    return (
      <>
        {poster}
        <BrowserWindow w={AI_CARD.w * z} h={AI_CARD.h * z} cx={posterRight + (AI_CARD.w * z) / 2}>
          <RecCrop src={S} r={AI_CARD} zoom={z} recT={rec(R2.t('click', 'uploadButton') + 0.6, 2)(t)} />
        </BrowserWindow>
      </>
    );
  }
  if (d < 11) {
    // 4.5–11：AI 結果區塊；6.5 框「新手資訊建議補填」；10.2 點「帶入『建立活動』表單」
    const pr = POSTER_X + 600 * POSTER.ratio + 28 + 40;
    const z = (1920 - pr - 64) / RESULT.w;
    const resT = (x: number) => (x < A(9.5) ? R2.t('parsingEnd') + 0.4 + (x - A(4.5)) : R2.t('click', 'applyButton') - 0.7 + (x - A(9.5))); // A+10.2 按下「帶入」
    const hint = R2.box('missingHint');
    return (
      <>
        {poster}
        <BrowserWindow w={RESULT.w * z} h={RESULT.h * z} cx={d < 10 ? pr + (RESULT.w * z) / 2 : 960 + (pr + (RESULT.w * z) / 2 - 960) * (1 - inOut(prog(t, A(10), A(10.6))))}>
          <RecCrop
            src={S}
            r={RESULT}
            zoom={z}
            recT={Math.min(resT(t), R2.t('click', 'applyButton'))} // 按下後頁面跳到表單，這個框停在按下那一格
            overlay={(zz) => <HighlightBox x={hint.x - 6} y={hint.y - 6} w={Math.min(hint.width, 520) + 12} h={hint.height + 12} start={A(6.5)} end={A(8.5)} zoom={zz} />}
          />
        </BrowserWindow>
      </>
    );
  }
  if (d < 12.2) {
    // 11–12.2：表單頂端綠色提示（只取這一條）
    return (
      <BrowserWindow w={NOTICE.w * 1.5} h={NOTICE.h * 1.5}>
        <RecCrop src={S} r={NOTICE} zoom={1.5} recT={rec(R2.t('box', 'notice'), 11)(t)} cursor={false} />
      </BrowserWindow>
    );
  }
  if (d < 13.5) {
    // 12.2–13.5：活動名稱與亮點摘要（AI 帶入）
    return (
      <BrowserWindow w={TITLE_SUM.w * 1.5} h={TITLE_SUM.h * 1.5}>
        <RecCrop src={S} r={TITLE_SUM} zoom={1.5} recT={rec(R2.t('box', 'titleField'), 12.2)(t)} cursor={false} />
      </BrowserWindow>
    );
  }
  if (d < 16.8) {
    // 13.5–16.8：開始時間是空的，幹部手動輸入 2026/12/10 下午 7:00
    return (
      <BrowserWindow w={START.w * 1.8} h={START.h * 1.8}>
        <RecCrop src={S} r={START} zoom={1.8} recT={rec(R2.t('click', 'startField') - 0.35, 13.5)(t)} />
      </BrowserWindow>
    );
  }
  if (d < 18.5) {
    // 16.8–18.5：地點、單次費用（AI 從海報抽出），各框 0.6 秒
    const loc = R2.box('locationField'), fee = R2.box('feeField');
    return (
      <BrowserWindow w={LOCFEE.w * 1.4} h={LOCFEE.h * 1.4}>
        <RecCrop
          src={S}
          r={LOCFEE}
          zoom={1.4}
          recT={rec(R2.t('box', 'locationField'), 16.8)(t)}
          cursor={false}
          overlay={(z) => (
            <>
              <HighlightBox x={loc.x - 4} y={loc.y - 4} w={loc.width + 8} h={loc.height + 8} start={A(17.0)} end={A(17.6)} zoom={z} />
              <HighlightBox x={fee.x - 4} y={fee.y - 4} w={fee.width + 8} h={fee.height + 8} start={A(17.6)} end={A(18.2)} zoom={z} />
            </>
          )}
        />
      </BrowserWindow>
    );
  }
  // 18.5–22：勾選「我已確認 AI 填入的時間、地點與費用正確」，游標停在發布按鈕上（不按）
  return (
    <BrowserWindow w={CONFIRM.w * 1.6} h={CONFIRM.h * 1.6}>
      <RecCrop src={S} r={CONFIRM} zoom={1.6} recT={Math.min(rec(R2.t('box', 'confirmLabel') + 0.1, 18.5)(t), R2.t('end'))} />
    </BrowserWindow>
  );
};
