// 從 mp4 抽格存 PNG。用法：node scripts/grab-frames.mjs <video> <outDir> <秒,秒,...|every:5>
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const [video, outDir, spec] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const probe = JSON.parse(execFileSync('npx', ['remotion', 'ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'json', video], { shell: true }).toString());
const dur = Number(probe.format.duration);
const times = spec.startsWith('every:')
  ? Array.from({ length: Math.floor(dur / Number(spec.slice(6))) + 1 }, (_, i) => i * Number(spec.slice(6))).filter((s) => s < dur)
  : spec.split(',').map(Number);
for (const s of times) {
  const name = `${outDir}/t${String(s).padStart(5, '0')}.png`;
  execFileSync('npx', ['remotion', 'ffmpeg', '-y', '-loglevel', 'error', '-ss', String(s), '-i', video, '-frames:v', '1', name], { shell: true });
  console.log(name);
}
