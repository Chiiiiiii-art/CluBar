# 社團聚 SRS 增補：一起聚「合作媒合」

> 版本：v0.2（2026-12-04，增補 §12 跨校合辦雷達 `SRS-COL-090`–`095`）
> 範圍：補在 [clubar-srs-v2.md](clubar-srs-v2.md) §4.7 之後，新增需求編號 `SRS-COL-*`。既有 `SRS-TOG-001`–`005` 不變。
> 依據：[docs/research/together-cross-school-research.md](research/together-cross-school-research.md) §6–§8。
> 驗證方式沿用 v2：`[T]` 自動測試、`[D]` 展示、`[I]` 檢查、`[A]` 分析。
> 介面文字以本文件「介面用詞」欄為準，需求陳述中的英文代號不得出現在畫面上（AGENTS.md 規則 6）。

---

## 1. 目的與範圍

### 1.1 目的

讓「原本不會發生」的跨校與跨領域社團合作有機會發生。做法是把社團的合作意向變成固定格式的訊號，在需求出現時立刻配對，並以既有的信任關係與合作紀錄降低陌生聯絡的成本。

### 1.2 範圍內

| 階段 | 功能 | 研究排名 |
|---|---|---|
| P1 打底 | 合作名片（能提供／在找）、可見範圍 | 第 5、6 名 |
| P2 先拿成果 | 發起時標缺口並配對；徵集推播給同領域社團 | 第 2、3 名 |
| P3 加速 | 共同社員提示與引介；合作提案；合作成果雙方出現 | 第 1、3 名 |
| P4 規模化 | 社團層級合作紀錄跨屆延續；少量主動推播 | 第 6、8 名 |
| P5 評估後再做 | 雙向文字回顧 | 第 9 名 |

### 1.3 範圍外

- 星等、分數、成功率、契合度百分比、排名：一律不做。
- 滑卡式配對。
- 社團之間的即時聊天室（合作細節回到雙方既有的 LINE、Discord）。
- 以 AI 自動替社團寫合作名片或提案並代為送出。

### 1.4 名詞

| 代號 | 介面用詞 | 說明 |
|---|---|---|
| `collab_profile` | 合作名片 | 社團層級的合作意向 |
| `collab_tags` | 合作標籤 | 固定清單，分「能提供」與「在找」兩種用途 |
| `visibility` | 誰看得到 | `officers_only`＝只給其他社團的幹部；`public`＝所有人 |
| `collab_need` | 這次缺什麼 | 綁在一場活動或 Jam 上的缺口 |
| `collab_proposal` | 合作提案 | 一個社團向另一個社團提出的合作邀請 |
| `club_relation` | 合作過的社團 | 兩社之間跨屆保留的合作紀錄 |
| `shared_members` | 共同社員 | 同時在兩社有有效社員資格的人 |

---

## 2. 角色與權限

| 動作 | 訪客 | 登入學生 | 認證社員 | 幹部／社長 | 平台管理 |
|---|:---:|:---:|:---:|:---:|:---:|
| 看公開的合作名片 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 看「只給幹部」的合作名片 | ✗ | ✗ | ✗ | ✓（須為其他認證社團的幹部） | ✓ |
| 編輯本社合作名片 | ✗ | ✗ | ✗ | ✓ | ✗ |
| 在活動或 Jam 標「這次缺什麼」 | ✗ | ✗ | ✗ | ✓ | ✗ |
| 送出、回覆合作提案 | ✗ | ✗ | ✗ | ✓ | ✗ |
| 看共同社員提示 | ✗ | ✗ | ✗ | ✓（只顯示人數與已同意露名者） | ✗ |
| 被請求引介 | ✗ | ✗ | ✓（本人為共同社員） | ✓ | ✗ |
| 下架名片或提案 | ✗ | ✗ | ✗ | ✗ | ✓ |

只有 `clubs.status = 'active'` 且為認證社團者，可以開啟合作名片。

---

## 3. 功能需求

### 3.1 P1｜合作名片（`FR-COL-01`）

| 需求 ID | EARS 需求陳述 | 驗證 |
|---|---|---|
| `SRS-COL-001` | 系統**必須**為每個社團提供至多一張合作名片，欄位包含：是否開放合作、誰看得到、能提供（合作標籤 0–8 個）、在找（合作標籤 0–8 個）、可合作形式（多選）、可合作期間（學期或日期區間）、一句話說明（≤ 80 字）、代表作品（引用本社已發布的貼文、活動或一起聚項目，0–3 件）。 | `[T][D]` |
| `SRS-COL-002` | 系統**必須**以平台維護的固定清單提供合作標籤；幹部**不得**自由新增標籤。標籤清單須涵蓋至少六類：場地與器材、技能（如配樂、美術、程式、攝影、剪輯、主持）、講師與知識、人力、觀眾與宣傳、經費與贊助窗口。 | `[T][I]` |
| `SRS-COL-003` | 當幹部第一次開啟合作名片時，系統**必須**預設「誰看得到」為「只給其他社團的幹部」，並允許改為「所有人」。 | `[T]` |
| `SRS-COL-004` | 當合作名片設為「只給其他社團的幹部」時，系統**必須**僅對具有其他認證社團 `owner` 或 `editor` 身分的使用者回傳名片內容；其他人呼叫 API 時**必須**回傳 404，不得透露名片存在。 | `[T]` |
| `SRS-COL-005` | 系統**必須**在社團頁顯示公開名片時，以文字列出「能提供」「在找」標籤；**不得**顯示收到的提案數、合作次數或任何排序徽章。 | `[T][I]` |
| `SRS-COL-006` | 當合作名片的「可合作期間」已過期時，系統**必須**自動將「是否開放合作」設為關閉，並通知社長更新。 | `[T]` |
| `SRS-COL-007` | 當社團完成換屆交接時，系統**必須**在交接流程中提示新社長確認合作名片內容（沿用、修改或關閉）。 | `[T][D]` |

### 3.2 P2｜發起時標缺口並配對（`FR-COL-02`）

| 需求 ID | EARS 需求陳述 | 驗證 |
|---|---|---|
| `SRS-COL-010` | 系統**必須**在建立或編輯活動、Jam 的表單中，提供選填區塊「這次缺什麼」，選項使用與合作名片相同的合作標籤清單（0–5 個），並可加一句說明（≤ 80 字）。 | `[T][D]` |
| `SRS-COL-011` | 系統**必須**將 `together_jams.needed_roles` 的自由文字資料遷移為合作標籤；無法對應的舊值保留在說明欄，不得遺失。 | `[T]` |
| `SRS-COL-012` | 當幹部送出含缺口的活動或 Jam 時，系統**必須**在 3 秒內列出至多 8 個候選社團，條件為：合作名片已開放、「能提供」與缺口至少一個標籤相符、可合作期間涵蓋活動日期、不是本社。 | `[T]` |
| `SRS-COL-013` | 系統**必須**在每個候選社團旁以文字說明列出原因（例：「能提供：配樂」「近期發布過原創曲」「你們有 2 位共同社員」），**不得**顯示分數或百分比。 | `[T][I]` |
| `SRS-COL-014` | 系統**必須**依以下順序排列候選社團，且排序依據不得外露：相符標籤數 → 有共同社員 → 曾合作過 → 同校 → 近 60 天有發布。 | `[T]` |
| `SRS-COL-015` | 當候選社團少於 1 個時，系統**必須**顯示白話空狀態（例：「目前還沒有社團能提供這項，發布後有新社團開放時會通知你」），並在 30 天內有相符的新名片開放時通知該幹部一次。 | `[T][D]` |

### 3.3 P2｜徵集推播給同領域社團（`FR-COL-03`）

| 需求 ID | EARS 需求陳述 | 驗證 |
|---|---|---|
| `SRS-COL-020` | 當幹部發布 Jam 或設為「歡迎他校參加」的活動時，系統**必須**列出所有「合作名片已開放」且屬於同一興趣領域（`clubs.domain_ids` 有交集）的他校社團，並提供「全部邀請」與逐一勾選。 | `[T][D]` |
| `SRS-COL-021` | 當幹部送出徵集邀請時，系統**必須**以站內通知與 Web Push（若受邀社團幹部已訂閱）各送一次給受邀社團的 `owner` 與 `editor`。 | `[T]` |
| `SRS-COL-022` | 系統**必須**限制每個社團每 7 天至多送出 3 次徵集邀請批次，每批至多 40 個社團。 | `[T]` |
| `SRS-COL-023` | 當受邀社團幹部按下「我們想參加」時，系統**必須**建立 `co_club_links(status='accepted')`，並使該 Jam 或活動同時出現在雙方社團頁（沿用 `SRS-TOG-003`）。 | `[T]` |

### 3.4 P3｜合作提案（`FR-COL-04`）

| 需求 ID | EARS 需求陳述 | 驗證 |
|---|---|---|
| `SRS-COL-030` | 系統**必須**允許幹部從候選清單、合作名片、一起聚項目或社團頁對另一認證社團發出合作提案，固定欄位為：想做什麼（≤ 200 字）、需要你們什麼（合作標籤 1–5 個）、預計時間、可選擇附上一場本社活動或 Jam。 | `[T][D]` |
| `SRS-COL-031` | 系統**必須**限制每個社團每 7 天至多送出 5 則合作提案，且對同一社團 30 天內至多 1 則未回覆的提案。 | `[T]` |
| `SRS-COL-032` | 當提案送出時，系統**必須**通知受邀社團的 `owner` 與 `editor`；受邀方可選擇「有興趣，交換聯絡方式」「現在不方便」或不回覆。 | `[T]` |
| `SRS-COL-033` | 當受邀方選擇「有興趣，交換聯絡方式」時，系統**必須**向雙方顯示對方填寫的社團對外聯絡方式（社團頁既有欄位），**不得**顯示個人信箱或電話。 | `[T]` |
| `SRS-COL-034` | 當提案 14 天未回覆時，系統**必須**自動標示為「已過期」，並以白話告知發起方，不顯示「已讀未回」。 | `[T]` |
| `SRS-COL-035` | 系統**必須**允許受邀方檢舉提案（沿用 `/api/reports`，新增 `target_type = 'collab_proposal'`）。 | `[T]` |
| `SRS-COL-036` | 當提案促成的活動或作品建立 `co_club_links(status='accepted')` 時，系統**必須**將該提案標記為「已促成」並寫入 `club_relations`。 | `[T]` |

### 3.5 P3｜共同社員提示與引介（`FR-COL-05`）

| 需求 ID | EARS 需求陳述 | 驗證 |
|---|---|---|
| `SRS-COL-040` | 系統**必須**計算兩社之間 `club_memberships.ended_at IS NULL` 的共同社員人數，並在候選清單、合作名片、提案畫面顯示「你們有 N 位共同社員」。 | `[T]` |
| `SRS-COL-041` | 系統**必須**只顯示已在個人設定開啟「可以被請求引介」的共同社員姓名；其餘只計入人數。此設定預設關閉。 | `[T]` |
| `SRS-COL-042` | 當幹部對已露名的共同社員按「請他引介」時，系統**必須**送出站內通知給該社員，內容含發起社團、目標社團與一句話來意（≤ 100 字）；每位幹部每 7 天至多請求 3 次。 | `[T]` |
| `SRS-COL-043` | 共同社員人數**必須**只對雙方社團幹部顯示，不得出現在公開社團頁。 | `[T]` |

### 3.6 P3｜合作成果雙方出現與合作案例（`FR-COL-06`）

| 需求 ID | EARS 需求陳述 | 驗證 |
|---|---|---|
| `SRS-COL-050` | 系統**必須**將 `co_club_target_type` 擴充為 `event`、`post`、`together_item`、`together_jam`，使合作作品與 Jam 也能雙方共同署名。 | `[T]` |
| `SRS-COL-051` | 當一場合作活動結束且雙方都已共同署名時，系統**必須**在「一起聚」新增「合作案例」卡，內容含雙方社團、合作形式、使用到的合作標籤、成果相簿或作品連結；任一方社長可在 7 天內選擇不公開。 | `[T][D]` |
| `SRS-COL-052` | 合作案例卡**不得**顯示按讚數、觀看數或參加人數。 | `[I]` |
| `SRS-COL-053` | 系統**必須**將合作案例自動列入雙方評鑑歸檔（沿用 `partner_include_eval`）。 | `[T]` |

### 3.7 P4｜合作過的社團（跨屆延續）（`FR-COL-07`）

| 需求 ID | EARS 需求陳述 | 驗證 |
|---|---|---|
| `SRS-COL-060` | 系統**必須**為每一組合作過的社團建立 `club_relations` 紀錄，綁定社團而非個人，內容含合作次數、最近一次合作的日期與項目、目前窗口職位（例：「社長」「美宣」，不存個人帳號）。 | `[T]` |
| `SRS-COL-061` | 系統**必須**在本社後台列出「合作過的社團」，並可一鍵對其發出提案或徵集邀請。 | `[T][D]` |
| `SRS-COL-062` | 當社團完成換屆時，系統**必須**將「合作過的社團」清單納入交接便條，新任社長接手後立即可見。 | `[T]` |
| `SRS-COL-063` | 合作次數**只能**在本社後台顯示，不得出現在公開頁或他社可見的畫面。 | `[T]` |

### 3.8 P4｜少量主動推播（`FR-COL-08`）

| 需求 ID | EARS 需求陳述 | 驗證 |
|---|---|---|
| `SRS-COL-070` | 當全站已開放合作名片的社團 ≥ 150 個且分布 ≥ 5 校時，系統**才可**啟用主動推播；啟用門檻由平台管理員在後台開關。 | `[T][I]` |
| `SRS-COL-071` | 系統**必須**只在以下情況主動推播：有社團的「這次缺什麼」與本社「能提供」相符；或有同領域徵集與本社名片相符。**不得**做「你可能有興趣的社團」常態推播。 | `[T]` |
| `SRS-COL-072` | 系統**必須**限制每個社團每 7 天至多收到 2 則主動推播，每則 7 天後失效，並以一句話寫明理由。 | `[T]` |
| `SRS-COL-073` | 系統**必須**允許社長在合作名片設定中關閉主動推播。 | `[T]` |
| `SRS-COL-074` | 若使用模型輔助比對（例：從作品內容推斷能力），系統**必須**只用於排序候選與產生理由文字，**不得**替社團新增合作標籤或代為送出提案；理由文字須通過本平台白話用詞檢查。 | `[I]` |

### 3.9 P5｜雙向文字回顧（`FR-COL-09`，評估後再做）

| 需求 ID | EARS 需求陳述 | 驗證 |
|---|---|---|
| `SRS-COL-080` | 當全站促成的合作數 ≥ 100 件時，平台**才可**評估啟用本功能。 | `[A]` |
| `SRS-COL-081` | 啟用後，合作結束時系統**必須**邀請雙方各寫一段文字回顧（≤ 200 字），雙方都送出或 14 天到期才同時公開；只放文字，不得有星等或分數。 | `[T]` |

---

## 4. 資料模型（增補）

```sql
-- 合作標籤固定清單
CREATE TABLE collab_tags (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        TEXT NOT NULL UNIQUE,
  name_zh     TEXT NOT NULL,
  category    TEXT NOT NULL,          -- venue_equipment / skill / mentor / manpower / audience / funding
  sort_order  SMALLINT NOT NULL DEFAULT 0
);

CREATE TYPE collab_visibility AS ENUM ('officers_only', 'public');

CREATE TABLE club_collab_profiles (
  club_id          UUID PRIMARY KEY REFERENCES clubs(id) ON DELETE CASCADE,
  is_open          BOOLEAN NOT NULL DEFAULT false,
  visibility       collab_visibility NOT NULL DEFAULT 'officers_only',
  offer_tag_ids    UUID[] NOT NULL DEFAULT '{}',   -- ≤ 8
  seek_tag_ids     UUID[] NOT NULL DEFAULT '{}',   -- ≤ 8
  formats          TEXT[] NOT NULL DEFAULT '{}',   -- 聯合活動、互請講師、共同創作、場地互借…
  available_from   DATE,
  available_until  DATE,
  pitch            TEXT CHECK (char_length(pitch) <= 80),
  showcase_refs    JSONB NOT NULL DEFAULT '[]',    -- [{type, id}] ≤ 3
  push_enabled     BOOLEAN NOT NULL DEFAULT true,
  updated_by       UUID REFERENCES users(id),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 活動或 Jam 的缺口
CREATE TABLE collab_needs (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id      UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  target_type  TEXT NOT NULL CHECK (target_type IN ('event', 'together_jam')),
  target_id    UUID NOT NULL,
  tag_ids      UUID[] NOT NULL,                    -- 1–5
  note         TEXT CHECK (char_length(note) <= 80),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (target_type, target_id)
);

CREATE TYPE collab_proposal_status AS ENUM ('pending', 'interested', 'declined', 'expired', 'realized', 'removed_by_admin');

CREATE TABLE collab_proposals (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_club_id    UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  to_club_id      UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  kind            TEXT NOT NULL CHECK (kind IN ('proposal', 'open_call')),
  what            TEXT NOT NULL CHECK (char_length(what) <= 200),
  need_tag_ids    UUID[] NOT NULL DEFAULT '{}',
  planned_period  TEXT,
  ref_type        TEXT,                            -- event / together_jam
  ref_id          UUID,
  status          collab_proposal_status NOT NULL DEFAULT 'pending',
  sent_by         UUID NOT NULL REFERENCES users(id),
  responded_by    UUID REFERENCES users(id),
  responded_at    TIMESTAMPTZ,
  expires_at      TIMESTAMPTZ NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (from_club_id <> to_club_id)
);
CREATE INDEX idx_collab_proposals_to ON collab_proposals(to_club_id, status);

-- 合作過的社團（無方向，club_a_id < club_b_id）
CREATE TABLE club_relations (
  club_a_id          UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  club_b_id          UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  collab_count       INTEGER NOT NULL DEFAULT 0,
  last_collab_at     TIMESTAMPTZ,
  last_target_type   TEXT,
  last_target_id     UUID,
  contact_role_a     TEXT,                          -- 職位名稱，不存個人
  contact_role_b     TEXT,
  PRIMARY KEY (club_a_id, club_b_id),
  CHECK (club_a_id < club_b_id)
);

-- 共同社員可被請求引介（個人設定）
ALTER TABLE users ADD COLUMN allow_intro_requests BOOLEAN NOT NULL DEFAULT false;

-- 共同署名擴充
ALTER TYPE co_club_target_type ADD VALUE 'together_item';
ALTER TYPE co_club_target_type ADD VALUE 'together_jam';

-- 檢舉擴充
ALTER TYPE report_target_type ADD VALUE 'collab_proposal';
```

`together_jams.needed_roles` 遷移：新增 `collab_needs` 紀錄對應可辨識的標籤；無法對應的原文併入 `collab_needs.note`。遷移完成並確認無遺失後，才移除 `needed_roles` 欄位（見 `SRS-COL-011`）。

---

## 5. API（增補）

| 方法與路徑 | 權限 | 輸入 | 說明 |
|---|---|---|---|
| `GET /api/collab/tags` | 公開 | — | 合作標籤清單 |
| `GET /api/clubs/[slug]/collab-profile` | 依 `visibility` | — | 讀合作名片；不可見時回 404 |
| `PUT /api/clubs/[slug]/collab-profile` | `requireClubOfficer` | 名片欄位 | 建立或更新 |
| `PUT /api/collab/needs` | `requireClubOfficer` | `{ target_type, target_id, tag_ids, note? }` | 設定活動或 Jam 的缺口 |
| `GET /api/collab/candidates` | `requireClubOfficer` | `?club_id=&need_id=` 或 `?club_id=&tag_ids=` | 至多 8 個候選與理由文字 |
| `GET /api/collab/open-call-targets` | `requireClubOfficer` | `?club_id=&target_type=&target_id=` | 同領域、已開放的他校社團 |
| `POST /api/collab/open-calls` | `requireClubOfficer` | `{ club_id, target_type, target_id, to_club_ids[] }` | 批次徵集邀請（限流見 `SRS-COL-022`） |
| `POST /api/collab/proposals` | `requireClubOfficer` | `{ from_club_id, to_club_id, what, need_tag_ids, planned_period?, ref_type?, ref_id? }` | 送出提案（限流見 `SRS-COL-031`） |
| `POST /api/collab/proposals/[id]/respond` | 受邀社團 `requireClubOfficer` | `{ action: 'interested' \| 'declined' }` | 回覆提案 |
| `GET /api/clubs/[slug]/collab/inbox` | `requireClubOfficer` | — | 收到與送出的提案 |
| `GET /api/clubs/[slug]/relations` | `requireClubOfficer` | — | 合作過的社團 |
| `POST /api/collab/intro-requests` | `requireClubOfficer` | `{ from_club_id, to_club_id, member_user_id, note }` | 請共同社員引介 |

---

## 6. 介面需求

| 需求 ID | 需求 | 驗證 |
|---|---|---|
| `SRS-COL-UI-01` | 合作名片編輯放在「我的聚」後台；在社團頁與「一起聚」以唯讀卡片呈現。卡片使用 `src/components/ui/` 既有元件，新增元件時補 `docs/design/03-components.md`。 | `[I]` |
| `SRS-COL-UI-02` | 「一起聚」新增分頁「找合作」，預設顯示全部領域，可用「能提供」「在找」標籤篩選；既有三個分頁不變。 | `[D]` |
| `SRS-COL-UI-03` | 候選清單每列只顯示：社團名、學校、相符標籤、理由文字、共同社員（若有）、「提出合作」按鈕。每個區塊最多一個主要按鈕。 | `[I]` |
| `SRS-COL-UI-04` | 所有按鈕與標籤點擊範圍 ≥ 44px；表單控制項都有可讀名稱。 | `[T][I]` |
| `SRS-COL-UI-05` | 行動版（390×844）與桌機（1440×900）都要完成展示驗證。 | `[D]` |
| `SRS-COL-UI-06` | 撤回提案、關閉合作名片使用「復原」提示；檢舉、刪除合作案例使用 `useConfirm()`。 | `[I]` |

---

## 7. 非功能需求

| 需求 ID | 類別 | 需求 | 目標 |
|---|---|---|---|
| `NFR-COL-01` | 效能 | 候選社團查詢 | P95 ≤ 800 ms（1,000 個開放名片時） |
| `NFR-COL-02` | 安全（限流） | 提案、徵集、引介請求 | 依 `SRS-COL-022`、`031`、`042`；超過回 429 與白話說明 |
| `NFR-COL-03` | 隱私 | 不外露個人聯絡方式；共同社員姓名須本人同意 | 自動測試覆蓋 |
| `NFR-COL-04` | 治理 | 提案可檢舉；管理員下架寫入 `audit_logs` | 沿用 `SRS-GOV-002` |
| `NFR-COL-05` | 一致性 | 介面不出現 `officers_only`、`open_call`、`pending` 等代號 | `tests/` 文字檢查 |

---

## 8. 營運指標（只在後台）

| 指標 | 定義 | 目標〔推〕 | 對應 |
|---|---|---|---|
| 公開合作意向比例 | 已開放名片的認證社團 ÷ 全部認證社團 | ≥ 30% | 研究 §2.5 |
| 每 100 社每學期促成的跨校合作數 | `collab_proposals.status='realized'` 或徵集接受數 | ≥ 65 | 北極星 |
| 其中先前無往來的比例 | 促成時 `club_relations` 不存在 | ≥ 70% | 驗證「原本不會發生」 |
| 其中跨領域的比例 | 雙方 `domain_ids` 無交集 | ≥ 40% | 驗證跨領域 |
| 提案回覆率 | 14 天內有回覆 ÷ 送出 | ≥ 60% | 防垃圾提案 |
| 送出提案到雙方確認的天數中位數 | — | ≤ 7 天 | 成本 |
| 聯合活動參與校數 | 每場 Jam 的參與學校數 | 平均 ≥ 8 | 同領域覆蓋率 |

以上指標**不得**出現在任何前台畫面（AGENTS.md 規則 3）。

---

## 9. 驗收條件（每階段）

| 階段 | 驗收 |
|---|---|
| P1 | 幹部能建立、修改、關閉合作名片；「只給幹部」對非幹部回 404；換屆時會提示確認；`npm run typecheck`、`npm test` 通過 |
| P2 | 建立 Jam 標缺口後 3 秒內看到候選與理由；舊 `needed_roles` 遷移無遺失；徵集邀請會送通知且受限流 |
| P3 | 提案送出、回覆、過期、檢舉全流程可走完；共同社員只露已同意者；合作作品與 Jam 可共同署名並產生合作案例 |
| P4 | 合作過的社團跨換屆仍可見；主動推播只在門檻達成後開啟，且每社每週 ≤ 2 則 |
| P5 | 達到評估門檻後另行決定 |

---

## 10. 追溯

| 需求 | 研究依據 | 參考產品 |
|---|---|---|
| `SRS-COL-001`–`007` | §6.2 能力看不見；§8 第 5、6 名 | GitHub 標籤、LinkedIn Open to Work |
| `SRS-COL-010`–`015` | §6.2 缺口出現就來不及；§8 第 2 名 | Upwork、Devpost（反例） |
| `SRS-COL-020`–`023` | §6.1 覆蓋率低；§8 第 3 名 | Luma、Upwork Quick Invites |
| `SRS-COL-030`–`036` | §6.2 找到了卻不能提案 | Upwork 邀請 |
| `SRS-COL-040`–`043` | §6.2 信任橋；§8 第 1 名 | LinkedIn 共同聯絡人 |
| `SRS-COL-050`–`053` | §6.3 缺觀眾；§8 第 3 名 | Instagram Collabs、CampusGroups |
| `SRS-COL-060`–`063` | §6.1 關係存在人身上；§8 第 6 名 | CampusGroups 換屆、Slack Connect |
| `SRS-COL-070`–`074` | §6.4 模型比對；§8 第 8 名 | Hinge（只借頻率）、YC 審核 |
| `SRS-COL-080`–`081` | §6.1 可靠度；§8 第 9 名 | Airbnb 雙向評價 |

---

## 11. 判斷說明

- **「只給幹部看」為預設**：研究中 LinkedIn 公開頭像框被認為「很急」。這和 01-brand「克制」的原則一致，所以預設不公開。
- **合作次數只在本社後台**：合作次數可以當作社團的記憶，但公開就會變成排行，違反規則 3。
- **理由文字取代分數**：規範沒寫推薦理由的格式。依 01-brand 白話原則，理由只寫事實（相符標籤、共同社員、近期作品），不寫評價詞。
- **不做社團間聊天**：PRD 已定「不搶 LINE／DC」。提案只負責讓雙方交換社團聯絡方式。

---

## 12. 增補：跨校合辦雷達（`SRS-COL-090`–`095`，2026-12-04 已上線）

將「找合作」從人工下拉篩選升級為 AI 主動跨校撮合，但嚴守「**AI 只負責發現交集切入點，不替幹部寫死活動企劃、不代送提案**」原則。

### 12.1 功能需求

| 需求 ID | EARS 需求陳述 | 驗證 |
|---|---|---|
| `SRS-COL-090` | 系統**必須**從認證社團的公開貼文、活動與簡介抽取「主題／受眾（`theme_embedding`）」與「技能／形式（`skill_embedding`）」雙面向 1536 維向量，並以 `source_hash` 快取，語料未變動時不重算。 | `[T]` |
| `SRS-COL-091` | 系統**必須**僅對認證社團幹部（`owner`/`editor`）在「一起聚 → 找合作」上方顯示跨校合辦雷達，每社團每次呈現至多 3 組跨校候選（排除同校、已勾選 `radar_opt_out`、30 天內已跳過及已有進行中提案之社團），優先召回「技能互補」（`0.65 * themeSim - 0.35 * skillSim`），其次「主題重疊」，並於無 embedding 環境降級。 | `[T][D]` |
| `SRS-COL-092` | 系統**必須**在雷達卡片上呈現「交集切入點（A × B）」、雙欄「你們出／對方出」專長摘要與雙方真實作品／活動連結；所有出處 ID **必須**經後端驗證存在於真實語料（防止 AI 幻覺），且**不得**顯示契合度百分比或分數。 | `[T][I]` |
| `SRS-COL-093` | 當幹部點擊「有興趣聊聊」時，系統**必須**開啟既有 `ProposalDialog` 並預填低壓力開放式破冰句與建議合作標籤，由幹部確認後送出成為既有 `collab_proposals(status='pending')`，維持雙向同意機制。 | `[T][D]` |
| `SRS-COL-094` | 當幹部點擊「先跳過」時，系統**必須**於 30 天內不再推同一跨校社團，並提供即時「復原」提示；手動「換一批」受限流保護（每社團每 10 分鐘至多 5 次）。 | `[T][D]` |
| `SRS-COL-095` | 系統**必須**於社團後台合作設定提供「暫停出現在其他社團的跨校合辦雷達」（`club_collab_profiles.radar_opt_out`，僅社長可修改）。 | `[T][D]` |

### 12.2 資料表與介面
- **資料庫遷移**：`drizzle/0008_collab_radar.sql`（新增 `club_radar_profiles`、`collab_radar_matches`、`club_collab_profiles.radar_opt_out`）。
- **API**：`GET /api/collab/radar?club_id=...[&refresh=1]`、`PATCH /api/collab/radar/[id]`。
- **前端元件**：`src/components/collab/CollabRadarSection.tsx`（含 `ClubMark` 扇貝章、雙欄專長與作品出處、票根底欄，由 `FindCollabTab.tsx` 嵌入）。

### 12.3 配對演算法與實作細節（3-Stage Pipeline）
1. **Stage 1｜雙面向側寫抽取（Aspect-split Embeddings）**：
   - 聚合社團簡介、近 5 篇已發布貼文、近 5 場活動與合作名片，計算 `source_hash`（雙軌 FNV-1a）；內容未變更直接複用快取。
   - 透過 `chatJson` 拆成兩個獨立面向文字：`theme_summary`（主題／受眾）與 `skill_summary`（技能／形式），各自呼叫 `generateEmbedding` 轉成 1536 維向量存入 `club_radar_profiles`（PostgreSQL `pgvector`＋HNSW 索引）。
2. **Stage 2｜跨校互補召回（Repulsion Regularization）**：
   - 參考 *TeamUp* 互補團隊模型，避免單一餘弦相似度只召回同質社團（濾泡效應）。
   - 以 `pgvector` 計算 `themeSim = 1 - (theme_A <=> theme_B)` 與 `skillSim = 1 - (skill_A <=> skill_B)`：
     - **技能互補組（優先，Top 5）**：門檻 `themeSim >= 0.45` 且 `skillSim <= 0.78`，排序分數 `score = 0.65 * themeSim - 0.35 * skillSim`（獎勵主題受眾相關、懲罰技能過度重疊）。
     - **主題重疊組（補充，Top 3）**：門檻 `themeSim >= 0.65`。
   - **降級路徑**：無 embedding 環境改以「不同 `category`＋`domain_ids` 交集」召回。
3. **Stage 3｜批次重排與防幻覺驗證**：
   - 單次 `chatJson` 輸入自社與最多 8 間候選社團（以短代號 `C1`/`S1`/`T1` 對應真實貼文／活動），僅輸出客觀「A × B 交集切入點」與雙方現有專長（避免過度規定活動細節造成 Design Fixation 與老梗坍縮）。
   - 後端以 `validateRadarEvidence` 強制驗證每筆出處皆存在於真實語料，寫入 `collab_radar_matches` 快取 7 天。
