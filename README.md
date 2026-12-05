# 社團聚 CluBar

> **「找社團，不如玩社團」** — 大專社團的內容探索、AI 幹部減負與跨校合辦平台。  
> 線上測試站：<https://clubar-kappa.vercel.app>

![CluBar 首頁社團動態與語意探索](./docs/competition/demo-assets/01-discover-home.png)

## 解決什麼問題

大學校園不是沒社團，而是入口斷裂、經營摩擦過高：
- **學生端**：學校名錄過時、IG／FB／Threads 貼文分散，沒先背社團名字就找不到活動；海報常漏寫「零基礎可否、非社員可否、費用、學習時數」。
- **幹部端**：每場活動重複改圖發文、學期末湊評鑑資料、換屆時雲端權限與行政眉角斷線。
- **跨校端**：想找外校社團合辦工作坊或聯展，缺乏公開作品依據與對接管道。

## 三大空間與核心功能

| 空間 | 對象 | 核心能力 |
| :--- | :--- | :--- |
| **別的聚**（`/`、`/e/[shortCode]`） | 學生、訪客 | 原比例作品牆、**AI 白話語意探索**（免知社團名直接找活動）、初心者安檢表、投票喬時間、免下載卡位入場券與行事曆訂閱 |
| **我的聚**（`/clubs/[slug]`、`/manage`） | 社長、幹部、社員 | **AI 海報視覺解析**（自動抽欄位＋提示漏填新手資訊）、一站式多平台發布中心、跨兩屆評鑑歸檔匯出、**3 步換屆交接與避雷便條**、校內行政流程卡 |
| **一起聚**（`/together`） | 跨校社團、校友 | **AI 跨校合辦雷達**（語意檢索＋互補／同領域配對＋真實作品出處＋破冰草稿）、跨校作品與接力、企業贊助主題徵集、校友經驗點名 |

### 產品與設計紀律

- **不顯示人氣數字**：介面不出現按讚數、追蹤數、報名人數、排行榜或契合度百分比，大小社團公平曝光。
- **作品原比例呈現**：社團作品與活動海報保留原始比例，不強行裁切。
- **語意設計系統**：全站採用 Tailwind CSS v4 OKLCH 語意色票（校園貼紙簿與社團通行證風格），由自動化測試嚴格守門。

## 技術架構

- **前端與全端框架**：Next.js 15（App Router）· React 19 · TypeScript 5.8 · Tailwind CSS v4
- **資料庫與檢索**：PostgreSQL（Supabase / `pgvector`）· Drizzle ORM
- **AI 服務層**：Azure OpenAI（`gpt-4o-mini` 語意重排、海報視覺解析、合辦雷達生成；`text-embedding-3-small` 向量檢索；支援逾時優雅降級與 OpenRouter 切換）
- **身分驗證與儲存**：Auth.js v5（`.edu.tw` 信箱 OTP／OAuth）· Azure Blob Storage · Web Push
- **產品影片**：Remotion 4 ＋ Python 程式合成音效引擎（獨立於 [`video/`](./video/README.md)）

## 快速啟動

### 1. 安裝套件與環境變數

需要 Node.js 22+ 與 PostgreSQL（含 `vector` 擴充）：

```bash
npm install
cp .env.example .env.local
```

依需求填入 `.env.local` 內的 `DATABASE_URL`、`DIRECT_URL`、`AUTH_SECRET` 與 Azure OpenAI 金鑰（完整欄位說明見 [`.env.example`](./.env.example)）。

### 2. 初始化資料庫與啟動開發伺服器

```bash
npm run db:migrate          # 執行 Drizzle SQL migrations
npm run db:seed             # 寫入示範學校、社團、作品與活動資料
npm run db:seed-procedures  # 寫入校園行政流程範本
npm run dev                 # 啟動 http://localhost:3000
```

### 3. 型別檢查與測試守門

```bash
npm run typecheck           # TypeScript 全專案型別檢查
npm test                    # 執行單元測試、AI 降級測試、序列化隱私檢查與 UI 設計 Token 守門
```

## 專案目錄導覽

```text
├── src/
│   ├── app/                # Next.js App Router 頁面與 API Routes
│   ├── components/         # 共用 UI 元件庫（ui/）與各業務模組元件
│   ├── db/                 # Drizzle Schema 與資料庫連線
│   └── lib/                # AI 檢索／草稿／合辦雷達服務、權限檢查與工具函式
├── drizzle/                # PostgreSQL 遷移腳本（0000–0010）
├── scripts/                # 資料庫遷移、種子資料與重設腳本
├── tests/                  # Node.js 內建測試套件（隱私、權限、AI 降級、設計 Token 守門）
├── video/                  # Remotion 產品展示影片子專案（V8 程式重繪版）
├── docs/                   # 產品規格、設計規範、競賽簡報與實證研究
│   ├── design/             # v2.5 設計系統規範（01 品牌 ～ 06 無障礙）
│   ├── competition/        # 操作指南、投影片原始碼、幹部訪談與問卷分析
│   └── archive/            # 歷史階段稽核與封存文件
├── DESIGN.md               # 單頁視覺與 Remotion 影片設計速查表
└── AGENTS.md               # 開發者與 AI 代理協作守則
```

## 延伸閱讀

- [文件總覽索引（PRD / SRS / 研究報告）](./docs/README.md)
- [五大核心流程實機操作指南](./docs/competition/demo-guide.md)
- [設計系統規範（v2.5 精修潮流貼紙風）](./docs/design/README.md)
- [Demo 影片專案說明（Remotion）](./video/README.md)
- [開發規範與不可違反原則](./AGENTS.md)
