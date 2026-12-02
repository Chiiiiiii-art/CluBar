# 社團聚 Demo 影片 v6 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **這份計畫要能獨立執行。** 執行者沒有參與先前的討論，所以本文件已經寫進所有決定。動工前請讀完「背景」到「時間軸與分鏡」。沒寫到的地方，回到第 0 節的五題判斷。規範與本文件衝突時，以本文件為準，並在交付說明中寫出來。

**Goal:** 在 2026-12-04 23:59 前交出 `video/out/clubar-demo-v6.mp4`：約 83 秒、≤ 10 MB，內容照本計畫的分鏡。

**Architecture:**
- 錄影：沿用 `video/scripts/rec-lib.mjs`，用 Playwright 逐格 CDP 擷取，在本機 dev 站錄 4 段素材。
- 合成：在既有的 Remotion 專案（`video/`）新增 `V6` composition。字幕、秒數、出處都放在一個資料檔，由測試守門。
- 「以前」的畫面用品牌 token 做簡單動畫重演，不用真實網站截圖。

**Tech Stack:** Remotion 4、React 19、Playwright（本機快取的 Chromium 1248）、node:test（根目錄 `npm test` 用 tsx 跑 `tests/*.test.ts`）。

**Spec:** [docs/superpowers/specs/2026-12-02-demo-video-design.md](../specs/2026-12-02-demo-video-design.md)（設計與證據）、[video/plan/13-copy-v3.md](../../../video/plan/13-copy-v3.md)（現行文案與文案原則）。

---

## 背景（執行者必讀）

**產品：** 社團聚（CluBar），大專社團的內容探索與交流平台。網站導覽列是「別的聚」（探索）、「一起聚」（跨校）、「我的聚」（我的社團）。用語一律照網站現行介面，不用「作品流」等舊稱。

**這支片給誰看：** 比賽評審，第一次看，而且**多半靜音**。評審沒有我們的任何脈絡。

**「好」的標準：** 評審看完一次，不看簡報，就要答得出下面五題。每一拍都要能指出它在回答哪一題；答不出來的那一拍就刪掉。

| # | 評審要答得出 | 片中靠什麼回答 |
|---|---|---|
| Q1 | 誰卡住了？卡在哪？現在他們怎麼做？ | 學生在 Dcard、IG 之間找；新社長拿到的交接物 |
| Q2 | AI 做了什麼？沒有 AI 會怎樣？ | 白話一句話就找到對的社團；海報丟進去，AI 抓出漏寫的新手資訊 |
| Q3 | 產品怎麼運作？是真的嗎？ | 真實操作錄影，一條完整路徑走到底 |
| Q4 | 用了以後有什麼不同？ | 每段結尾的前後對照，加上錄影實測的秒數 |
| Q5 | 一句話說得出這是什麼嗎？ | 開場和收尾的同一句 tagline |

**全片主線：** 「零基礎」。學生想知道零基礎能不能去；AI 讀懂「沒基礎」就是「零基礎」；社長上傳海報時，AI 提醒他漏寫了「零基礎可否」。只要「零基礎」出現在畫面上，都用同一種高亮框（`spark` 底），讓觀眾自己把兩段連起來。

**已驗證的事實（2026-12-03，本機 dev，真實 AI）：**
- 搜「想學畫畫，但完全沒基礎」4 次，第一張都是「中大松風美術與插畫社」的星空作品。推薦理由第一句都是「明確標示零基礎也能參加」，後半句每次不同。
- `examples/posts/美術社行事曆.jpg` 跑海報抽取 4 次，每次的 `missing_beginner_fields` 都是 `["零基礎可否","非社員可否","時數"]`。介面顯示「新手資訊建議補填：零基礎可否、非社員可否、時數」。截圖：`video/plan/screens/ai-cal3-04-result.png`。
- 119 個中大社團的官方簡介（`docs/competition/data/ncu-clubs.csv`）裡，寫到「零基礎」的有 0 個。
- 「零基礎可」標籤在**活動頁**（`EventPageClient.tsx`），社團頁沒有。

**誠實規則：**
- 只有幹部訪談（n=3）是真人訪談；學生端的訪談全是模擬，片中不得引用。
- 只有美術社、創遊社同意讓內容入鏡。其他社團（天文社、熱舞社、喵喵社、攝影社等）的卡片不可入鏡，用裁切或構圖避開。

**第一次看的人要看得懂：**
- 每個符號第一次出現就要有圖例。例如交接箱上的問號，要標「還要問人的事」。
- 字幕要寫完整的主詞和動作，不用省略句。
- 角落出處要寫出數字是怎麼來的。

**配樂：** 沿用 Whistle Happy（`video/public/music/whistle-happy.mp3`，Pixabay），輕鬆、有律動。不要換成空靈或太衝的曲子。

## Global Constraints

- **輸出規格：** 1920×1080、30fps、H.264、yuv420p、`--color-space=bt709`、faststart、AAC 128k。檔案 ≤ 10 MB，目標 ≤ 9.5 MB。片長 ≤ 90 秒。
- **字幕停留：** 停留秒數 ≥ 字數 ÷ 4.5 ＋ 0.5；一則 ≤ 16 字，字數含標點；字幕不可重疊。
- **字幕文字：** 逐字照下方分鏡表，不可自行改寫。如果需要改字，先問使用者。
- **顏色：** 只用 `video/src/tokens.ts` 的語意 token，不寫 hex。不放 Dcard、IG、FB、LINE 的商標，只用文字名稱。
- **畫面內容：** 不出現人氣數字，例如按讚數、卡位人數、追蹤數。作品與海報保留原比例，不裁切。
- **AI 輸出：** 介面與 AI 輸出照錄影原樣，不後製改字。
- **錄影環境：** 本機的 3000 埠被占用，所以用 `.claude/launch.json` 的 `clubar-dev-3100` 起 dev（也可在 Claude 桌面版用 preview_start `clubar-dev-3100`）。錄影指令前加 `BASE=http://localhost:3100`。
- **登入：** 用 `/login` 頁的「測試帳號」按鈕。做法照 `video/plan/scout/common.mjs` 的 `login()`，不輸入密碼。
- **測試帳號：**
  - 學生小安：`student-member@gmail.com`
  - 美術社前社長：`ncu-photo-editor@ncu.edu.tw`，seed 中是 `ncu-art` 的社長
  - 接任的阿哲：`student-verified@ncu.edu.tw`
- **交付前檢查：** 根目錄的 `npm run typecheck` 與 `npm test` 必須通過。

## 時間軸與分鏡

超過 16 字的字幕，在逗號或刪節號後拆成兩則，表中以「／」分隔。前一則停 `minHold(前句)` 秒，後一則接到該拍結束。為了讓拆開的字幕停夠時間，片長從腳本的 79 秒調成 82.6 秒，這是計畫的決定。

| 拍 id | 秒（起） | 長 | 畫面 | 字幕 | 標籤、出處 | 答 |
|---|---|---|---|---|---|---|
| open | 0.0 | 5.0 | Logo 字標，然後快切兩個鏡頭：手機上的「別的聚」（只露美術社、創遊社卡片），以及桌機上的美術社管理後台 | 找社團，不如玩社團 | B1「社團聚｜專屬於社團的社團」 | Q5 |
| s-who | 5.0 | 5.3 | 人物圖示 | 小安想找人一起畫畫……／但他能去哪裡找？ | B2「大一，開學第二週」 | Q1 |
| s-before | 10.3 | 6.2 | **ChannelHop 重演**：「Dcard」「IG」兩個 token 色塊輪流切換，貼文一篇篇滑過，最後停在「？」。不寫數字 | Dcard、IG 都翻過，／還是不知道哪一社收新手 | 角落 C1「中央大學 119 個社團的官方簡介，寫到「零基礎」的：0 個」 | Q1 |
| s-now1 | 16.5 | 5.0 | **錄影 v6-student**：在搜尋框打「想學畫畫，但完全沒基礎」，送出 | 社團聚，一句話幫你找 | C4「示範資料」 | Q2 |
| s-ai | 21.5 | 7.0 | 美術社星空作品卡出現，保留原比例。高亮框框住推薦理由中的「零基礎也能參加」；切到貼文後，高亮「不必擔心自己零基礎」 | 你說「沒基礎」，／AI 找到寫著「零基礎」的社課 | C4 | Q2 |
| s-rsvp | 28.5 | 5.5 | 活動頁（`ncu-art-01`）：時間、地點、費用；高亮「零基礎可」；按「卡位」後出現「已卡位」 | 時間、地點、費用一頁看完 | C4 | Q3 |
| s-compare | 34.0 | 4.0 | **CompareCard**：左邊「Dcard、IG：不知道哪一社收新手」劃掉；右邊「一句話：找到美術社，N 秒報名」 | 想去的社團在哪，一句話搞定 | C3「錄影實測」 | Q4 |
| o-who | 38.0 | 5.1 | 人物圖示 | 阿哲接下美術社，／前社長下個月就畢業了 | B6「接任當天」 | Q1 |
| o-before | 43.1 | 7.0 | **HandoverBox 重演**：箱子打開，只有出納盒、帳本、一頁說明，浮出三個問號 | 其他的，只能一直問前社長 | B7「出納盒／帳本／一頁說明」；B8「發文權限？／學校流程？／新生想知道什麼？」；圖例「？＝還要問人的事」；C2「3 位社團幹部訪談都提到」 | Q1 |
| o-box1 | 50.1 | 6.0 | **錄影 v6-handover**：接受交接，管理後台顯示「你的權限：社長」，看得到歷屆活動。交接箱縮到右上角，第一個問號變成打勾 | 權限和歷屆活動，跟著職位一起交接 | C4 | Q3 |
| o-box2 | 56.1 | 6.0 | **錄影 v6-procedures**：首頁提示這學期要辦的流程，點開後看到承辦單位、做法、「辦過的人提醒你」。第二個問號變成打勾 | 這學期要跑的流程，／學長姐早就留了提醒 | C4 | Q3 |
| o-box3 | 62.1 | 7.0 | **錄影 v6-poster**：上傳美術社行事曆海報，AI 讀出地點、費用。高亮「新手資訊建議補填：零基礎可否、非社員可否、時數」。第三個問號變成打勾 | 海報漏寫的，AI 先幫你抓出來 | C4 | Q2 |
| o-compare | 69.1 | 4.5 | 交接箱三個打勾。CompareCard：左邊「以前：一直問前社長」劃掉；右邊「現在：社團自己記得」 | 前社長畢業了，社團還記得 | — | Q4 |
| close | 73.6 | 4.5 | s-ai 與 o-box3 的兩個「零基礎」高亮並排，中間放 Logo | 找社團，不如玩社團 | — | Q5 |
| end | 78.1 | 4.5 | **EndCard**：QR code、網址、隊名 Chiiiiiii-art | 社團聚｜掃碼試試看 | B11 | Q5 |

合計 82.6 秒。

**C3 的 N 秒：** 從 v6-student 錄影的虛擬時間算，起點是送出搜尋，終點是出現「已卡位」，減掉成片剪掉的 AI 等待時間。換句話說，只算使用者自己的操作時間。數字四捨五入到整數。

## Review Focus

1. **AI 輸出漂移：** 第一張卡可能不是美術社，或推薦理由不含「零基礎」。錄影腳本遇到這種情況要以代碼 2 結束，不換查詢句，直接重跑（Task 3）。
2. **錄影改到資料庫：** 卡位、交接、流程進度都會寫入本機資料庫。腳本結束時要還原，而且連跑兩次要得到相同結果（Task 3、4）。
3. **不同意入鏡的社團：** 首頁的「本週可參加」和「社團動態」會出現其他社團。抽幀時逐格確認，只能看到美術社、創遊社（Task 3、4、6）。
4. **檔案超過 10 MB：** 83 秒照舊設定約 9.5 MB，已經貼近上限。渲染後要檢查大小（Task 7）。
5. **拆行後的字幕：** 拆出來的後一則也必須滿足 `minHold`。由 Task 1 的測試鎖住。

---

### Task 1: 把字幕規則抽成純函式

**為什麼要做：** `video/src/components/Subtitle.tsx` 會匯入字型與 remotion。根目錄的測試直接匯入它，會連帶載入這些東西，所以先把規則抽出來。

**Files:**
- Create: `video/src/subtitle-rules.ts`：把 `Sub`、`charCount`、`minHold`、`checkSubtitles` 原樣搬過來。
- Modify: `video/src/components/Subtitle.tsx`：改成從 `../subtitle-rules` 匯入，再 re-export。既有的匯入點都不改。
- Test: `tests/video-subtitle-rules.test.ts`

**Interfaces:**
- Produces：`video/src/subtitle-rules.ts` 匯出 `type Sub = { start: number; end: number; text: string }`、`charCount(s: string): number`、`minHold(s: string): number`、`checkSubtitles(subs: Sub[]): Sub[]`。

- [x] **Step 1：寫測試。**
  - `charCount('Dcard、IG 都翻過，') === 12（空白不算，標點算）`
  - `minHold('找社團，不如玩社團')` 約等於 `9/4.5+0.5`
  - 17 字的字幕會被 `checkSubtitles` 丟錯
  - 停留太短的字幕也會丟錯
- [x] **Step 2：** 執行 `npm test`，預期 FAIL：找不到模組。
- [x] **Step 3：** 搬移規則，`Subtitle.tsx` 改成 re-export。
- [x] **Step 4：** 執行 `npm test` 與 `npm run typecheck`，預期都 PASS。然後 `cd video && npx remotion render src/index.ts Sample out/_t.mp4 --frames=0-1`，確認舊片仍能渲染。
- [x] **Step 5：** Commit：`refactor(video): 字幕規則抽成純函式`

### Task 2: 字幕與時間軸資料檔

**Files:**
- Create: `video/src/v6/copy.ts`
- Test: `tests/video-v6-copy.test.ts`

**Interfaces:**
- Consumes：Task 1 的 `minHold`、`Sub`、`checkSubtitles`。
- Produces：
  - `BEATS: { id: string; dur: number; lines: string[]; labels?: string[]; note?: string }[]`：依分鏡表順序，`lines` 是拆好的字幕。
  - `beatStart(id: string): number`
  - `V6_SUBS: Sub[]`
  - `V6_TOTAL: number`
  - `DEMO_NOTE = '示範資料'`

- [x] **Step 1：寫測試。**
  - `checkSubtitles(V6_SUBS)` 不丟錯。
  - `Math.abs(V6_TOTAL - 82.6) < 1e-6`。
  - 每一拍的起點等於分鏡表「秒（起）」欄。
  - 字幕全文等於分鏡表字幕欄去掉「／」後相連。測試內寫死全部 15 拍的字串。
  - `s-before`、`o-before`、`s-compare` 三拍的 `note` 逐字等於 C1、C2、C3。
- [x] **Step 2：** 執行 `npm test`，預期 FAIL。
- [x] **Step 3：** 實作 `copy.ts`。
- [x] **Step 4：** 執行 `npm test`，預期 PASS。
- [x] **Step 5：** Commit：`feat(video): v6 字幕與時間軸資料`

### Task 3: 學生段錄影（手機 390×844）

**Files:**
- Modify: `video/scripts/rec-lib.mjs`：
  - `openBrowser({ w = W, h = H } = {})`
  - `recorder(ctx, page, name, { start, w, h })`：擷取尺寸跟著 viewport。
  - 不傳參數時，行為和現在完全一樣。
- Create: `video/scripts/rec-v6-student.mjs`，輸出到 `video/public/rec/v6-student/`。

**Interfaces:**
- Produces：manifest 的 `marks` 含 `searchbox`、`artCard`、`aiReason`、`postBeginner`、`beginnerTag`、`rsvpButton`、`rsvpDone`，每個標記有元素的方框與時間。`log` 含 `submitAt`、`rsvpDoneAt` 兩個虛擬秒數，供 C3 計算。

- [x] **Step 1：** 先跑 `BASE=http://localhost:3100 node scripts/rec-r1.mjs`，確認沒有傳參數時舊腳本照常運作。
- [x] **Step 2：** 寫錄影腳本，參考 `rec-r1.mjs` 與 `rec-r3.mjs` 的寫法：
  1. 以 `student-member@gmail.com` 登入，回到首頁。先登入，卡位時才不用中斷。
  2. 在搜尋框打「想學畫畫，但完全沒基礎」，送出。
  3. 斷言第一張卡的社團名是「中大松風美術與插畫社」，而且推薦理由含「零基礎」。不符就 `process.exit(2)`。
  4. 點卡片進入貼文，標記「不必擔心自己零基礎」所在的段落。
  5. 進相關活動 `ncu-art-01`，標記「零基礎可」，按「卡位」，等「已卡位」出現。
  6. 結束時取消卡位，做法照 `rec-r3.mjs`。
- [x] **Step 3：** 執行 `cd video && BASE=http://localhost:3100 node scripts/rec-v6-student.mjs`，預期結束代碼 0。連跑兩次，第二次也要是 0。
- [x] **Step 4：** 每段標記附近抽 1 格看圖，確認：
  - 沒有跑版
  - 沒有人氣數字
  - 只看得到美術社、創遊社
- [x] **Step 5：** Commit 腳本與 `rec-lib.mjs`。錄影格不進 git，照既有 `public/rec` 的慣例。

### Task 4: 幹部段錄影（桌機 1280×800）

**Files:**
- Create: `video/scripts/rec-v6-officer.mjs`，輸出 `video/public/rec/v6-handover/`、`v6-procedures/`、`v6-poster/`。

**Interfaces:**
- Produces：
  - `v6-handover` marks：`roleBadge`（「你的權限：社長」）、`pastEvents`
  - `v6-procedures` marks：`procedureHint`、`procedureCard`、`tip`
  - `v6-poster` marks：`uploadButton`、`missingFields`

- [x] **Step 1：準備交接，不入鏡。** 以前社長身分呼叫 `POST /api/clubs/ncu-art/handovers`，body 為 `{ to_campus_email: 'student-verified@ncu.edu.tw' }`，取得交接 id。
- [x] **Step 2：錄 `v6-handover`。** 以接任人登入，找到交接邀請並接受。這是 `POST /api/handovers/[id]/respond`，action 為 `accept`；入鏡的要是介面上的按鈕，不是直接呼叫 API。接著進 `/clubs/ncu-art/manage`，看到「你的權限：社長」與歷屆活動。
- [x] **Step 3：錄 `v6-procedures`。** 回首頁，看到本學期流程提示，點開後展開一項流程，看得到承辦單位、做法、「辦過的人提醒你」。如果目前沒有學長姐提醒的種子資料，先跑 `npm run db:seed-procedures`。
- [x] **Step 4：錄 `v6-poster`。** 在管理後台的「發文」分頁上傳 `examples/posts/美術社行事曆.jpg`，攔截 `/api/ai/draft-from-raw` 的回應。如果 `missing_beginner_fields` 不含「零基礎可否」，就 `process.exit(2)`。不要按任何發布按鈕。
- [x] **Step 5：還原。** 用新社長身分建立交接，交回 `ncu-photo-editor@ncu.edu.tw` 並接受。再清除這次錄影寫入的流程進度。接著連跑兩次，確認兩次都成功，而且畫面一致。
- [x] **Step 6：** 執行、抽幀檢查，做法同 Task 3 的 Step 3–4。然後 Commit。

### Task 5: 重演與圖卡元件

**Files：** 全部放在 `video/src/components/`。先參考既有的 `Subtitle.tsx`、`HighlightBox.tsx`、`Notes.tsx`、`Recording.tsx`、`BrowserWindow.tsx`，能用就用。

- Create: `ChannelHop.tsx`：`({ at: number })`。兩個 token 色塊上的純文字「Dcard」「IG」，輪流切換；貼文卡（灰色占位條）一張張滑過，最後停在大大的「？」。
- Create: `HandoverBox.tsx`：`({ items: string[]; asks: [string, string, string]; done: 0|1|2|3; compact?: boolean })`。
  - `items` 是 B7 的三樣物品，`asks` 是 B8 的三個問題，旁邊附圖例「？＝還要問人的事」。
  - 前 `done` 個問號換成打勾，打勾用 `spark` 底。
  - `compact` 為 true 時，縮到右上角。
- Create: `CompareCard.tsx`：`({ before: string; after: string; at: number })`。左邊的字被劃掉，右邊的字浮現。
- Create: `PersonTag.tsx`：`({ name: string; tag: string })`。顯示人物圖示與標籤（B2、B6）。
- Create: `EndCard.tsx`：`({ url: string; qrSrc: string })`。QR 圖、網址、隊名 Chiiiiiii-art。
  - QR 圖用使用者提供的 `video/public/brand/qr-v6.png`（已進 git），內容已解碼確認為 `https://clubar-kappa.vercel.app/`。放大時用 `image-rendering: pixelated`，保持清晰。
  - 畫面上的網址文字寫 `clubar-kappa.vercel.app`。

- [x] **Step 1：** 在 `Root.tsx` 為每個元件各加一個 3 秒的預覽 composition（`Preview-ChannelHop` 等）。開 `npx remotion studio src/index.ts` 逐一看過。
- [x] **Step 2：** 用 `grep -rnE "#[0-9a-fA-F]{3,6}\b" video/src/components video/src/v6`，預期新檔案 0 筆。
- [x] **Step 3：** 抽一張預覽靜幀給使用者看，確認圖例看得懂。然後 Commit。

### Task 6: 組成 V6 composition

**Files:**
- Create: `video/src/v6/V6.tsx`：依 `BEATS` 排 `Sequence`。
  - 學生段：手機錄影放在畫面左側的手機框裡，字幕放右側。
  - 幹部段：錄影放在 `BrowserWindow` 裡滿版，字幕放下方。
  - 高亮框都用 `HighlightBox`，固定 `spark` 底，對準 manifest 的標記。
  - 配樂用 `MUSIC` 常數；畫面剪點用 `snap()`，字幕時間不吸附；片尾 1 秒淡出。
- Modify: `video/src/Root.tsx`：新增 `V6` composition，長度 `Math.round(V6_TOTAL * 30)`，載入時呼叫 `checkSubtitles(V6_SUBS)`。

- [x] **Step 1：** 錄影只放「有在動」的部分：剪掉 AI 等待，打字可以加速，但最快 2 倍。每拍都要塞進分鏡表的秒數。
- [x] **Step 2：** `close` 拍：從 s-ai 與 o-box3 各取一張帶高亮的靜幀，並排，中間放 Logo。
- [x] **Step 3：** 依 Task 3 manifest 的 `log` 算出 C3 的 N 秒，寫進 `CompareCard` 的 `after` 字串。算法見分鏡表下方說明。
- [x] **Step 4：** 渲染預覽：`npx remotion render src/index.ts V6 out/v6-preview.mp4 --scale=0.5`。對照分鏡表逐拍檢查：
  - 畫面
  - 字幕
  - 標籤
  - 角落出處
  - 錄影段都有 C4「示範資料」
- [x] **Step 5：** Commit。

### Task 7: 正式渲染與交件檢查

**Files:**
- Modify: `video/README.md`：補上 v6 的錄影與渲染指令，以及 3100 埠的說明。

- [x] **Step 1：** 渲染：
  ```bash
  npx remotion render src/index.ts V6 out/clubar-demo-v6.mp4 --codec=h264 --pixel-format=yuv420p --color-space=bt709 --video-bitrate=1000k --x264-preset=slow --audio-codec=aac --audio-bitrate=128k
  ```
- [x] **Step 2：** 執行 `npx remotion ffprobe out/clubar-demo-v6.mp4`，確認：
  - 1920×1080、30fps、yuv420p、bt709
  - 片長 82.6 秒
  - 檔案 ≤ 9.5 MB。超過就把 bitrate 降 100k 重渲。
- [x] **Step 3：驗收。** 靜音完整看一遍，逐項打勾：
  - [x] **Q1–Q5：** 每一題都指得出是哪一拍回答的。
  - [x] **前 3 秒：** 看得出這是什麼、給誰用。
  - [x] **兩段格式相同：** 學生段和幹部段都照「誰 → 以前 → 現在 → 對照」的順序。
  - [x] **重點不超過 4 個：** 看完能複述的重點，就是 tagline、學生十倍、幹部十倍、掃碼這 4 個。
  - [x] **AI 段看得出差別：** 「沒基礎」對上「零基礎」。
  - [x] **誠實：**
    - 沒有模擬訪談
    - 沒有未同意的社團
    - 沒有人氣數字
    - 錄影段都有「示範資料」
  - [x] **圖例：** 每個符號第一次出現就有圖例。
  - [x] **字幕：** 字幕逐字等於分鏡表。
- [x] **Step 4：** 截 1、20、45、65、80 秒五張圖，連同成片路徑交給使用者審。
- [x] **Step 5：** Commit README 與本計畫的勾選狀態。成片不進 git。

## 交件前要處理（不擋開工）

- **正式站還沒有行政流程。** 2026-12-03 檢查 `https://clubar-kappa.vercel.app/api/clubs/ncu-art/procedures` 回 404，本機回 401（需要登入），表示功能只在 `feat/campus-procedures` 分支上。錄影在本機進行，不受影響。但評審掃碼後要看得到行政流程，所以交件前，使用者要決定是否合併進 `main` 並部署。這一步屬於對外操作，執行者不得自行合併或部署。

## 計畫檢核（2026-12-03，撰寫者自查）

逐項對照設計文件第 0 節的五題，以及 `video/plan/12-standards-audience-10x.md` 的 K1–K8、H1–H5：

| 標準 | 結果 | 依據或風險 |
|---|---|---|
| Q1–Q5 | ✅ | 分鏡表最後一欄的每一拍都有對應題目 |
| K1 前 3 秒說出是什麼、給誰用 | ✅ | 使用者裁定：「社團」一詞已經說明對象是大學生，tagline 與 B1 不改 |
| K2 具體的人、具體的時刻 | ✅ | 「大一，開學第二週」、「接任當天」 |
| K3 對照的是現在的做法 | ✅ | 學生：Dcard、IG；幹部：交接箱 |
| K4 十倍看得見 | ✅ | 兩個 CompareCard，加上交接箱的「？」變打勾 |
| K5、K6 不列功能，兩段同格式 | ✅ | 兩段都是「誰 → 以前 → 現在 → 對照」；每個功能都在回答前一拍留下的問題 |
| K7 重點 ≤ 4 個 | ✅ | tagline、學生十倍、幹部十倍、掃碼 |
| K8 說得出沒有 AI 為什麼做不到 | ✅ | 「沒基礎」對上「零基礎」，字面搜尋做不到；海報抽取 4 次實測都成立 |
| H1 真實錄影 | ✅ | 4 段都是本機實錄，AI 輸出不後製 |
| H2 靜音看得懂 | ✅ | 字幕由測試守門；符號附圖例 |
| H3 品名早出現，結尾有下一步 | ✅ | 0 秒出現 Logo；片尾放 QR。正式網址還沒有 |
| H4 60–90 秒 | ✅ | 82.6 秒 |
| H5 誠實 | ✅ | 不用模擬訪談；只讓同意入鏡的兩社出現；錄影段都標示範資料 |

撰寫時發現並已修正的問題：
- 「Dcard、IG 都翻過，」重新數過是 12 字，不是 11 字，`s-before` 延長到 6.2 秒。
- `o-who` 原本剛好等於 `minHold`，浮點誤差可能讓檢查失敗，所以延長到 5.1 秒。
- 「零基礎可」在活動頁，不在社團頁。
- `Subtitle.tsx` 會匯入字型與 remotion，根目錄測試不能直接匯入它，所以新增 Task 1，先把規則抽成純函式。

## 執行紀錄（2026-12-03）

- 成片：`video/out/clubar-demo-v6.mp4`，82.6 秒、9.02 MB、1920×1080、30fps、yuv420p、bt709、faststart。
- 位元率：1000k 實際輸出 11.55 MB 超標，改 `--video-bitrate=750k`。
- C3：N = round(rsvpDoneAt − resultsAt) = round(34.47 − 8.47) = 26 秒。
- 偏離計畫的判斷：
  - `ncu-art-01` 是喬時間活動，畫面顯示「時間待定」與「（TBD 投票中）」。保留，s-rsvp 改聚焦時間地點費用列、參加條件與卡位。
  - 幹部段裁掉網站頁首：帳號顯示名是「王小明」，與故事人物阿哲不符。
  - o-box1 只露出交接邀請右半段，避開前社長顯示名「陳映彤（攝影社副社）」。
  - o-box3 停在「帶入建立活動」之前：帶入後表單會自動勾「零基礎友善」，與故事矛盾。
  - 資料庫原本沒有「辦過的人提醒你」，錄影腳本暫時插入一則示範提醒，結束時刪除。畫面標「示範資料」。
  - 海報抽取 4 次中有 1 次沒抓到「零基礎可否」，腳本以代碼 2 結束後重跑。
