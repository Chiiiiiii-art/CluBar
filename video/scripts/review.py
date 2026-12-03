# 影片驗收：切幀表＋定格偵測。用法：python scripts/review.py <video.mp4> [outDir]
# 1) 每 0.25 秒抽一格（480×270），每 16 格（每 0.5 秒取一）排成 4×4 切幀表 sheet-NN.png
# 2) 相鄰格平均像素差 < STILL 視為「沒動」，列出連續沒動 ≥ MAX_STILL 秒的區段（驗收 A1）
# 3) 第 0 格標準差（驗收 A2：不可是空白縮圖）
import glob, os, shutil, subprocess, sys
from PIL import Image, ImageChops, ImageDraw, ImageStat

video = sys.argv[1]
out = sys.argv[2] if len(sys.argv) > 2 else 'out/review'
FFMPEG = os.path.abspath('node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe')
STEP, STILL, MAX_STILL = 0.25, 0.6, 1.5

shutil.rmtree(out, ignore_errors=True)
os.makedirs(f'{out}/f')
subprocess.run([FFMPEG, '-loglevel', 'error', '-y', '-i', video, '-r', str(1 / STEP), '-s', '480x270', f'{out}/f/%04d.png'], check=True)
fs = sorted(glob.glob(f'{out}/f/*.png'))
t = lambda i: i * STEP

# 定格偵測
diffs = [sum(ImageStat.Stat(ImageChops.difference(Image.open(a).convert('L'), Image.open(b).convert('L'))).mean) for a, b in zip(fs, fs[1:])]
runs, start = [], None
for i, d in enumerate(diffs + [99]):
    if d < STILL and start is None:
        start = i
    elif d >= STILL and start is not None:
        if (i - start) * STEP >= MAX_STILL:
            runs.append((t(start), t(i)))
        start = None
total = sum(b - a for a, b in runs)
print(f'STILL RUNS (>= {MAX_STILL}s, diff < {STILL}): {len(runs)}, total {total:.1f}s')
for a, b in runs:
    print(f'  {a:5.2f}-{b:5.2f}  ({b - a:.2f}s)')

f0 = ImageStat.Stat(Image.open(fs[0]).convert('L')).stddev[0]
print(f'FRAME0 stddev {f0:.1f} ({"OK" if f0 > 25 else "BLANK?"})')

# 切幀表：每 0.5 秒一格
picks = fs[::2]
for s in range(0, len(picks), 16):
    sh = Image.new('RGB', (1920, 1080), 'white'); dr = ImageDraw.Draw(sh)
    for k, f in enumerate(picks[s:s + 16]):
        n = fs.index(f); x, y = (k % 4) * 480, (k // 4) * 270
        sh.paste(Image.open(f), (x, y)); dr.rectangle([x, y, x + 62, y + 22], fill='black'); dr.text((x + 4, y + 4), f'{t(n):.1f}s', fill='yellow')
    sh.save(f'{out}/sheet-{s // 16:02d}.png')
print(f'sheets: {out}/sheet-*.png')
