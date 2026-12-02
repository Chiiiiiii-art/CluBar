# 社團聚 Demo 影片 v6 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 產出約 82 秒、≤10 MB 的 `video/out/clubar-demo-v6.mp4`，內容完全照設計文件第 3 節的第三版腳本。

**Architecture:**
- 錄影：沿用 `video/scripts/rec-lib.mjs`（Playwright 逐格 CDP 擷取），在本機 dev 錄 4 段新素材。
- 合成：在既有 Remotion 專案新增 `V6` composition。字幕、秒數、出處都放在一個資料檔，由測試守門。
- 「以前」的畫面用 token 重演，不用截圖。

**Tech Stack:** Remotion 4、React 19、Playwright（本機快取 Chromium 1248）、node:test（根目錄 `npm test` 用 tsx 跑）。

**Spec:** [docs/superpowers/specs/2026-12-02-demo-video-design.md](../specs/2026-12-02-demo-video-design.md)。文案原則與現行字幕見 [video/plan/13-copy-v3.md](../../../video/plan/13-copy-v3.md)。

## Global Constraints

- 輸出：1920×1080、30fps、H.264、yuv420p、`--color-space=bt709`、faststart、AAC 128k。**檔案 ≤ 10 MB**（目標 ≤ 9.5 MB）。片長 ≤ 90 秒。
- 字幕：停留秒數 ≥ 字數 ÷ 4.5 ＋ 0.5，一則 ≤ 16 字，不可重疊。由既有的 `checkSubtitles()`（`video/src/components/Subtitle.tsx`）丟錯守門；字數含標點。
- 字幕文字逐字照 13-copy-v3.md 的「現行」欄。超過 16 字的，在逗號或刪節號後拆成兩則連續字幕，不改字。
- 顏色只用 `video/src/tokens.ts` 的語意 token。不放 Dcard、IG、FB、LINE 的商標。
- 不出現人氣數字，例如按讚數、卡位人數。圖片保留原比例。
- 介面與 AI 輸出照錄影原樣，不後製改字。學生端不引用任何訪談；學生段唯一的數字是 C1。
- 角落出處逐字照 C1–C4。
- 配樂：`public/music/whistle-happy.mp3`，沿用 `MUSIC` 常數；畫面剪點用 `snap()`，字幕時間不吸附。
- 錄影環境：用 `.claude/launch.json` 的 `clubar-dev-3100` 起 dev，指令前加 `BASE=http://localhost:3100`。

## 時間軸（計畫決定；依 16 字上限拆行後，比腳本長約 3.3 秒）

| 拍 | 長度（秒） | 字幕（拆行以「／」分隔） |
|---|---|---|
| open | 5.0 | 找社團，不如玩社團 |
| s-who | 5.3 | 小安想找人一起畫畫……／但他能去哪裡找？ |
| s-before | 6.0 | Dcard、IG 都翻過，／還是不知道哪一社收新手 |
| s-now1 | 5.0 | 社團聚，一句話幫你找 |
| s-ai | 7.0 | 你說「沒基礎」，／AI 找到寫著「零基礎」的社課 |
| s-rsvp | 5.5 | 時間、地點、費用一頁看完 |
| s-compare | 4.0 | 想去的社團在哪，一句話搞定 |
| o-who | 5.0 | 阿哲接下美術社，／前社長下個月就畢業了 |
| o-before | 7.0 | 其他的，只能一直問前社長 |
| o-box1 | 6.0 | 權限和歷屆活動，跟著職位一起交接 |
| o-box2 | 6.0 | 這學期要跑的流程，／學長姐早就留了提醒 |
| o-box3 | 7.0 | 海報漏寫的，AI 先幫你抓出來 |
| o-compare | 4.5 | 前社長畢業了，社團還記得 |
| close | 4.5 | 找社團，不如玩社團 |
| end | 4.5 | 社團聚｜掃碼試試看 |

合計 82.3 秒。拆成兩則的拍：前一則佔 `minHold(前句)` 秒，後一則接到該拍結束。

## Review Focus

1. **AI 輸出漂移**：推薦理由措辭每次不同，第一張也可能不是美術社。錄影腳本必須檢查，不符就以代碼 2 結束（Task 2）。
2. **錄影改到資料庫**：卡位、交接、流程進度都會寫入本機資料庫。腳本結束時要還原，重跑才會得到同樣的結果（Task 2、3）。
3. **檔案超過 10 MB**：82 秒在舊設定下約 9.4 MB，已貼近上限。渲染後要檢查大小（Task 6）。
4. **拆行後字幕的時間**：後一則必須也滿足 `minHold`。由 Task 1 的測試驗證。
5. **手機版畫面跑版**：學生段用 390×844 錄。錄完要抽幀檢查，確認卡片、按鈕沒有被切掉（Task 2）。

---

### Task 1: 字幕與時間軸資料檔

**Files:**
- Create: `video/src/v6/copy.ts`
- Test: `tests/video-v6-copy.test.ts`

**Interfaces:**
- Produces:
  - `BEATS: { id: string; dur: number; lines: string[]; note?: string }[]`，依上表順序。`note` 為角落出處：`s-before`＝C1、`o-before`＝C2、`s-compare`＝C3。C4「示範資料」整段錄影都放。
  - `beatStart(id: string): number`
  - `V6_SUBS: Sub[]`
  - `V6_TOTAL: number`

- [ ] **Step 1: 寫測試** `tests/video-v6-copy.test.ts`：
  - `checkSubtitles(V6_SUBS)` 不丟錯。
  - `Math.abs(V6_TOTAL - 82.3) < 1e-6`。
  - `V6_SUBS.map(s=>s.text).join('')` 等於上表全部字幕去掉「／」後相連。
  - `BEATS.find(b=>b.id==='s-before').note === '中央大學 119 個社團的官方簡介，寫到「零基礎」的：0 個'`。
- [ ] **Step 2:** `npm test`，預期 FAIL（找不到模組）。
- [ ] **Step 3:** 實作 `copy.ts`。從 `../components/Subtitle` 匯入 `minHold`、`Sub`。
- [ ] **Step 4:** `npm test`，預期全部 PASS。
- [ ] **Step 5:** Commit：`feat(video): v6 字幕與時間軸資料`

### Task 2: 學生段錄影（手機）

**Files:**
- Modify: `video/scripts/rec-lib.mjs`：`openBrowser({ w = W, h = H } = {})`，`recorder` 擷取尺寸跟著 viewport。
- Create: `video/scripts/rec-v6-student.mjs`，輸出到 `public/rec/v6-student/`。

**Interfaces:**
- Produces：manifest 標記 `searchbox`、`artCard`、`aiReason`、`beginnerTag`、`rsvpButton`、`rsvpDone`，供 Task 5 對位與加高亮框。

- [ ] **Step 1:** 先跑 `node scripts/rec-r1.mjs`，確認沒有預設參數的 `openBrowser()` 行為不變（W/H 1280×800）。
- [ ] **Step 2:** 寫腳本，以 390×844 錄製：
  1. 開首頁，搜「想學畫畫，但完全沒基礎」。
  2. 確認第一張卡的社團是「中大松風美術與插畫社」，理由含「零基礎」；不符就 `process.exit(2)`。
  3. 點卡片進入貼文，再進相關活動 `ncu-art-01`。活動頁才有「零基礎可」，這是計畫的決定。
  4. 以 `student-member@gmail.com` 登入後按「卡位」，等「已卡位」出現。
  5. 結束時取消卡位，做法照 `rec-r3.mjs`。
- [ ] **Step 3:** 執行：`cd video && BASE=http://localhost:3100 node scripts/rec-v6-student.mjs`，預期結束代碼為 0。
- [ ] **Step 4:** 抽 5 格看圖，確認沒有跑版，畫面上也沒有人氣數字。
- [ ] **Step 5:** Commit 腳本。錄影格不進 git，照既有 `public/rec` 慣例。

### Task 3: 幹部段錄影（桌機 1280×800）

**Files:**
- Create: `video/scripts/rec-v6-officer.mjs`，輸出三段：`public/rec/v6-handover/`、`v6-procedures/`、`v6-poster/`。

錄影前的準備用 API 完成，不入鏡：前社長 `ncu-photo-editor@ncu.edu.tw` 呼叫 `POST /api/clubs/ncu-art/handovers` 建立交接。接任人用 seed 裡一個尚非美術社幹部的帳號，執行者自選並寫在腳本頂端。

- [ ] **Step 1:** 錄 `v6-handover`：接任人登入，接受交接（`POST /api/handovers/[id]/respond`，action `accept`），進入管理後台，看到「你的權限：社長」。標記 `roleBadge`。
- [ ] **Step 2:** 錄 `v6-procedures`：首頁出現本學期流程提示，點開流程，看到承辦單位與「辦過的人提醒你」。標記 `procedureCard`、`tip`。
- [ ] **Step 3:** 錄 `v6-poster`：在發文分頁上傳 `examples/posts/美術社行事曆.jpg`。斷言 `missing_beginner_fields` 含「零基礎可否」，不符就以代碼 2 結束。標記 `missingFields`。
- [ ] **Step 4:** 結束時還原：用新社長身分把社長交回原帳號，並清除這次錄影寫入的流程進度。重跑一次，確認兩次結果相同。
- [ ] **Step 5:** 執行與看圖，做法同 Task 2。完成後 Commit。

### Task 4: 重演元件

**Files:**
- Create: `video/src/components/ChannelHop.tsx`：兩個 token 色塊分別標「Dcard」「IG」（純文字，不用商標），貼文卡片一張張滑過，最後停在「？」。
- Create: `video/src/components/HandoverBox.tsx`：`({ items: string[]; checks: [string,string,string]; done: number })`。B7 的三樣物品，加上 B8 的三個問號；`done` 個問號換成打勾，用 `spark` 底。
- Create: `video/src/components/CompareCard.tsx`：`({ before: string; after: string; at: number })`，左邊劃掉、右邊浮現。
- Create: `video/src/components/EndCard.tsx`：QR 圖、網址、隊名 Chiiiiiii-art。

- [ ] **Step 1:** 在 `Root.tsx` 為每個元件各加一個 3 秒的 `Still`／`Composition`，開 `npx remotion studio src/index.ts` 逐一看過。
- [ ] **Step 2:** 跑 `npm test`，確認 `tests/ui-design-tokens.test.ts` 沒有掃到 hex。如果守門沒有涵蓋 `video/`，就人工 grep `#[0-9a-f]{3,6}`，預期新檔案 0 筆。
- [ ] **Step 3:** Commit。

### Task 5: 組成 V6 composition

**Files:**
- Create: `video/src/v6/V6.tsx`：依 `BEATS` 排 `Sequence`。學生段的錄影放左、字幕放右；幹部段的錄影滿版、字幕放下方。高亮框用 `HighlightBox`，固定 `spark` 底，對準 manifest 標記。
- Modify: `video/src/Root.tsx`：新增 `V6` composition，長度 `Math.round(V6_TOTAL*30)`。

- [ ] **Step 1:** 收尾的 `close` 拍：把 `s-ai` 的「零基礎」高亮，和 `o-box3` 的「零基礎可否」高亮並排，中間放 Logo。
- [ ] **Step 2:** 等 AI 回應的那段錄影要剪短，搜尋框打字也要剪短，讓每拍都塞進上表的秒數。
- [ ] **Step 3:** 渲染低解析預覽：`npx remotion render src/index.ts V6 out/v6-preview.mp4 --scale=0.5`。然後檢查：
  - 每拍的畫面與字幕都對上腳本
  - 角落出處出現在對的拍
  - 錄影段都有 C4「示範資料」
- [ ] **Step 4:** Commit。

### Task 6: 正式渲染與交件檢查

**Files:**
- Modify: `video/README.md`：補上 v6 的錄影與渲染指令。

- [ ] **Step 1:** `npx remotion render src/index.ts V6 out/clubar-demo-v6.mp4 --codec=h264 --pixel-format=yuv420p --color-space=bt709 --video-bitrate=1000k --x264-preset=slow --audio-codec=aac --audio-bitrate=128k`
- [ ] **Step 2:** 用 `npx remotion ffprobe out/clubar-demo-v6.mp4` 確認：
  - 1920×1080、30fps、yuv420p、bt709
  - 片長約 82.3 秒
  - 檔案 ≤ 9.5 MB；超過就把 bitrate 降 100k 重渲
- [ ] **Step 3:** 靜音完整看一遍，逐條對照 Global Constraints。另外抽 1 秒、40 秒、80 秒三格截圖，交給使用者看。
- [ ] **Step 4:** Commit README 與計畫勾選狀態。成片放 `out/`，不進 git。

## 開工前需要使用者提供

- **片尾 QR 與網址要用的正式站網址。** 行政流程要先部署上線，評審掃碼才看得到；在拿到網址前，Task 4 的 EndCard 先放占位字。
