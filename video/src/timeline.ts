// 配樂與剪點吸附：全片唯一的音樂常數來源。分析見 plan/05-music-map.md（scripts/analyze-music.mjs）。
export const FPS = 30;

export const MUSIC = {
  file: 'music/whistle-happy.mp3', // Whistle Happy Background Music／MaksymMalko，Pixabay Content License
  bpm: 82, // 梳狀搜尋結果；164 為倍速候選
  firstBeat: 0.267, // 曲中第一拍（秒）
  /** 起播偏移：影片 0 秒＝曲中 11.0 秒，讓曲中 31.0 秒（第 10 小節，A→B 段落轉換的重拍）落在影片 20.0 秒 */
  offset: 11.0,
  /** 第一幕壓低（曲子開頭就有律動，沒有安靜前奏）；20.0 進拍時回到正常音量 */
  act1Db: -9,
  bodyDb: -3, // 口哨不刺耳的基準音量
  fadeIn: 0.3,
  fadeOutSec: 1.0, // 片尾 ACT.end 前 1 秒淡出
} as const;

const PERIOD = 60 / MUSIC.bpm;
/** 影片時間 t 最近的拍點（影片秒數） */
export const nearestBeat = (t: number) => {
  const songT = t + MUSIC.offset;
  const k = Math.round((songT - MUSIC.firstBeat) / PERIOD);
  return MUSIC.firstBeat + k * PERIOD - MUSIC.offset;
};
/** S9：t（影片秒）當下或之後的下一個拍點（影片秒）；n＝再往後數幾拍。用來把打勾、高亮、落地對齊配樂 */
export const onBeat = (t: number, n = 0) => {
  const k = Math.ceil((t + MUSIC.offset - MUSIC.firstBeat) / PERIOD - 1e-6) + n;
  return MUSIC.firstBeat + k * PERIOD - MUSIC.offset;
};
/**
 * 吸附規則：畫面剪點移到最近拍點，距離超過 0.25 秒就不動。
 * 只用在畫面剪點／動作起點；字幕時間不吸附（停留只可加長，不可縮短）。
 */
export const snap = (t: number) => {
  const b = nearestBeat(t);
  return Math.abs(b - t) <= 0.25 ? +b.toFixed(3) : t;
};

/**
 * 各幕起點（全片秒數）。第一幕改寫後若變長，只改這裡，後面各幕整體平移。
 * 第二幕以後的元件一律寫成「ACT.xx + 相對秒數」，不要寫死絕對秒數。
 */
export const ACT = {
  a1: 0,
  a2: 20.0, // 撕章進產品（進拍）
  a3: 40.0, // AI 草稿
  a4: 62.0, // 卡位（硬切）
  a5: 74.0, // 貼紙簿＋片尾
  end: 82.0,
} as const;

/** 第一幕與撕章的剪點（分鏡原始秒數 → 吸附後） */
export const CUT = {
  fadeFaint: snap(1.0),
  push: snap(4.0),
  stubs: snap(7.0),
  dim: snap(10.5),
  flicker: snap(14.0),
  recede: snap(18.5),
  curl: snap(19.5),
  peel: snap(20.0), // 撕章＝進拍
  peelOut: 20.5, // 翻面結束（撕章後 0.5 秒），背面卡片開始放大淡出
  peelEnd: 20.8, // 背面卡片在此完全淡出，之後才淡入搜尋視窗（不疊影）
  toRec: 21.0, // 最近拍點差 0.27 秒，超出吸附範圍，維持原值
} as const;
