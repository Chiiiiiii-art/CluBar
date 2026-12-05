# 社團聚 Demo 影片（Remotion V8）

視覺準則：[`../DESIGN.md`](../DESIGN.md) §5；製作回顧：[RETRO.md](./RETRO.md)。

## 設計與結構

定稿版本 **`V8`**（`src/v8/V8.tsx`）：介面全用程式重繪、鏡頭跟隨單一焦點、零說明字卡。配樂 `sub_clair-disco-626295.mp3`（116.0 BPM），剪點對齊 4 拍小節線與曲中三處 `1 2 3 go`。

```text
src/
  index.ts                 Remotion 入口（registerRoot）
  Root.tsx                 註冊 V8（全片）與 V8-Trial（15 秒學生段試作）
  v8/                      V8 程式重繪介面與鏡頭運動（V8.tsx、StudentTrial.tsx）
  components/              ScallopStamp 扇貝模切章
  tokens.ts                語意色彩 token（同步根目錄 src/app/globals.css @theme）
  font.ts                  Chiron GoRound TC（標題子集）＋ Noto Sans TC
  time.ts                  時間與緩動工具
scripts/
  fetch-display-font.mjs   依影片用字更新標題字型子集
  analyze-music.mjs        音訊節拍分析輔助
  review.py                輸出 4×4 切幀表與定格偵測
public/
  brand/                   品牌標誌與片尾 QR Code
  fonts/                   Chiron GoRound TC 子集字型
  music/                   配樂與授權說明（CREDITS.md）
  stills/                  示範作品與海報靜態圖（3 張）
```

## 預覽與渲染

```bash
cd video
npx remotion studio src/index.ts

# 正式渲染（H.264 / yuv420p / bt709 / AAC）
npx remotion render src/index.ts V8 out/clubar-demo-v8.mp4 \
  --codec=h264 --pixel-format=yuv420p --color-space=bt709 --video-bitrate=1200k --x264-preset=slow \
  --audio-codec=aac --audio-bitrate=128k
```
