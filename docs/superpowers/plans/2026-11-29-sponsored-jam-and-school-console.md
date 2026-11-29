# 企業贊助跨校 Jam ＋ 校方承辦後台 實作計畫書

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 讓社團能發起「有企業贊助的跨校主題 Jam」並收作品、只把同意的參加者交給贊助商；讓課外組承辦在 CluBar 看到失聯社團清單、收社團評鑑送件。

**Architecture:** 兩個獨立部分（A、B），各自可單獨上線。A 擴充現有 `together_jams`，新增報名與作品兩張表、一個公開詳情頁、一個給主辦方的贊助商名單匯出。B 不新增資料表：社團狀態用 `clubs.last_activity_at`／`last_handover_at` 計算；評鑑送件接上已存在但沒人用的 `evaluation_submissions`；`/admin` 對 `school_admin` 改成顯示學校後台。

**Tech Stack:** Next.js 15 App Router、React 19、Drizzle（Postgres）、zod、`node:test`（`tsx --test`）、手寫 SQL migration（`drizzle/*.sql`，`npm run db:migrate` 套用）。

**Spec:** [docs/clubar-jtbd-outcomes-metrics.md](../../clubar-jtbd-outcomes-metrics.md)（O35、O36–O38）、[docs/clubar-prd-v2.md](../../clubar-prd-v2.md) §4.4 FR-TOG-03、§4.6、§7.1；本對話中 2026-11-29 的建議（贊助 Jam 先做、校方只做最小可用）。

---

## 0. 為什麼這樣做（給人看的摘要）

### A. 企業贊助跨校 Jam

**誰付錢、換到什麼**

| 角色 | 付出 | 得到 |
| :--- | :--- | :--- |
| 贊助企業 | 題目、獎品或獎金、評審（費用由主辦社團與企業自行約定，CluBar 這一版不經手金流） | Jam 頁面標示「贊助」與連結；活動結束後拿到**本人勾選同意**的參加者名單與作品連結 |
| 主辦社團 | 籌辦、宣傳 | 贊助資源；作品自動進評鑑佐證（既有功能） |
| 參加學生 | 報名、交作品 | 跨校舞台；**自己決定**要不要讓贊助商看到 |
| CluBar | 平台 | 累積各領域作品足跡；之後與企業談「主題合作」方案的實績 |

**刻意不做（這一版）**
- 不收錢、不抽成、不做付款：避開 PRD「不做廣告版位與營利抽成」，也避開學校主計紅線（`U2-卡點1`）。
- 不給企業帳號登入：企業只收到主辦方匯出的檔案。少一個權限角色，就少一個個資外洩面。
- 不做評分與排名：介面不出現人氣數字（AGENTS 規則 3）；得獎名單由主辦方自己公布在 Jam 說明裡。

**驗收時對外可以說的數字**：每場 Jam 的參加學校數、作品數、同意分享人數（只在後台與匯出檔，前台不顯示）。

### B. 校方承辦後台（最小可用）

只做兩件最痛的事：
1. **社團狀態清單**：一眼看出「60 天沒動靜」「本學年還沒換屆」「未認領」的社團，可匯出成 Excel 打得開的 CSV。對應 `U1` 每年電話追 23 個社團（O37）。
2. **評鑑送件**：社團在 CluBar 按「送給課外組」，承辦看到送件清單，點開就是既有的評鑑列印頁，可標「通過」或「請補件」並留言。取代 4/30 人工寄近兩百封雲端連結（O38）。

**刻意不做**：校內 SSO（之後評估接教育部教育體系單一簽入）、評鑑意願調查、補助核銷、時數登錄、跟校內公文系統串接。

---

## Global Constraints

- 顏色只用語意 token，不寫 hex、不用 Tailwind 原始色階（`tests/ui-design-tokens.test.ts` 守門）。
- 先用 `src/components/ui/` 共用元件；一個區塊最多一個 `primary` 按鈕。
- 介面不顯示人氣數字：參加人數、作品數、同意人數**只**出現在匯出檔與學校後台，不出現在 Jam 公開頁。
- 圖片不裁切：作品封面用原始比例。
- 介面文字全中文白話；不出現 `submitted`、`revision_requested`、`share_with_sponsor` 等原始值。狀態一律經 `src/lib/constants.ts` 的標籤表轉換。
- 不可逆操作用 `useConfirm()`；點擊目標 ≥ 44px；表單控制項都要有可讀名稱。
- Migration 只做加法（`ADD COLUMN IF NOT EXISTS`、`CREATE TABLE IF NOT EXISTS`），檔頭寫 rollback 指令（照 `drizzle/0003_flow_timing.sql` 格式）。
- 交付前 `npm run typecheck` 與 `npm test` 通過；畫面在 390×844 與 1440×900 各看一次。
- 不在 `main` 直接做：開分支 `feat/sponsored-jam-school-console`。

## Review Focus

1. **沒勾同意的人絕不能出現在贊助商名單**，即使他在個人設定開了 `talent_discovery_opt_in`。同意是「每場 Jam 各自」的。→ Task A2 測試 `sponsor export excludes non-consented even with global opt-in`。
2. **截止後或 Jam 已關閉時交作品**，應回 409 與中文訊息，不是靜默成功。→ Task A2 測試 `submit after deadline is rejected`。
3. **作品連結是 `javascript:`、`http:` 或亂碼**，應被拒絕（連結會在公開頁變成可點的 `<a>`）。→ Task A2 測試 `isSafeWorkUrl`。
4. **A 校承辦審 B 校社團的評鑑**，應回 403。→ Task B2 測試 `school admin of another university cannot review`。
5. **社團名稱含逗號、引號，或從沒活動、從沒換屆**，CSV 不能錯欄，狀態要同時標兩個旗標，Excel 開啟中文不能亂碼（UTF-8 BOM）。→ Task B1 測試 `toCsv escapes and adds BOM`、`classifyClubHealth with null dates`。

---

## 檔案結構

| 檔案 | 動作 | 職責 |
| :--- | :--- | :--- |
| `drizzle/0004_sponsored_jam.sql` | 新增 | A 的欄位與兩張表、兩個 analytics 事件 |
| `src/db/schema.ts` | 修改 | 對應 0004 的 Drizzle 定義 |
| `src/lib/csv.ts` | 新增 | `toCsv()`：跳脫＋BOM，三個匯出共用 |
| `src/app/api/admin/analytics/export/route.ts` | 修改 | 改用 `toCsv()`，刪掉本地 `escapeCsvCell` |
| `src/lib/services/jams.ts` | 新增 | Jam 報名、交作品、詳情、贊助商匯出 |
| `src/app/api/together/jams/route.ts` | 修改 | 建立時可帶贊助欄位 |
| `src/app/api/together/jams/[id]/join/route.ts` | 新增 | 報名／更新同意 |
| `src/app/api/together/jams/[id]/entries/route.ts` | 新增 | 交作品 |
| `src/app/api/together/jams/[id]/sponsor-export/route.ts` | 新增 | 主辦方下載贊助商名單 CSV |
| `src/app/together/jams/[id]/page.tsx`、`src/components/JamDetailClient.tsx` | 新增 | Jam 公開詳情頁 |
| `src/components/TogetherClient.tsx` | 修改 | Jam 卡片連到詳情頁；建立表單加贊助欄位 |
| `src/lib/services/school-console.ts` | 新增 | 社團狀態計算、評鑑送件與審核 |
| `src/app/api/admin/school/clubs/export/route.ts` | 新增 | 社團狀態 CSV |
| `src/app/api/clubs/[slug]/evaluation/submit/route.ts` | 新增 | 社團送件 |
| `src/app/api/admin/school/evaluations/[id]/review/route.ts` | 新增 | 承辦審核 |
| `src/app/admin/page.tsx`、`src/components/SchoolAdminClient.tsx` | 修改／新增 | `school_admin` 看到學校後台 |
| `src/components/ClubManageClient.tsx` | 修改 | 評鑑分頁加「送給課外組」與狀態 |
| `src/lib/constants.ts` | 修改 | 評鑑送件狀態、社團狀態旗標的中文標籤 |
| `scripts/seed.ts` | 修改 | 一場示範贊助 Jam、一筆已送件評鑑 |
| `tests/sponsored-jam.test.ts`、`tests/school-console.test.ts` | 新增 | 純函式測試＋有 DB 時的整合測試 |
| `docs/design/03-components.md` | 修改 | 若新增共用元件才補 |

---

## Part A：企業贊助跨校 Jam

### Task A1：資料表與 migration

**Files:**
- Create: `drizzle/0004_sponsored_jam.sql`
- Modify: `src/db/schema.ts`（`togetherJams` 之後、`analyticsEventTypeEnum`）

**Interfaces:**
- Produces:
  - `togetherJams` 新欄位：`briefMd: text not null default ''`、`startsAt: timestamptz null`、`sponsorName: text null`、`sponsorUrl: text null`、`sponsorLogoUrl: text null`、`prizeNote: text null`
  - `jamParticipants`：`jamId uuid → together_jams.id cascade`、`userId uuid → users.id cascade`、`teamName text null`、`shareWithSponsor boolean not null default false`、`consentAt timestamptz null`、`joinedAt timestamptz not null default now()`；主鍵 `(jam_id, user_id)`；check `share_with_sponsor = false OR consent_at IS NOT NULL`
  - `jamEntries`：`id uuid pk`、`jamId`、`submitterUserId`、`teamName text null`、`title text not null`、`workUrl text not null`、`description text not null default ''`、`coverMedia jsonb $type<EventCoverMedia | null>`、`status text not null default 'published'`（check `IN ('published','removed_by_admin')`）、`createdAt`、`updatedAt`；unique `(jam_id, submitter_user_id)`
  - `analytics_event_type` 新值：`jam_join`、`jam_entry_submit`

- [ ] **Step 1：寫 migration**，檔頭註明用途與 rollback（`DROP TABLE jam_entries, jam_participants; ALTER TABLE together_jams DROP COLUMN ...`；enum 值無法移除，註明保留）。
- [ ] **Step 2：同步 `schema.ts`**，匯出 `JamParticipant`、`JamEntry` 型別（`$inferSelect`）。
- [ ] **Step 3：套用並確認**

Run: `npm run db:migrate && npm run typecheck`
Expected: migrate 無錯誤；typecheck 通過。

- [ ] **Step 4：Commit** `feat(jam): sponsor fields, participants and entries tables`

### Task A2：Jam 服務層（含共用 CSV）

**Files:**
- Create: `src/lib/csv.ts`、`src/lib/services/jams.ts`、`tests/sponsored-jam.test.ts`
- Modify: `src/app/api/admin/analytics/export/route.ts`（改用 `toCsv`）

**Interfaces:**
- Consumes: Task A1 的 `togetherJams`、`jamParticipants`、`jamEntries`
- Produces:
  - `toCsv(header: string[], rows: (string | number | null)[][]): string` —— 開頭 `﻿`，含 `,`、`"`、換行的格子用雙引號包起並把 `"` 變 `""`，行尾 `\n`
  - `isSafeWorkUrl(raw: string): boolean` —— 只接受 `https:`，長度 ≤ 500
  - `canSubmitToJam(jam: { status: string; deadlineAt: Date }, now: Date): boolean`
  - `joinJam(p: { jamId: string; userId: string; teamName?: string | null; shareWithSponsor: boolean }): Promise<JamParticipant>` —— upsert；`shareWithSponsor` 為 true 時寫入 `consentAt = now()`，改回 false 時清空；寫 `jam_join` 事件
  - `submitJamEntry(p: { jamId: string; userId: string; title: string; workUrl: string; description?: string; teamName?: string | null }): Promise<JamEntry>` —— 未報名 403 `JAM_NOT_JOINED`；`canSubmitToJam` 為 false 時 409 `JAM_CLOSED`「這場 Jam 已經截止，不能再交作品了」；網址不安全 400 `JAM_BAD_URL`；同一人再交為更新；寫 `jam_entry_submit` 事件
  - `getJamDetail(jamId: string, viewerUserId: string | null): Promise<JamDetail>` —— 含主辦社團、贊助欄位、`published` 作品列表、`viewer`（是否已報名、是否同意、自己的作品）；**不含任何計數**
  - `buildSponsorExport(jamId: string): Promise<string>` —— 呼叫 `toCsv`，欄位：`姓名, 學校, 聯絡信箱, 隊名, 作品標題, 作品連結, 同意時間`；只含 `share_with_sponsor = true` 的人

- [ ] **Step 1：寫失敗的純函式測試**

```ts
test('toCsv escapes and adds BOM', () => {
  const out = toCsv(['社團', '備註'], [['熱舞社, NCUPD', '他說 "好"'], ['攝影社', null]]);
  assert.ok(out.startsWith('﻿社團,備註\n'));
  assert.ok(out.includes('"熱舞社, NCUPD","他說 ""好"""'));
  assert.ok(out.includes('攝影社,\n'));
});
test('isSafeWorkUrl', () => {
  assert.equal(isSafeWorkUrl('https://itch.io/jam/tugj'), true);
  assert.equal(isSafeWorkUrl('http://itch.io/jam/tugj'), false);
  assert.equal(isSafeWorkUrl('javascript:alert(1)'), false);
  assert.equal(isSafeWorkUrl('not a url'), false);
  assert.equal(isSafeWorkUrl('https://a.io/' + 'x'.repeat(500)), false);
});
test('canSubmitToJam', () => {
  const now = new Date('2026-12-01T00:00:00Z');
  assert.equal(canSubmitToJam({ status: 'open', deadlineAt: new Date('2026-12-02T00:00:00Z') }, now), true);
  assert.equal(canSubmitToJam({ status: 'open', deadlineAt: new Date('2026-11-30T00:00:00Z') }, now), false);
  assert.equal(canSubmitToJam({ status: 'closed', deadlineAt: new Date('2026-12-02T00:00:00Z') }, now), false);
});
```

- [ ] **Step 2：Run** `npx tsx --test tests/sponsored-jam.test.ts` → Expected: FAIL（模組不存在）
- [ ] **Step 3：實作 `src/lib/csv.ts` 與三個純函式**；把分析匯出路由改用 `toCsv`（輸出內容不變）。
- [ ] **Step 4：寫整合測試**（照 `tests/handover-eval-coclub.test.ts`：沒有 `DATABASE_URL` 就 `t.skip`；資料用 `test-jam-` 前綴，結束時刪除）

```ts
test('sponsor export excludes non-consented even with global opt-in', async (t) => {
  // userA: shareWithSponsor true；userB: shareWithSponsor false 且 users.talentDiscoveryOptIn = true
  const csv = await buildSponsorExport(jam.id);
  assert.ok(csv.includes(userA.email));
  assert.ok(!csv.includes(userB.email));
});
test('withdrawing consent clears consent_at and removes from export', ...);
test('submit after deadline is rejected', async () => {
  await assert.rejects(submitJamEntry({ ...pastJamInput }), { code: 'JAM_CLOSED' });
});
test('submit without joining is rejected', ...);  // code: 'JAM_NOT_JOINED'
test('second submit updates the same entry', ...); // 同 jam、同 user 只有一筆
```

- [ ] **Step 5：實作服務層**直到全部通過。Run: `npm test` → Expected: 全部 PASS
- [ ] **Step 6：Commit** `feat(jam): join, submit and sponsor export services`

### Task A3：API 路由

**Files:**
- Modify: `src/app/api/together/jams/route.ts`
- Create: `src/app/api/together/jams/[id]/join/route.ts`、`.../entries/route.ts`、`.../sponsor-export/route.ts`

**Interfaces:**
- Consumes: Task A2 全部函式；`requireVerifiedStudent()`、`requireClubOfficer(clubId)`、`requirePlatformAdmin()`、`handleApiError`
- Produces:
  - `POST /api/together/jams`：`createJamSchema` 加上 `brief_md`（≤ 5000）、`starts_at`（datetime，選填）、`sponsor_name`（≤ 60，選填）、`sponsor_url`（須通過 `isSafeWorkUrl`，選填）、`prize_note`（≤ 200，選填）；有 `sponsor_url` 時 `sponsor_name` 必填
  - `POST /api/together/jams/[id]/join`：body `{ team_name?: string, share_with_sponsor: boolean }`；需已驗證學生 → `{ participant }`
  - `POST /api/together/jams/[id]/entries`：body `{ title, work_url, description?, team_name? }`（title 3–80 字）→ `{ entry }`
  - `GET /api/together/jams/[id]/sponsor-export`：主辦社團幹部或平台管理員；`Content-Type: text/csv; charset=utf-8`、`Content-Disposition: attachment; filename="jam-<id>-sponsor.csv"`；每次下載寫入 `audit_logs`（照既有封存檔下載做法）

- [ ] **Step 1：寫路由**，錯誤一律用 `AppError` 中文訊息。
- [ ] **Step 2：手動驗證**：`npm run dev` 後以種子幹部帳號 `curl` 或瀏覽器呼叫四個端點；非主辦幹部下載匯出應得 403。
- [ ] **Step 3：Run** `npm run typecheck && npm test` → PASS
- [ ] **Step 4：Commit** `feat(jam): join, entry and sponsor export endpoints`

### Task A4：Jam 詳情頁與入口

**Files:**
- Create: `src/app/together/jams/[id]/page.tsx`、`src/components/JamDetailClient.tsx`
- Modify: `src/components/TogetherClient.tsx`（卡片整張可點進詳情頁；建立表單加「題目說明」「開始時間」「贊助單位名稱／連結」「獎品說明」，贊助區塊預設收合）、`src/lib/constants.ts`

**Interfaces:**
- Consumes: `getJamDetail()`；API 三個端點；`MarkdownView`、`ShareButton`、`useConfirm`、`src/components/ui/*`
- Produces: 公開頁 `/together/jams/[id]`；`generateMetadata` 輸出標題與摘要

**畫面內容（由上到下）**
1. 主辦社團、標題、領域、`開始～截止` 時間。
2. 有贊助時顯示「贊助」標籤＋贊助單位名稱（有網址才可點，`rel="noopener noreferrer sponsored"`）＋獎品說明。沒有贊助就整塊不出現。
3. 題目說明（`MarkdownView`）。
4. 報名區：隊名（選填）＋勾選框，文字固定為：「讓贊助單位看到我的姓名、學校、信箱和作品連結（活動結束後由主辦社團提供）」，**預設不勾**。已報名的人可以隨時改勾選，因為可以再勾回來，所以不需要 `useConfirm()`；送出後顯示「已更新」。
5. 交作品區（已報名且未截止才出現）：作品標題、作品連結（提示「請貼 https 開頭的網址，例如 itch.io、GitHub、YouTube」）、說明。
6. 作品牆：原比例封面或文字卡，連到 `work_url`（`target="_blank"`）。**不顯示作品數或參加人數**。
7. 主辦幹部才看到：「下載贊助單位名單」按鈕。

- [ ] **Step 1：實作頁面與元件**，只用語意 token 與 `ui/` 元件。
- [ ] **Step 2：瀏覽器驗證** 390×844 與 1440×900：未登入看得到內容、報名按鈕導向登入並回到原頁；登入後報名→交作品→作品出現在牆上；截止的 Jam 不出現交作品區。
- [ ] **Step 3：Run** `npm run typecheck && npm test` → PASS（含 design token 守門）
- [ ] **Step 4：Commit** `feat(jam): public jam page with sponsor block and entries`

### Task A5：示範資料

**Files:** Modify `scripts/seed.ts`

- [ ] **Step 1：新增一場示範贊助 Jam**：主辦 `ncu-gamedev`，領域遊戲開發，標題「跨校 48 小時 Game Jam：松果守衛」，截止為今天 +10 天，贊助單位用**虛構名稱**「松果互動工作室（示範）」、無網址。三位種子學生報名，其中兩位同意分享、一位交作品。**不可使用真實公司名稱**。
- [ ] **Step 2：Run** `npm run db:seed` 兩次 → Expected: 第二次不重複新增（idempotent）。
- [ ] **Step 3：Commit** `chore(seed): sponsored demo jam`

---

## Part B：校方承辦後台

### Task B1：社團狀態清單與 CSV

**Files:**
- Create: `src/lib/services/school-console.ts`、`src/app/api/admin/school/clubs/export/route.ts`、`tests/school-console.test.ts`
- Modify: `src/lib/constants.ts`

**Interfaces:**
- Consumes: `toCsv()`（Task A2；若先做 B，就在本任務建立 `src/lib/csv.ts`）、`requireSchoolAdmin(universityId?)`
- Produces:
  - `type ClubHealthFlag = 'inactive_60d' | 'no_handover_this_year' | 'unclaimed'`
  - `CLUB_HEALTH_FLAG_LABELS: Record<ClubHealthFlag, string>` = `{ inactive_60d: '60 天沒有動態', no_handover_this_year: '本學年尚未換屆', unclaimed: '尚未認領' }`
  - `academicYearStart(now: Date): Date` —— 台北時間 8 月 1 日 00:00；`now` 在 8 月前則取前一年
  - `classifyClubHealth(c: { lastActivityAt: Date | null; lastHandoverAt: Date | null; verificationStatus: string }, now: Date): ClubHealthFlag[]`
  - `listUniversityClubHealth(universityId: string, now?: Date): Promise<ClubHealthRow[]>`，`ClubHealthRow = { clubId, slug, name, category, lastActivityAt, lastHandoverAt, flags }`，有旗標的排前面，再依名稱排序
  - `GET /api/admin/school/clubs/export`：承辦只能匯出自己學校；欄位 `社團名稱, 類別, 最近動態日, 最近換屆日, 狀態`（狀態為中文旗標以「、」連接，無旗標寫「正常」；日期 `YYYY-MM-DD`，空值寫「無紀錄」）

- [ ] **Step 1：寫失敗的測試**

```ts
const now = new Date('2026-11-29T04:00:00Z');
test('academicYearStart', () => {
  assert.equal(academicYearStart(now).toISOString(), '2026-07-31T16:00:00.000Z');
  assert.equal(academicYearStart(new Date('2026-03-01T00:00:00Z')).toISOString(), '2025-07-31T16:00:00.000Z');
});
test('classifyClubHealth with null dates', () => {
  assert.deepEqual(
    classifyClubHealth({ lastActivityAt: null, lastHandoverAt: null, verificationStatus: 'verified' }, now),
    ['inactive_60d', 'no_handover_this_year'],
  );
});
test('classifyClubHealth boundaries', () => {
  const day = 86_400_000;
  const base = { lastHandoverAt: new Date('2026-09-01T00:00:00Z'), verificationStatus: 'verified' };
  assert.deepEqual(classifyClubHealth({ ...base, lastActivityAt: new Date(now.getTime() - 59 * day) }, now), []);
  assert.deepEqual(classifyClubHealth({ ...base, lastActivityAt: new Date(now.getTime() - 60 * day) }, now), ['inactive_60d']);
  assert.deepEqual(
    classifyClubHealth({ lastActivityAt: now, lastHandoverAt: null, verificationStatus: 'unclaimed_directory' }, now),
    ['no_handover_this_year', 'unclaimed'],
  );
});
```

- [ ] **Step 2：Run** `npx tsx --test tests/school-console.test.ts` → FAIL
- [ ] **Step 3：實作**直到通過；CSV 路由用 `toCsv`。
- [ ] **Step 4：整合測試**（有 DB 才跑）：`listUniversityClubHealth(ncuId)` 只回中大社團；以 B 校承辦呼叫匯出路由的權限檢查函式應丟 403。
- [ ] **Step 5：Run** `npm test` → PASS
- [ ] **Step 6：Commit** `feat(school): club health list and CSV export`

### Task B2：評鑑送件與審核

**Files:**
- Modify: `src/lib/services/school-console.ts`、`src/lib/constants.ts`、`tests/school-console.test.ts`
- Create: `src/app/api/clubs/[slug]/evaluation/submit/route.ts`、`src/app/api/admin/school/evaluations/[id]/review/route.ts`

**Interfaces:**
- Consumes: `getDefaultEvaluationWindow()`（`src/lib/services/evaluation.ts`）、`requireClubOfficer`、`requireSchoolAdmin`、`notifications`、`auditLogs`
- Produces:
  - `type EvaluationAction = 'submit' | 'approve' | 'request_revision'`
  - `nextEvaluationStatus(current: string | null, action: EvaluationAction): string` —— 合法轉換：`null|draft|revision_requested` + `submit` → `submitted`；`submitted|under_review` + `approve` → `approved`；`submitted|under_review` + `request_revision` → `revision_requested`；其他丟 `AppError(409, 'EVAL_BAD_TRANSITION', '目前的狀態不能做這個動作。')`
  - `EVALUATION_STATUS_LABELS` = `{ draft: '草稿', submitted: '已送出，等待審核', under_review: '審核中', approved: '已通過', revision_requested: '請補件' }`
  - `submitEvaluation(p: { clubId: string; userId: string }): Promise<EvaluationSubmission>` —— 期間取 `getDefaultEvaluationWindow()`；同社團同期間只有一筆（先查再更新，不新增 unique 約束）
  - `reviewEvaluation(p: { submissionId: string; reviewer: AuthenticatedUser; action: 'approve' | 'request_revision'; comment?: string }): Promise<EvaluationSubmission>` —— 審核者須為該社團學校的 `school_admin` 或平台管理員；`request_revision` 時 `comment` 必填（≥ 5 字）；通知該社團 owner；寫 `audit_logs`
  - `listUniversityEvaluations(universityId: string): Promise<EvaluationRow[]>`，`EvaluationRow = { id, clubName, clubSlug, status, statusLabel, periodStart, periodEnd, updatedAt, reviewComment }`
  - 路由：`POST /api/clubs/[slug]/evaluation/submit` → `{ submission }`；`POST /api/admin/school/evaluations/[id]/review` body `{ action, comment? }` → `{ submission }`

- [ ] **Step 1：寫失敗的測試**

```ts
test('nextEvaluationStatus legal and illegal transitions', () => {
  assert.equal(nextEvaluationStatus(null, 'submit'), 'submitted');
  assert.equal(nextEvaluationStatus('revision_requested', 'submit'), 'submitted');
  assert.equal(nextEvaluationStatus('submitted', 'approve'), 'approved');
  assert.throws(() => nextEvaluationStatus('approved', 'submit'), { code: 'EVAL_BAD_TRANSITION' });
  assert.throws(() => nextEvaluationStatus(null, 'approve'), { code: 'EVAL_BAD_TRANSITION' });
});
test('school admin of another university cannot review', async (t) => { /* 有 DB 才跑；期望 403 SCHOOL_ADMIN_REQUIRED */ });
test('request_revision requires comment and notifies owner', async (t) => { /* notifications 多一筆給 owner */ });
test('resubmit after revision keeps a single row', async (t) => { /* 同社團同期間 count = 1 */ });
```

- [ ] **Step 2：Run** → FAIL
- [ ] **Step 3：實作**直到通過。
- [ ] **Step 4：Run** `npm test` → PASS
- [ ] **Step 5：Commit** `feat(school): evaluation submission and review`

### Task B3：學校後台畫面與社團端送件鈕

**Files:**
- Create: `src/components/SchoolAdminClient.tsx`
- Modify: `src/app/admin/page.tsx`（`school_admin` 改為載入 `listUniversityClubHealth`、`listUniversityEvaluations` 並渲染 `SchoolAdminClient`，取代現在的「學校後台還在準備中」）、`src/components/ClubManageClient.tsx`（評鑑分頁）

**Interfaces:**
- Consumes: Task B1、B2 的服務與路由；`ui/` 的 Tabs、Badge、Button、Notice、EmptyState；`useConfirm`

**畫面**
- 分頁「社團狀態」：表格（社團名稱連到社團頁、最近動態日、最近換屆日、狀態旗標 Badge），上方篩選「只看有狀況的」（預設開），右上「下載 CSV」。手機版改成清單卡片。
- 分頁「評鑑送件」：清單（社團、期間、狀態、更新時間），每列「看評鑑報告」連到既有 `/clubs/[slug]/evaluation/print`（既有權限已允許同校承辦），以及「通過」「請補件」。「通過」用 `useConfirm()`（送出後社團會收到通知）；「請補件」展開留言欄，未填滿 5 字不能送出。
- 社團管理頁評鑑分頁：顯示目前送件狀態 Badge＋承辦留言；按鈕「送給課外組」（`useConfirm()`：「送出後課外組會看到你目前的評鑑報告內容」）；狀態為「已送出」「已通過」時按鈕停用並說明原因。

- [ ] **Step 1：實作**。
- [ ] **Step 2：瀏覽器驗證**（390×844、1440×900）：以種子承辦 `ncu-osa@ncu.edu.tw` 看到社團狀態與 CSV（Excel 開啟中文正常）；以 `ncu-photo` 幹部送件 → 承辦看到 → 請補件 → 幹部看到留言 → 再送 → 承辦通過。
- [ ] **Step 3：Run** `npm run typecheck && npm test` → PASS
- [ ] **Step 4：Commit** `feat(school): school admin console and club submit button`

### Task B4：示範資料

**Files:** Modify `scripts/seed.ts`

- [ ] **Step 1**：讓 2 個中大社團的 `last_activity_at` 落在 60 天前、1 個 `last_handover_at` 為空；`ncu-photo` 新增一筆 `submitted` 評鑑送件。
- [ ] **Step 2：Run** `npm run db:seed` 兩次 → 不重複新增。
- [ ] **Step 3：Commit** `chore(seed): school console demo data`

---

## 順序與工時估計

A、B 互不依賴，可以只做其中一個。唯一共用的是 `src/lib/csv.ts`，誰先做誰建立。

估計以 AI 代理實作為準（2026-11-29 修訂；第一版誤用人工工時）。新增程式量約 1,500–2,000 行。

| 任務 | 估計 | 先後 |
| :--- | :--- | :--- |
| A1 資料表 | 5 分 | A 的第一步 |
| A2 服務層＋測試 | 10–15 分 | A1 之後 |
| A3 API | 5–10 分 | A2 之後 |
| A4 頁面 | 15–20 分 | A3 之後 |
| A5 示範資料 | 5 分 | A4 之後 |
| B1 社團狀態＋測試 | 10 分 | B 的第一步 |
| B2 評鑑送件＋測試 | 10–15 分 | B1 之後（共用服務檔） |
| B3 畫面 | 15–20 分 | B2 之後 |
| B4 示範資料 | 5 分 | B3 之後 |
| 兩種尺寸的瀏覽器驗證、修正 | 15–20 分 | 最後 |

**合計約 1.5–2 小時**，寫程式本身約 1 小時；其餘是跑 migration、測試、在瀏覽器走完報名／交作品／送件／審核流程並修正。需要你做的只有：看一次畫面、決定要不要提交。

**最小版本**：只做 B1＋B3 的「社團狀態」分頁，約 20 分鐘。

## 實作時的刪減（2026-11-29）

- `sponsor_logo_url` 與作品 `cover_media` 沒做：介面上沒有顯示位置，流程用不到（YAGNI）。之後要顯示贊助商 logo 時再加欄位。

## 之後才做（不在本計畫）

- 校內 SSO／教育部教育體系單一簽入。
- 企業帳號與自助查看名單；任何金流。
- 跨 Jam 的人才搜尋（需先累積足夠的同意作品，見研究文件 §4.5）。
- 評鑑意願調查、補助核銷、時數登錄。
