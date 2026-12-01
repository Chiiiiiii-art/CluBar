// 補建已發布貼文的語意向量（posts.embedding）。使用者已核可，只寫這一欄。
// 用法（主專案根目錄）：npx tsx video/scripts/backfill-embeddings.ts
// 文字格式與發布流程完全相同：src/app/api/clubs/[slug]/posts/route.ts（約 38 行）與 [postId]/route.ts（約 96 行）
// 用的是 `[${學校簡稱} ${社團名}] ${標題}\n${內文前 1000 字}`，不是 buildPostEmbeddingText（產品發布時沒用它）。
// 執行前先把 id 清單寫到 video/plan/scout/embedding-backfill-ids.json；還原用 revert-embeddings.ts。
import { writeFileSync } from 'node:fs';
import postgres from 'postgres';

process.loadEnvFile('.env.local');
const { generateEmbedding } = await import('../../src/lib/ai/client');

const sql = postgres(process.env.DATABASE_URL!.trim(), { max: 1, prepare: false });
const rows = await sql<{ id: string; headline: string; content_md: string; club_name: string; uni: string }[]>`
  select p.id, p.headline, p.content_md, c.name as club_name, u.short_name as uni
  from posts p join clubs c on c.id = p.club_id join universities u on u.id = c.university_id
  where p.status = 'published' and p.embedding is null
  order by p.published_at`;

const idsFile = 'video/plan/scout/embedding-backfill-ids.json';
writeFileSync(idsFile, JSON.stringify({ note: '補建前 embedding 皆為 NULL；revert-embeddings.ts 會把這些 id 設回 NULL', at: new Date().toISOString(), ids: rows.map((r) => r.id) }, null, 1));
console.log(`待補 ${rows.length} 筆，id 清單已存 ${idsFile}`);

let ok = 0;
const failed: { id: string; reason: string }[] = [];
for (const r of rows) {
  // 嚴格逐筆、不重試
  try {
    const vec = await generateEmbedding(`[${r.uni} ${r.club_name}] ${r.headline}\n${r.content_md.slice(0, 1000)}`);
    if (!vec) { failed.push({ id: r.id, reason: 'generateEmbedding 回傳 null' }); continue; }
    // 只寫 embedding；條件再確認一次仍為 NULL，避免覆蓋別處剛寫入的值
    const res = await sql`update posts set embedding = ${`[${vec.join(',')}]`}::vector where id = ${r.id} and embedding is null`;
    if (res.count === 1) ok++; else failed.push({ id: r.id, reason: `update 影響 ${res.count} 列` });
  } catch (e) {
    failed.push({ id: r.id, reason: (e as Error).message.slice(0, 120) });
  }
}
console.log(JSON.stringify({ total: rows.length, ok, failed: failed.length, failures: failed }, null, 1));
await sql.end();
