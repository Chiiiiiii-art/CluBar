// 配樂分析：能量包絡、onset、BPM、拍點相位、每秒 RMS。只讀音檔，不合成任何聲音。
// 用法：npx remotion ffmpeg -i public/music/whistle-happy.mp3 -ac 1 -ar 11025 <tmp>/m.wav
//       node scripts/analyze-music.mjs <tmp>/m.wav
import { readFileSync } from 'node:fs';

const buf = readFileSync(process.argv[2]);
const dataAt = buf.indexOf('data') + 8; // 簡易 WAV 解析（ffmpeg 輸出的 16-bit mono PCM）
const SR = buf.readUInt32LE(24);
const N = (buf.length - dataAt) >> 1;
const x = new Float32Array(N);
for (let i = 0; i < N; i++) x[i] = buf.readInt16LE(dataAt + 2 * i) / 32768;
const dur = N / SR;

// 一階差分當簡易高通，讓打擊／撥弦的起音比低頻持續音更明顯
const HOP = 128, WIN = 512;
const fr = SR / HOP;
const nF = Math.floor((N - WIN) / HOP);
const env = new Float32Array(nF), envHP = new Float32Array(nF);
for (let f = 0; f < nF; f++) {
  let e = 0, h = 0;
  for (let i = f * HOP, j = 0; j < WIN; i++, j++) { e += x[i] * x[i]; const d = x[i] - (x[i - 1] ?? 0); h += d * d; }
  env[f] = Math.sqrt(e / WIN); envHP[f] = Math.log(1e-6 + h / WIN);
}
const onset = new Float32Array(nF);
for (let f = 1; f < nF; f++) onset[f] = Math.max(0, envHP[f] - envHP[f - 1]);
// 去掉局部平均
const on2 = onset.map((v, f) => { let s = 0, c = 0; for (let k = f - 16; k <= f + 16; k++) if (k >= 0 && k < nF) { s += onset[k]; c++; } return Math.max(0, v - s / c); });

// 梳狀搜尋：BPM 60–180（步長 0.01）× 相位，取整首拍格上 onset 總和（除以拍數）最大者。
// 只用自相關會因小誤差在後段漂掉，所以直接對整首對格。
const score = (bpm, t0) => { const p = 60 / bpm; let s = 0, n = 0; for (let t = t0; t < dur; t += p) { const f = Math.round(t * fr); s += Math.max(on2[f - 1] ?? 0, on2[f] ?? 0, on2[f + 1] ?? 0); n++; } return s / n; };
const ac = [];
let best = { bpm: 0, t0: 0, score: -1 };
for (let bpm = 60; bpm <= 180; bpm += 0.01) {
  const p = 60 / bpm; let b = { t0: 0, s: -1 };
  for (let t0 = 0; t0 < p; t0 += 1 / fr) { const s = score(bpm, t0); if (s > b.s) b = { t0, s }; }
  ac.push([bpm, b.s]);
  if (b.s > best.score) best = { bpm, t0: b.t0, score: b.s };
}
const period = 60 / best.bpm;
const ph = { t0: best.t0 };
// 每拍強度 → 找小節第一拍（4 拍一組，哪個相位最強）
const beats = [];
for (let t = ph.t0; t < dur; t += period) { const f = Math.round(t * fr); let s = 0; for (let k = -2; k <= 2; k++) s += on2[f + k] ?? 0; beats.push({ t, s }); }
const barPhase = [0, 1, 2, 3].map((p) => beats.filter((_, i) => i % 4 === p).reduce((a, b) => a + b.s, 0));
const down = barPhase.indexOf(Math.max(...barPhase));
const rmsSec = [];
for (let s = 0; s < Math.floor(dur); s++) { let e = 0; const a = s * SR, b = Math.min(N, a + SR); for (let i = a; i < b; i++) e += x[i] * x[i]; rmsSec.push(20 * Math.log10(Math.sqrt(e / (b - a)) + 1e-9)); }
let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));

const top3 = [];
for (const v of [...ac].sort((a, b) => b[1] - a[1])) { if (top3.every((w) => Math.abs(w[0] - v[0]) > 3)) top3.push(v); if (top3.length === 5) break; }
console.log(JSON.stringify({
  dur: +dur.toFixed(3), sr: SR, bpm: +best.bpm.toFixed(1), period: +period.toFixed(4), candidates: top3.map(([b, s]) => [+b.toFixed(1), +(s / best.score).toFixed(2)]),
  firstBeat: +ph.t0.toFixed(3), downbeatPhase: down, barPhaseStrength: barPhase.map((v) => +v.toFixed(1)),
  peakDb: +(20 * Math.log10(peak)).toFixed(1),
  beats: beats.slice(0, 64).map((b, i) => [i, +b.t.toFixed(3), +b.s.toFixed(2), i % 4 === down ? 'D' : '']),
  rmsSec: rmsSec.map((v) => +v.toFixed(1)),
}));
