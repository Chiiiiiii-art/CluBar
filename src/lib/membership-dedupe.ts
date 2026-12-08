/**
 * 換屆過的人在同一社團會有多筆校友舊紀錄加一筆現任紀錄。
 * 查詢先以 `endedAt IS NOT NULL` 排序（現任在前），再用這個函式每個社團只留第一筆。
 */
export function firstPerClub<T extends { clubId: string }>(rows: T[]): T[] {
  const seen = new Set<string>();
  return rows.filter((r) => !seen.has(r.clubId) && Boolean(seen.add(r.clubId)));
}
