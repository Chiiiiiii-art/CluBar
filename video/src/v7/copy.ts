import { snap } from '../timeline';
import { type Sub } from '../subtitle-rules';

/**
 * V7 時間軸（全片秒數）。腳本：plan/v7-script.md。
 * 畫面剪點吸附到配樂拍點（snap，距離 ≤ 0.25 秒才吸）；字幕不吸附。
 */
const RAW = {
  chaosS: 0,
  sort: 5.4, // 句子收攏成三堆
  stat: 7.6, // 74% 數據
  find: 12.0, // 找社團？
  play: 13.8, // 不如玩社團
  search: 16.4, // 學生：AI 一句話找
  event: 25.0, // 學生：時間、程度、氣氛
  chaosO: 33.6, // 幹部的亂
  swap: 39.0, // 換屆？
  remember: 40.8, // 社團自己記得
  poster: 43.2, // 幹部：AI 海報解析
  handover: 52.4, // 幹部：交接
  radarQ: 61.6, // 社團只跟熟的合作？
  radarMap: 64.2, // 太像／太遠／接得上
  radarCard: 68.4, // 雷達卡＋雙方同意
  montage: 76.4, // 一學期快剪
  end: 83.8, // 片尾
  total: 89.2,
} as const;

export type Key = keyof typeof RAW;
export const T = Object.fromEntries(
  Object.entries(RAW).map(([k, v]) => [k, k === 'chaosS' || k === 'total' ? v : snap(v)])
) as Record<Key, number>;
export const V7_TOTAL = T.total;

/** 字幕（全片秒數）。每則 ≤ 16 字，停留 ≥ 字數÷4.5＋0.5 秒 */
export const V7_SUBS: Sub[] = [
  { start: T.search + 0.3, end: T.event - 0.1, text: '說出你的狀況，AI 幫你找' },
  { start: T.event + 0.3, end: T.chaosO - 0.2, text: '去之前，就知道時間、程度、氣氛' },
  { start: T.poster + 0.3, end: T.handover - 0.1, text: '丟一張海報，AI 抓出漏寫的' },
  { start: T.handover + 0.3, end: T.radarQ - 0.2, text: '交接一按，權限和經驗一起帶走' },
  { start: T.radarMap + 0.3, end: T.radarCard + 2.0, text: 'AI 幫社團找圈外的搭檔' },
  { start: T.radarCard + 2.2, end: T.montage - 0.2, text: '雙方都點頭，才開始合作' },
];

/** 學生端問卷開放題原文（n＝73），逐字，可截片段。pile：0 時間、1 程度、2 氣氛、null 不歸堆 */
export const STUDENT_QUOTES: { text: string; pile: 0 | 1 | 2 | null }[] = [
  { text: '因為時間對不上故放棄', pile: 0 },
  { text: '我想加吉他，最後沒加因為我沒吉他', pile: 1 },
  { text: '有認識的人才選擇一起加入', pile: 2 },
  { text: '時間太少，很麻煩', pile: 0 },
  { text: '我在網路上看一看別人評價，然後後來懶得去', pile: null },
  { text: '想知道對自己有沒有幫助', pile: 1 },
  { text: '感覺不好相處', pile: 2 },
  { text: '有大概先去他的ig/fb帳號看看有沒有在經營', pile: null },
  { text: '後來有去試聽但因為時間問題沒有積極參與', pile: 0 },
  { text: '去參加過幾次社課 覺得不太有興趣', pile: null },
];
export const PILES = ['時間', '程度', '氣氛'] as const;

/** 幹部端：前五句是真人幹部訪談（n＝3）的意思，其餘來自模擬訪談整理 */
export const OFFICER_QUOTES = [
  '報帳單怎麼填？',
  '微課程經費怎麼申請？',
  '只拿到出納盒跟帳本',
  '粉專權限還在前社長手上',
  '副社好久沒發文了',
  'FB、IG、Discord 各發一遍',
  '2FA 綁在前社長手機',
  '這學期要跑哪些流程？',
];

/** 快剪：一學期 */
/** w/h：png 像素；cw：只取左邊這麼寬（裁掉被截斷的按鈕）。畫面倍率由 V7 依版面自動算 */
export const MONTAGE: { month: string; who: string; word: string; img: string; w: number; h: number; cw?: number }[] = [
  { month: '九月', who: '學生', word: '訂閱行事曆', img: 'm-cal', w: 316, h: 88 },
  { month: '九月', who: '學生', word: '先問再去', img: 'm-qa-head', w: 1120, h: 82 },
  { month: '十月', who: '幹部', word: '一次發完', img: 'm-publish-head', w: 1300, h: 160 },
  { month: '十二月', who: '幹部', word: '交評鑑', img: 'm-eval-head', w: 1640, h: 192, cw: 1300 },
  { month: '十二月', who: '校方', word: '收評鑑', img: 'm-admin-head', w: 1060, h: 360 },
  { month: '六月', who: '校方', word: '一鍵匯出', img: 'm-admin-csv', w: 570, h: 120 },
];
export const SHOT = 1.2;

/** 音效：只有三種（打字、完成、掃描）。秒數為全片秒數，sfx/cues/v7.py 讀 */
export const V7_CUES = [
  { t: T.search + 0.5, kind: 'typing', dur: 1.5, n: 16 },
  { t: T.event + 5.6, kind: 'chime' },
  { t: T.poster + 0.8, kind: 'scan', dur: 1.6 },
  { t: T.handover + 2.0, kind: 'chime' },
  { t: T.radarCard + 4.6, kind: 'chime' },
];
