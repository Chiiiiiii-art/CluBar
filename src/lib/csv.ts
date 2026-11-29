type Cell = string | number | null | undefined;

function escapeCell(val: Cell): string {
  const s = val === null || val === undefined ? '' : String(val);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV with a UTF-8 BOM so Excel opens Chinese text correctly. */
export function toCsv(header: string[], rows: Cell[][]): string {
  return `﻿${[header, ...rows].map((r) => r.map(escapeCell).join(',')).join('\n')}\n`;
}
