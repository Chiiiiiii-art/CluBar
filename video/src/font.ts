import { loadFont } from '@remotion/google-fonts/NotoSansTC';

// Noto Sans TC（OFL），經 @remotion/google-fonts 載入
export const { fontFamily } = loadFont('normal', { weights: ['500', '700'] });

// 品牌大標字 Chiron GoRound TC（DESIGN.md §3／§5.2）：≥72px 的標題卡用它，字幕留 Noto
// 只含影片用字的子集，改文案後跑 node scripts/fetch-display-font.mjs
import { continueRender, delayRender, staticFile } from 'remotion';
export const displayFamily = '"Chiron GoRound TC", ' + fontFamily;
export const display = { fontFamily: displayFamily, fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.12 } as const;
if (typeof document !== 'undefined') {
  const h = delayRender('Chiron GoRound TC');
  new FontFace('Chiron GoRound TC', `url(${staticFile('fonts/chiron-goround-tc.woff2')}) format("woff2")`, { weight: '700' })
    .load()
    .then((f) => { document.fonts.add(f); continueRender(h); })
    .catch((e) => { console.error(e); continueRender(h); });
}
