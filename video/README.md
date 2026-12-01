# 社團聚 Demo 影片（Remotion）

規格：`docs/competition/video-brief.md`；分鏡：`plan/04-storyboard.md`（《119 張貼紙》，82 秒）。

## 結構

```
src/
  index.ts          entry（registerRoot）
  Root.tsx          Composition：Full（2460 格）、Sample（Full 的 14.0–24.0 秒，300 格）
  Full.tsx          全片時間軸＋字幕表（載入時驗停留秒數）
  tokens.ts         色彩 token 對照（只抄 src/app/globals.css @theme 的語意 token）
  font.ts           Noto Sans TC（@remotion/google-fonts）
  time.ts           useT()＝全片絕對秒數、緩動（ease-spring 等）
  timeline.ts       配樂常數（MUSIC）、拍點吸附 snap()、第一幕剪點 CUT（分析見 plan/05-music-map.md）
  components/       A1 ScallopStamp、A2 StampWall、A3 EntryStub、A4 Flicker、A5 PeelReveal、
                    A6 Subtitle、A7 SourceNote／A8 CornerNote（Notes.tsx）、A9 ZoomPan、A12 Cursor（Recording.tsx）
  scenes/           Act1（0–21）、Act2（21–25 搜尋框錄影）、Placeholder（未做段落）、r1.ts（錄影資料）
scripts/rec-r1.mjs  R1 語意探索錄影（Playwright＋CDP）
public/music/       配樂（Pixabay Content License，見 plan/05-music-map.md）
public/rec/r1/      R1 錄影格（2560×1600 JPEG，相同畫面去重）＋ manifest.json
```

元件一律用「全片秒數」寫時間；Sample 把畫面平移 420 格，配樂用 `<Music fromFrame={420}>` 另外對位（不放進負 from 的 Sequence，否則音量包絡會錯位）。

## 錄影

需要本機 `npm run dev`（localhost:3000）在跑。Chromium 用本機快取的 1248 版（見 `plan/scout/common.mjs`），不下載瀏覽器。

```bash
cd video
node scripts/rec-r1.mjs   # 前三張不是 創遊社／美術社／創遊社、前兩張含數字、或兩張卡不在畫面內，以代碼 2 結束（重跑即可，查詢句不換）
node scripts/rec-r2.mjs   # 核對開始時間原本是空的、地點、費用 350
node scripts/rec-r3.mjs   # 結束時一定把報名設回取消
```

- 逐格 `Page.captureScreenshot`（scale 2），用虛擬時間每格 1/30 秒；headless screencast 只給 1280×800，不夠放大。
- 注入 CSS 隱藏 Next.js dev 指示器，只影響錄影畫面。
- 游標不在擷取畫面裡，manifest 記錄路徑與點擊，`Cursor` 重畫。

## 渲染

```bash
cd video
npx remotion studio src/index.ts      # 預覽
npx remotion render src/index.ts Sample out/sample-v2.mp4 \
  --codec=h264 --pixel-format=yuv420p --color-space=bt709 --video-bitrate=1200k --x264-preset=slow \
  --audio-codec=aac --audio-bitrate=128k
npx remotion ffprobe out/sample-v2.mp4
```

`--video-bitrate=1200k` 在樣片實得約 790 kb/s（x264 ABR 會低於設定）。`--color-space=bt709` 必加，否則輸出是 yuvj420p（全幅色域），不合規格。faststart 已是預設（moov 在檔頭）。

## 尚未做

- 第一幕 v2（延長約 2.9 秒）尚未套用；套用時改 `src/timeline.ts` 的 ACT，第二幕以後會跟著平移，字幕表另改。
