/**
 * A4：微閃。from 之後在章的外框疊一層 cobalt 3px，不透明度依週期 1.6 秒起伏（各章相位錯開），
 * 只換框色、不縮放，避免和墨色硬陰影錯位。前 0.3 秒淡入免得同時跳。
 */
export function flicker(t: number, from: number, phase: number) {
  if (t < from) return 0;
  const env = Math.min(1, (t - from) / 0.3);
  const wave = 0.5 - 0.5 * Math.cos((2 * Math.PI * (t - from)) / 1.6 + phase);
  return env * (0.25 + 0.75 * wave);
}
