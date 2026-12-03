import React from 'react';
import { AbsoluteFill, spring, useVideoConfig } from 'remotion';
import { color, dotPaper } from '../tokens';
import { display, fontFamily } from '../font';
import { inOut, outSoft, prog, springEase, useT } from '../time';

// 「標籤：內文」拆成兩行；沒有冒號就只有內文
const split = (s: string) => {
  const i = s.indexOf('：');
  return i < 0 ? { label: '', body: s } : { label: s.slice(0, i), body: s.slice(i + 1) };
};

const LABEL = 64, BODY = 83, A_LABEL = 70, A_BODY = 93, BIG = 190;

// 「以前」卡：每個文字行量出實際寬度，各畫一條劃線（左右各 +8px），位置在字高 0.62em，避開「一」的橫畫
const BeforeText: React.FC<{ b: { label: string; body: string }; strike: number }> = ({ b, strike }) => {
  const ref = React.useRef<HTMLDivElement>(null);
  const [rows, setRows] = React.useState<{ x: number; y: number; w: number }[]>([]);
  const measure = React.useCallback(() => {
    const root = ref.current;
    if (!root || root.offsetWidth < 300) return; // 版面還沒就位（寬度異常）就不量
    const rr = root.getBoundingClientRect();
    const k = rr.width / root.offsetWidth || 1; // 卡片有縮放，換算回未縮放座標
    const out: { x: number; y: number; w: number }[] = [];
    root.querySelectorAll<HTMLElement>('[data-t]').forEach((el) => {
      const fs = parseFloat(getComputedStyle(el).fontSize);
      const tn = el.firstChild as Text;
      const lines = new Map<number, { l: number; r: number; top: number; h: number }>();
      for (let c = 0; c < tn.length; c++) { // 逐字量，依 top 分行，不依賴瀏覽器怎麼合併矩形
        const r = document.createRange();
        r.setStart(tn, c); r.setEnd(tn, c + 1);
        const b = r.getBoundingClientRect();
        if (b.width < 1) continue;
        const key = Math.round(b.top / 10);
        const o = lines.get(key);
        lines.set(key, o ? { ...o, l: Math.min(o.l, b.left), r: Math.max(o.r, b.right) } : { l: b.left, r: b.right, top: b.top, h: b.height });
      }
      lines.forEach((o) => out.push({ x: (o.l - rr.left) / k - 8, y: (o.top - rr.top) / k + (o.h / k - fs) / 2 + fs * 0.72, w: (o.r - o.l) / k + 16 })); // 斜 3° 手畫刪除線：不會跟「一」的橫筆合成一條
    });
    setRows((old) => (JSON.stringify(old) === JSON.stringify(out) ? old : out));
  }, []);
  React.useEffect(() => {
    const ro = new ResizeObserver(measure);
    if (ref.current) ro.observe(ref.current);
    document.fonts.ready.then(measure);
    return () => ro.disconnect();
  }, [measure]);
  React.useLayoutEffect(measure); // 每次繪製都重量；字型／版面晚就位也會自行修正
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      {b.label && <div data-t style={{ ...display, fontSize: LABEL, marginBottom: 14 }}>{b.label}</div>}
      <div data-t style={{ ...display, fontSize: BODY, lineHeight: 1.3, textWrap: 'balance' }}>{b.body}</div>
      {rows.map((r, i) => (
        <div key={i} style={{ position: 'absolute', left: r.x, top: r.y - 3, width: r.w * Math.min(1, Math.max(0, strike * rows.length - i)), height: 6, borderRadius: 3, background: color.fg, transform: 'rotate(-3deg)', transformOrigin: 'left center' }} />
      ))}
    </div>
  );
};

// 「現在」卡：只有關鍵詞放進深墨底＋spark 字的標籤；有 big 時從數字起整段（例如「26 秒報名」）進標籤，數字 190px 計數
const AfterText: React.FC<{ a: { label: string; body: string }; n?: { big: number; shown: number } }> = ({ a, n }) => {
  const chip: React.CSSProperties = { display: 'inline-flex', alignItems: 'baseline', gap: 12, padding: '4px 28px 10px', background: color.fg, color: color.spark, borderRadius: 24 };
  const parts = n ? a.body.split(String(n.big)) : [a.body];
  return (
    <>
      {a.label && <div style={{ ...display, fontSize: A_LABEL, marginBottom: 14 }}>{a.label}</div>}
      {n && parts.length === 2 ? (
        <>
          <div style={{ ...display, fontSize: A_BODY, lineHeight: 1.3, marginBottom: 8 }}>{parts[0]}</div>
          <div style={{ ...display, ...chip, fontSize: A_BODY }}>
            <span style={{ fontSize: BIG, lineHeight: 1.05, fontVariantNumeric: 'tabular-nums', minWidth: `${String(n.big).length}ch` }}>{n.shown}</span>
            <span>{parts[1].trim()}</span>
          </div>
        </>
      ) : (
        <div style={{ ...display, ...chip, fontSize: A_BODY, lineHeight: 1.3 }}>{a.body}</div>
      )}
    </>
  );
};

/**
 * s-compare／o-compare：「以前」先落地、停 0.8 秒再劃掉；「現在」從右側衝進來（彈簧過衝＋spark 閃光）。需 3.2 秒；at＝起點秒數。
 * big（選填）：after 內文裡的數字改成 190px 計數器（例如 26 秒）；沒給就是一般文字，行為與舊版相容。
 */
export const CompareCard: React.FC<{ before: string; after: string; at: number; big?: number }> = ({ before, after, at, big }) => {
  const t = useT() - at;
  const { fps } = useVideoConfig();
  if (t < 0) return null;
  const b = split(before), a = split(after);
  const inL = spring({ frame: t * fps, fps, config: { damping: 14, stiffness: 140 } });
  const strike = prog(t, 1.3, 1.65);
  const arrow = prog(t, 1.9, 2.15, springEase); // 箭頭跟現在卡同一拍進場，不指向空白;
  const crash = spring({ frame: (t - 1.9) * fps, fps, config: { damping: 9, stiffness: 170 } });
  const slide = prog(t, 1.6, 2.0, inOut); // 「以前」先落在中央，現在卡進場前往左讓位
  const shown = big === undefined ? 0 : Math.round(big * outSoft(prog(t - 2.1, 0, 0.9)));
  const card: React.CSSProperties = { width: 800, minHeight: 440, padding: '56px 52px', boxSizing: 'border-box', borderRadius: 32 };
  return (
    <AbsoluteFill style={{ ...dotPaper, fontFamily, justifyContent: 'center', paddingBottom: 140 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14 }}>
        <div
          style={{
            ...card, position: 'relative', background: color.surfaceSunken, border: `3px solid ${color.line}`, color: color.fgMuted,
            opacity: Math.min(1, inL * 2), transform: `translateX(${(1 - slide) * 470}px) translateY(${(1 - inL) * -160}px) scale(${0.85 + 0.15 * inL}) rotate(-1.5deg)`,
          }}
        >
          <BeforeText b={b} strike={strike} />
        </div>
        <div style={{ width: 112, textAlign: 'center', fontSize: 110, fontWeight: 700, color: color.fg, opacity: arrow, transform: `translateX(${(1 - arrow) * -30}px)` }}>→</div>
        <div
          style={{
            ...card, position: 'relative', background: color.surface, color: color.fg, border: `3px solid ${color.borderInk}`, boxShadow: `6px 6px 0 ${color.borderInk}`,
            opacity: t < 1.9 ? 0 : 1, transform: `translateX(${(1 - crash) * 1100}px) rotate(${2 + (1 - crash) * 5}deg)`,
          }}
        >
          <AfterText a={a} n={big === undefined ? undefined : { big, shown }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
