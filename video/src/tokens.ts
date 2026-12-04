// 色彩 token 對照。來源：src/app/globals.css 的 @theme（主專案），2026-12-01 抄錄。
// 只收影片會用到的「語意 token」；值直接取 @theme 的 OKLCH（語意 token 指向原始色階時，抄其解析後的值並註明）。
// 不得在影片程式裡另寫 hex 或原始色階名稱；要新顏色先回 globals.css 找語意 token 再補進來。
export const color = {
  canvas: 'oklch(97.4% 0.008 85)', // --color-canvas
  surface: 'oklch(99.6% 0.002 85)', // --color-surface
  surfaceSunken: 'oklch(91.5% 0.014 82)', // --color-surface-sunken
  line: 'oklch(86% 0.012 82)', // --color-line → var(--color-ink-200)
  borderInk: 'oklch(19% 0.022 260)', // --color-border-ink → var(--color-ink-900)
  fg: 'oklch(19% 0.022 260)', // --color-fg → var(--color-ink-900)
  fgMuted: 'oklch(41.5% 0.02 260)', // --color-fg-muted → var(--color-ink-600)
  fgFaint: 'oklch(62% 0.018 260)', // --color-fg-faint → var(--color-ink-400)（純裝飾，不可用於文字）
  spark: 'oklch(92% 0.135 98)', // --color-spark
  cobalt: 'oklch(49% 0.165 258)', // --color-cobalt
  brand: 'oklch(54.5% 0.21 27)', // --color-brand → var(--color-accent-600)
  onBrand: 'oklch(99.6% 0.002 85)', // --color-on-brand
  brandSoft: 'oklch(94.5% 0.024 32)', // --color-brand-soft → var(--color-accent-100)
  brandSoftFg: 'oklch(42% 0.155 27)', // --color-brand-soft-fg → var(--color-accent-800)
  successSoft: 'oklch(91% 0.082 152)', // --color-success-soft → var(--color-success-50)
  successFg: 'oklch(28% 0.069 155)', // --color-success-fg → var(--color-success-800)
  domainSoft: {
    academic: 'oklch(91.5% 0.042 250)', // --color-domain-academic-soft
    arts: 'oklch(90.5% 0.068 335)', // --color-domain-arts-soft
    recreation: 'oklch(92% 0.124 95)', // --color-domain-recreation-soft
    sports: 'oklch(91% 0.043 28)', // --color-domain-sports-soft
    service: 'oklch(91% 0.082 152)', // --color-domain-service-soft
    social: 'oklch(91% 0.062 198)', // --color-domain-social-soft
  },
} as const;

// --ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1)（globals.css）
export const SPRING = [0.34, 1.56, 0.64, 1] as const;

// 點陣紙底（globals.css 沒有 .bg-dot-paper 類別；用 line token 畫點，間距 24px）
export const dotPaper = {
  backgroundColor: color.canvas,
  backgroundImage: `radial-gradient(circle, ${color.line} 1.4px, transparent 1.8px)`,
  backgroundSize: '24px 24px',
  backgroundPosition: 'var(--dx, 0px) var(--dy, 0px)', // V6 根節點以 CSS 變數漂移（Texture.useDrift）；未設定＝靜止
} as const;
