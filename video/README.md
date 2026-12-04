# 社團聚 Demo 影片（Remotion）

規格：`docs/competition/video-brief.md`；視覺準則：`DESIGN.md` §5；製作回顧：[RETRO.md](./RETRO.md)。

## 版本與 Composition（`src/Root.tsx`）

- **`V8`（現行主版本，`src/v8/V8.tsx`）**：介面全用程式重繪、鏡頭跟隨單一焦點、零說明字卡；配樂 `sub_clair-disco-626295.mp3`（116.0 BPM），剪點嚴格對齊 4 拍小節線與曲中三處 `1 2 3 go`。
- **`V7`（三幕版，`src/v7/V7.tsx`）**：學生找得到／幹部傳得下／社團走出去，搭配 `sfx/` 程式合成音效母帶 `public/audio/v7-mix.wav`。
- **`V6`（實機錄影重演版，`src/v6/V6.tsx`）**：手機＋桌機分段錄影與貼紙重演，字幕時間軸由根目錄 `tests/video-v6-copy.test.ts` 自動守門。
- **`Full` / `Sample`**：早期《119 張貼紙》原型與 10 秒樣片。

## 結構

```
src/
  index.ts          Remotion 入口（registerRoot）
  Root.tsx          所有 Composition 註冊表（V8、V7、V6、Full、Sample 與元件預覽）
  v8/               V8 程式重繪介面與鏡頭運動（V8.tsx、StudentTrial.tsx）
  v7/               V7 三幕時間軸與文案（V7.tsx、copy.ts）
  v6/               V6 錄影重演與音效對位（V6.tsx、copy.ts、V6Sfx.tsx）
  tokens.ts         色彩 token 對照（同步根目錄 src/app/globals.css @theme）
  font.ts           Chiron GoRound TC（標題）＋ Noto Sans TC（內文／字幕）
  subtitle-rules.ts 字幕字數與停留秒數純函式（由 npm test 守門）
  components/       ScallopStamp、EntryStub、CompareCard、HandoverBox、EndCard 等共用元件
sfx/                Python 程式合成音效引擎與 LUFS 母帶混音（python -m sfx）
scripts/            Playwright 實機錄影與音訊節拍分析腳本
plan/               分鏡演進、配樂候選與 API 探測紀錄
public/             配樂（見 public/music/CREDITS.md）、混音母帶與靜態素材
```

## 預覽與正式渲染

```bash
cd video
npx remotion studio src/index.ts

# 渲染現行主版本 V8（H.264 / yuv420p / bt709 / AAC）
npx remotion render src/index.ts V8 out/clubar-demo-v8.mp4 \
  --codec=h264 --pixel-format=yuv420p --color-space=bt709 --video-bitrate=1200k --x264-preset=slow \
  --audio-codec=aac --audio-bitrate=128k
```

`--color-space=bt709` 必加，避免輸出落入 `yuvj420p` 全幅色域；`out/` 與 `public/rec/` 已列入 `.gitignore` 不進版控。

## 實機錄影腳本（V6／V7 素材重錄用）

需先啟動本機站台（若 3000 埠被占用，可用 `.claude/launch.json` 的 `clubar-dev-3100` 並加上 `BASE=http://localhost:3100`）：

```bash
cd video
BASE=http://localhost:3100 node scripts/rec-v6-student.mjs
BASE=http://localhost:3100 node scripts/rec-v6-officer.mjs
```
