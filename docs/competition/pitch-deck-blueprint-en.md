# CluBar Competition Pitch Deck Blueprint & QA Specification (v2.0 — Slim Edition)

> **Event:** Microsoft × NCU AI Innovation Demo Day 2026 (*AI for Better Campus & Life*)
> **Team:** **Chiiiiiii** | **Solo Founder:** Yu-Chi Liang (梁祐齊, NCU MIS M.S. Year 1)
> **Submission Deadline:** 2026-12-04 23:59 (`.pptx` ≤ 100 MB; supplements ≤ 10 MB/file)
> **Export Workflow:** Render static 16:9 PDF → convert to `.pptx` → inject Speaker Notes into PowerPoint notes pane via `python-pptx` (final `.pptx` ≤ 100 MB).
> **Format:** 10-Slide Main Deck (scannable in 3 seconds/slide) + 6-Slide Appendix (deep-dive Q&A ammo) + Speaker Notes on every slide.

---

## 0. Non-Negotiable Anti-Clutter Rules (Learned from Airbnb, Dropbox, Notion, Kalshi & YC)

**Every implementation agent MUST obey these 6 rules before writing a single slide:**

1. **Strict Word Budget (Main Slides 1–10):** Target **30–55 words per main slide** (excluding small source footnotes) and **45–65% whitespace**. If a slide exceeds ~65 words or needs >3 boxes, cut prose or move details to Appendix A1–A6.
2. **Zero Code / Engineering Plumbing on Main Slides 1–10:** Do NOT put file paths (`src/lib/...`), code identifiers (`draft.ts`, `fairness-v2.test.ts`, `validateRadarEvidence`, `radar_opt_out`, `<raw_material>`, `generateVisionOrRawDraft`), or vector dimensions (`1536-d`) on Main Slides 1–10. Keep all technical internals strictly in **Appendix A4 & A6**.
3. **Zero Meta-Rubric or Prompt Scaffolding on Slides:** NEVER print internal checklist tags like `B4`, `Rule G3 Compliance`, `LINKEDIN PATTERN`, `SOCIAL IMPACT HOOK`, `Honesty check:`, `CORRELATION CITED HONESTLY`, or internal TODOs (`verify prod env vars`).
4. **Zero HTML-Viewer Artifacts:** Because slides are exported as static PDF → `.pptx`, NEVER include keyboard shortcut hints (`Press N for Speaker Notes...`) or fake clickable toggle buttons (`[Complementary] [Same-Skill]`).
5. **Visual & Brand Rules:** CluBar semantic tokens only (`docs/design/02-tokens.md`). Vermilion (`brand`) strictly for primary emphasis. Zero popularity vanity metrics (no likes, follower counts, rankings, or match percentages in UI). Uncropped club media. Brand spelling is always **`CluBar`** (never `CLU-BAR`).
6. **Assertion-Evidence Discipline:** Every slide headline is one complete conclusion sentence (≥ 32pt); body text ≥ 20–24pt; footnotes ≥ 11–13pt.

---

## 1. Core Narrative & Brand Taglines

- **Opening Tagline (Slide 1):** **「找社團，不如玩社團」** — *Don't just search for clubs — experience them.*
- **Closing Tagline (Slide 10):** **「麻煩的，給 AI；好玩的，留給你」** — *Leave the friction to AI. Keep the fun for yourself.*
- **Three Product Pillars (Slides 4–7):**
  - **Explore（別的聚）** — Student discovery
  - **My Club（我的聚）** — Officer operations & club memory
  - **Together（一起聚）** — Cross-campus collaboration

---

## 2. Main Deck Blueprint (10 Slides — Slim & Scannable)

### Slide 1 — Cover
- **Target Word Count:** ~35 words
- **Headline:** **CluBar（社團聚）：Don't just search for clubs — experience them.**
- **Tagline Pill:** `「找社團，不如玩社團」`
- **Subhead (1 line):** AI-powered campus club discovery & cross-campus collaboration.
- **Metadata:** Team **Chiiiiiii** | Yu-Chi Liang (梁祐齊) · NCU MIS M.S. Year 1
- **Visual:** Minimal split cover. Left: Logo + headline + team. Right: Clean "Campus Sticker Book" preview card with 3 uncropped club works + 3 pillar badges (`別的聚 · 我的聚 · 一起聚`).
- **Footer:** `Microsoft × NCU AI Innovation Demo Day 2026` | `CLUBAR · COVER` *(NO keyboard shortcuts!)*
- **Speaker Notes:** CluBar replaces name-based club hunting with work-first, intent-driven discovery, using AI to strip away information and handover friction for students and club officers.

---

### Slide 2 — Problem 1: Supply Exists, Official Entry Is Broken
- **Target Word Count:** ~45 words
- **Headline:** **64% of NCU's 119 clubs are active, yet only 35% are reachable and active via the school directory.**
- **Visual (3 Big Numbers + Clean Horizontal Funnel + 1 Quote):**
  - **64%** (`76/119`) — Posted in the last 3 months.
  - **35%** (`42/119`) — Reachable & active from school directory *(27 active clubs unlisted)*.
  - **11%** (`12/113`) — Publicly list regular meeting times.
  - Horizontal bar funnel (`119 → 76 → 42 → 12`).
  - Bottom Pull-Quote (Real NCU Student): *"透過社團博覽會，但沒有很清楚在幹嘛"* — *Went to the club expo, still had no idea what they actually do.*
- **Footnote:** Source: Full census of 119 NCU clubs (NCU Extracurricular API, 2026-11-30) & NCU student survey (n=73, 2026-12-04).
- **Speaker Notes:** Campus clubs actively create content, yet the official directory surfaces only about one-third of active clubs and almost none disclose beginner logistics like meeting times.

---

### Slide 3 — Problem 2: Three Structural Breaks
- **Target Word Count:** ~50 words
- **Headline:** **Students can't see in, newcomers hit expectation gaps, and officers restart from scratch every year.**
- **Visual (3-Column Grid — Clean & Balanced):**
  1. **Discovery Fails — `40%`** (`6/15` never-joined): Cite *"can't tell what clubs do"* or *"don't know which fits me"* as top blocker.
  2. **Transparency Fails — `74%`** (`20/27` active members): Hit post-joining expectation gaps — **time (8), skill level (7), vibe (7)**, not topics (4). *(Small clean bar chart)*
  3. **Handover Fails — `3 / 3`** (interviewed officers, 4 clubs): Admin procedures missing from handover; social posting rights locked to individuals.
     - Quote (Officer P3): *「行政流程實際的處理方法……還是得靠自己去搜尋資料研究才行」*
- **Footnote:** Source: NCU MIS undergrad survey (n=73, single-class convenience sample, 2026-12-04; 52% overall cited "no time" — scope disclosed in A1) & officer interviews (n=3, 2026-12-01). *(Note: Keep scope disclosure in footnote/A1, NOT in a boxed "Honesty check" label.)*
- **Speaker Notes:** First-hand data from both students and officers points to one root cause: club knowledge and beginner logistics live in people's heads or scattered posts, not in a shared club record.

---

### Slide 4 — Paradigm Shift: 1.0 vs. 2.0 (Drops into Spoken Transition for Final 3-Min Pitch)
- **Target Word Count:** ~50 words *(Cut 50% from v1.0!)*
- **Headline:** **Club Discovery 1.0 relies on names and luck; 2.0 lets AI read content and match intent.**
- **Visual (Notion-Style Clean Left vs. Right Contrast — Max 1 short line per item):**
  - **Status Quo 1.0** (`Directory · IG · LINE · Expo`):
    - × **Name-First Wall:** Must know club name before searching.
    - × **Blind Logistics:** Time, fee, and skill level missing on posters.
    - × **Siloed Collabs:** Cross-campus ties depend on personal networks.
    - × **Annual Reset:** Admin know-how leaves when officers graduate.
  - **CluBar 2.0** (`Three AI Pillars`):
    - **1. Explore（別的聚）:** Describe what you want — no club name needed.
    - **2. My Club（我的聚）:** Drop a poster → AI fills gaps; records & evaluation packs stay with the club.
    - **3. Together（一起聚）:** AI Radar pairs complementary clubs across schools.
  - Bottom 1-line anchor: *FB & Discord stay for internal chat; CluBar is the external discovery & cross-cohort layer.*
- **Speaker Notes:** We are not asking clubs to abandon FB or Discord. CluBar adds the missing cross-club discovery layer for students and institutional memory for officers.

---

### Slide 5 — AI Pillar 1 · Explore（別的聚）: Plain-Language Discovery
- **Target Word Count:** ~40 words *(Airbnb 3-Step Product Layout — zero backend plumbing!)*
- **Pillar Badge:** `EXPLORE · 別的聚`
- **Headline:** **Students type one plain sentence; AI finds matching clubs without knowing their names.**
- **Visual (Left: 3-Step User Flow · Right: Big Zoomed Live UI):**
  - **Left (3 crisp steps, max 10 words each):**
    1. **Type Plain Intent:** *"想學畫畫，沒基礎，一週只能空一晚"*
    2. **AI Reads Real Works:** Semantic search matches meaning, schedule, and skill level.
    3. **Decide With Clarity:** Surfaces beginner tags, non-member access, and uncropped works.
  - **Right (Hero Live UI Screenshot):** Search bar (`↓ No club name typed`) + zoomed result card (`中大松風美術與插畫社`) + red match callout + zoomed `參加條件` chips (`零基礎可 · 非社員可參加 · 藝文時數 2 小時`).
- **Footnote:** Live in CluBar (`別的聚`). Vector search details in Appendix A4.
- **Speaker Notes:** Keyword search fails when freshmen describe anxieties or schedule limits instead of club names. Semantic search turns plain intent directly into beginner-clear club matches.

---

### Slide 6 — AI Pillar 2 · My Club（我的聚）: Poster-to-Post + Missing-Info Guard
- **Target Word Count:** ~45 words
- **Pillar Badge:** `MY CLUB · 我的聚`
- **Headline:** **Drop in an existing poster; AI structures the event and flags the beginner info clubs forget.**
- **Visual (Before → After + 3-Number Benchmark Strip):**
  - **Left (Before):** Real NCU Cat Club poster (`喵喵義賣`). Caption: *Date & stall visible — beginner essentials omitted.*
  - **Center Arrow:** `Vision AI + Guard →`
  - **Right (After — Zero Code Identifiers):**
    - Top card (`Extracted Strictly from Poster`): `喵喵義賣 · 4/22, 23 18:00–20:00 · 宵夜街 七七乳加` *(nulls never guessed)*.
    - Highlighted Yellow Alert (`Missing-Info Guard`): `Flagged: Fee · Non-members? · Learning hours` — officer completes before publishing.
    - Bottom compact real UI preview: Labeled clearly **`Live CluBar Draft UI (Another NCU Example: Art Club)`** *(or swap to `喵喵義賣` live UI if available; fix spelling to `CluBar`!)*.
  - **Bottom Metric Strip (3 Big Numbers):**
    - **`6 / 7 (86%)`** real NCU posters flagged for missing beginner info
    - **`100% (7 / 7)`** omitted fee, beginner-friendly & non-member status
    - **`0 False Positives`** on non-event awareness poster (`喵喵社宣導`)
- **Footnote:** Benchmark (2026-12-04): n=7 completed vision parses across 5 NCU clubs (`examples/posts/`); details & timeout log in Appendix A1.
- **Speaker Notes:** Officers already make posters. CluBar ingests them as-is and catches the exact time, fee, and eligibility gaps behind the 74% post-joining mismatch.

---

### Slide 7 — AI Pillar 3 · Together（一起聚）: Cross-Campus Collab Radar
- **Target Word Count:** ~45 words *(Plain English steps, zero code names, zero fake toggle buttons!)*
- **Pillar Badge:** `TOGETHER · 一起聚`
- **Headline:** **AI Cross-Campus Radar pairs clubs by shared themes and complementary skills — breaking echo chambers.**
- **Visual (Top 3-Step Plain Flow + Bottom Split: Real Card & Formula Bar):**
  - **Top 3 Steps (1 short line each):**
    1. **Split Topic vs. Craft:** Separates *who you serve* from *what skills you bring*.
    2. **Reward Complementarity:** `0.65·Topic − 0.35·Skill` surfaces cross-skill partners, not clones.
    3. **Verify Real Evidence:** Every *"You bring / They bring"* claim links to verified club posts.
  - **Bottom Left (Zoomed Real Radar Card):** `NCU Game Dev (創遊社) × NTHU Maker Club (清大創客智造社)` — *"You bring: Unity/Shader · They bring: 3D printing/hardware controllers"*.
  - **Bottom Right (Clean Static Visual — NO fake toggle pills):** Header `Why Complementary Matching Wins`:
    - Theme Similarity (`+0.65`): `0.78`
    - Skill Similarity (`−0.35` penalty): `0.25`
    - Complementary Score: **`+0.42` (Strong Cross-Skill Match)**
- **Footnote:** Shipped 2026-12-04. Algorithm math & verification pipeline in Appendix A4.
- **Speaker Notes:** Traditional similarity search creates filter bubbles. Our repulsion formula pairs clubs with shared audiences and complementary crafts—AI suggests the intersection, officers send the invite.

---

### Slide 8 — Responsible AI & Fair Discovery
- **Target Word Count:** ~50 words *(Cut 50% from v1.0! Zero filenames, zero inner grey boxes!)*
- **Badge:** `MICROSOFT RESPONSIBLE AI`
- **Headline:** **AI stays an assistant: zero fabrication, zero popularity bias, and humans hold the final button.**
- **Visual (Clean 2×2 Grid — 1 bold title + 1 crisp sentence per card):**
  1. **Grounded & Verified (Reliability):** Extracts strictly from source posters and validates every Radar citation against real database records.
  2. **Fair by Design (Inclusiveness):** Zero like counts, follower counts, rankings, or match percentages — small clubs compete on work, not clout.
  3. **Human-in-the-Loop (Accountability):** AI never auto-publishes events or auto-sends collab invites; officers review and confirm every action.
  4. **Privacy & Control (Privacy):** Zero personal emails/phones exposed; shared-member intros require opt-in; presidents can opt out of Radar in one click.
- **Footnote:** Operationalized in production code and automated guard tests (Appendix A4 & A6).
- **Speaker Notes:** Responsible AI isn't a policy slide for us—it is enforced directly in our schemas, UI rules, and automated test suite.

---

### Slide 9 — Live Product, Institutional Wedge & NCU Pilot
- **Target Word Count:** ~55 words *(Removed duplicated 2-Layer Model box + removed leaked TODO footer!)*
- **Headline:** **Built and live today — architected for Azure OpenAI, launching with a 3-step NCU pilot.**
- **Visual (Clean 2-Column Layout — Breathing Room Restored):**
  - **Left — Live Today + Institutional Wedge (Kalshi-Style Moat):**
    - **Live Beta:** `clubar-kappa.vercel.app` + QR Code *(demo login in submission notes)*.
    - **Azure-Ready Stack:** Next.js 15 · PostgreSQL (`pgvector`) · Azure Blob Storage · Azure OpenAI default *(Next: Microsoft Entra ID SSO)* · **20 automated test suites passing**.
    - **Officer Retention Wedge:** **1-Click NCU 115 Evaluation Pack** (auto-compiles activities for annual digital evaluation) + Role-Based Discord Publish + Shared Campus Procedures.
  - **Right — 3-Phase NCU Rollout:**
    - **Phase 1 (Next Semester, NCU):** Onboard **20 pilot clubs** using existing posters + Evaluation Pack incentive.
    - **Phase 2 (Cross-Campus):** Activate Collab Radar across Game Dev, Photo, Music & Service clusters.
    - **Phase 3 (Scale):** Free forever for students/clubs; validate Student Affairs institutional subscription *(details in Appendix A2)*.
- **Footnote:** Full feature inventory & roadmap in Appendix A6; business model & bottom-up sizing in Appendix A2.
- **Speaker Notes:** Built end-to-end as a working beta. The 1-Click Evaluation Pack aligns directly with NCU's 115 digital evaluation criteria—giving clubs an immediate reason to keep records updated.

---

### Slide 10 — Impact & Call to Action
- **Target Word Count:** ~55 words *(Stripped all meta-tags!)*
- **Badge:** `IMPACT · THEORY OF CHANGE`
- **Headline:** **「麻煩的，給 AI；好玩的，留給你」— turning scattered club info into lasting campus belonging.**
- **Visual (4-Card Left-to-Right Flow + Concrete Ask + Brand Anchor):**
  1. **AI Input:** Plain-language search, poster guard, and cross-campus Radar.
  2. **Immediate Output:** Beginner-clear events, searchable archives, 1-click evaluation packs.
  3. **Campus Outcome:** Confident student choices, clean handovers, new cross-campus collabs.
  4. **Long-Term Impact:** **`87.9% vs. 72.2%`** — involved students report higher campus belonging *(OSU 2024 survey)* & clubs survive leadership transitions.
- **Bottom Concrete Ask:**
  - *"We invite the NCU Extracurricular Activities Division to partner on a **20-club pilot next semester** — giving clubs zero-effort digital evaluation packs while giving students a better way to experience campus life."*
- **Bottom Right Anchor:** **CluBar（社團聚）** · `找社團，不如玩社團` · Team Chiiiiiii · QR Code.
- **Footnote:** Source: Ohio State University 2024 Student Life Survey (belonging correlation, not causal claim); CluBar NCU poster benchmark (2026-12-04).
- **Speaker Notes:** Closes the loop on both taglines and leaves NCU with one concrete, low-friction pilot proposal.

---

## 3. Appendix Blueprint (6 Slides — All Technical & Business Deep-Dives Live Here)

- **A1 — Research Methodology & Data Transparency:** Full table of 4 primary datasets (119-club audit, n=73 survey, n=3 officer interviews, n=7/15 poster benchmark) with explicit sample limits & disclosure that 11 earlier AI-simulated interviews are excluded as evidence. *(Remove `(Rule G3 Compliance)` tag.)*
- **A2 — Business Model & Bottom-Up Market Sizing:** 2-Layer Model (Free forever for students/clubs; B2B Student Affairs institutional subscription, pricing TBD in pilot) + Taiwan bottom-up chart (**add data labels `1`, `5–10`, `139` above bars**; MOE 114: 139 universities, 1.057M students).
- **A3 — Competitive Matrix (Why FB + Discord Isn't Enough):** Clean 6-row matrix comparing CluBar vs School Directory, IG/FB, Discord/LINE, Linktree + direct answer to Officer P2's counter-evidence.
- **A4 — Technical Deep Dive: Collab Radar Math & AI Safety:** All engineering internals belong here — `theme_embedding`, `skill_embedding`, `source_hash` (FNV-1a), HNSW `pgvector`, `0.65·themeSim − 0.35·skillSim`, `validateRadarEvidence()`, `<raw_material>` prompt boundary, Zod contracts, `radar_opt_out`, graceful fallback.
- **A5 — AI Unit Cost & Cold-Start Playbook:** `~US$2.80/mo` per 100-club campus estimate (`gpt-4o-mini` + `text-embedding-3-small` with hash/7-day caching) + 3-lever cold-start playbook + real UI preview of Evaluation Pack & Officer Toolbar.
- **A6 — Shipped Code Inventory vs. Honest Roadmap:** Live in repo today (3 AI modules, Officer Ops Suite, 20 automated test suites; crop/zoom the 2 bottom UI screenshots tighter for readability) vs Next Milestones (`1. Azure OpenAI Production Hardening & Client-Side PNG Compression`, `2. Microsoft Entra ID SSO`, `3. NCU 20-Club Pilot & Pricing Validation`, `4. FB/IG Cross-Posting Feasibility`). *(Remove `"Verify production Azure OpenAI env vars on Vercel"` wording.)*

---

## 4. QA Audit Checklist (Final Gate Before Submission)

### Hard Gates (Any Fail = Reject)
- [ ] **G1 `.pptx` Packaging:** Static 16:9 PDF converted cleanly to `.pptx` ≤ 100 MB, with **Speaker Notes injected on all 16 slides**, and zero HTML shortcut text or fake toggle buttons.
- [ ] **G2 Word & Whitespace Discipline:** Main Slides 1–10 each stay within ~30–55 words (excl. footnotes) with ≥ 45% whitespace; zero code filenames/identifiers on Slides 1–10.
- [ ] **G3 Zero Meta-Leaks:** Zero internal rubric tags (`B4`, `Rule G3`, `LINKEDIN PATTERN`, `SOCIAL IMPACT HOOK`, `Honesty check:`, `CORRELATION CITED HONESTLY`) or internal TODOs (`verify prod env vars`).
- [ ] **G4 Brand & Accuracy:** Exact spelling `CluBar` everywhere; Slide 6 example clearly labeled; zero popularity metrics; uncropped club photos; every number cited with `n` & date.
- [ ] **G5 5-Pillar Coverage:** All 5 competition sections (Cover, Problem, AI, Solution, Impact) covered cleanly; ≥ 90 / 100 on competition + VC benchmark.

---

## 5. Official Judging Rubric, Finals 3-Min Script & Q&A Playbook

### 5.1 Competition Rubric Alignment (100 Points — 5 Pillars × 20%)

| Pillar (20 pts) | What Earns 5/5 (Zero Judge Doubt) | CluBar Deck Proof |
| :--- | :--- | :--- |
| **A. Problem & Need** | Concrete persona + step where they stall, backed by primary NCU data and clear gaps in existing tools (School Directory, IG/FB, Discord, Club Fair). | Slides 2–3 + Appendix A1 & A3 (`n=119` audit, `n=73` survey, `n=3` officer interviews; [empirical-research-2026-12.md](./empirical-research-2026-12.md)) |
| **B. AI Innovation** | Removing AI breaks the workflow; right model for each task; reshapes entry point rather than adding a generic chatbot; concrete Responsible AI guardrails. | Slides 4–8 + Appendix A4 (Plain-language semantic discovery, Vision poster missing-field guard, 3-stage Cross-Campus Collab Radar, human-in-the-loop & grounding) |
| **C. Solution** | End-to-end live loop from officer upload to student RSVP; working beta URL; concrete NCU 20-club pilot rollout and cold-start mitigation. | Slides 4–7, Slide 9 + Appendix A5 & A6 (`clubar-kappa.vercel.app`, 90+ automated tests) |
| **D. Impact** | Quantified before/after friction reduction; multi-role value (students, officers, Student Affairs, partner schools); clear short-to-long-term campus path. | Slide 9–10 + Appendix A2 & A5 (`~US$2.80/mo` per 100 clubs, 1-click 115 digital evaluation pack) |
| **E. Expression** | Scannable in 3 seconds per slide (assertion headline + visual proof); standalone clarity for written review; crisp 3-minute live pacing. | Slides 1–10 + V8 Demo Video (`video/`) |

### 5.2 Finals 3-Minute Live Pitch Pacing (~700 Chinese Characters)

| Time | Slides | Core Spoken Beat |
| :--- | :--- | :--- |
| `0:00–0:20` | 1–2 | Hook with NCU 119-club audit vs. student survey gap + one verbatim student quote. |
| `0:20–0:50` | 3 | Three structural bottlenecks (student entry, officer handover amnesia, closed collab circles) — one sentence + one number each. |
| `0:50–1:50` | 4–6 | Core Demo: plain-language student search → beginner checklist & RSVP; officer poster upload → missing-field AI guard → handover & evaluation pack. |
| `1:50–2:15` | 7–8 | Cross-Campus Collab Radar (complementary vs. peer matching) + Responsible AI ("AI only extracts grounded facts; officers confirm every publish/invite"). |
| `2:15–2:40` | 9 | Live beta today on Azure OpenAI + Azure Blob Storage, backed by automated guard tests and NCU 115 Evaluation Pack wedge. |
| `2:40–3:00` | 10 | Theory of change + concrete ask: partner with NCU Extracurricular Activities Division on a 20-club pilot next semester. |

### 5.3 Rapid Q&A Defense Matrix (≤ 20 Seconds per Answer)

| Likely Judge Question | Crisp Answer | Backup Slide |
| :--- | :--- | :--- |
| **How is this different from IG + Linktree + Discord?** | IG/Linktree require knowing the club's name first, and Discord locks records inside private chats. CluBar lets students discover unfamiliar clubs by plain-language intent and preserves cross-term institutional memory. | A3 |
| **What if AI hallucinates event details?** | Prompts treat raw text/posters as untrusted `<raw_material>`, extract only grounded fields, flag missing beginner info instead of guessing, and require human confirmation before publishing. | Slide 8, A4 |
| **Who pays, and does it violate university accounting rules?** | Free forever for students and clubs; no ad slots or transaction cuts. Sustainable via lightweight B2B Student Affairs annual SaaS/maintenance aligned with digital club evaluation. | A2 |
| **How do you solve cold start?** | Officers don't write from scratch—uploading existing semester posters populates events, works, and their end-of-year NCU 115 Evaluation Pack in one step. | Slide 9, A5 |
| **What is AI unit cost at campus scale?** | Using `gpt-4o-mini` + `text-embedding-3-small` with FNV-1a content-hash and 7-day Radar caching costs `~US$2.80/month` for a 100-club campus. | A5 |
| **Why hide likes, follower counts, and rankings?** | Vanity counts bury small hands-on clubs under big performance clubs. CluBar uses fairness-constrained interleaving and active-event signals instead. | Slide 8, A4 |
| **How does this map to the Microsoft Azure ecosystem?** | Live today on **Azure OpenAI** (`gpt-4o-mini`, `text-embedding-3-small`) and **Azure Blob Storage** (public media + private SAS archive); roadmap adds **Microsoft Entra ID** campus SSO and **Azure AI Search** hybrid BM25 + vector indexing at >50k posts. | Slide 9, A6 |
