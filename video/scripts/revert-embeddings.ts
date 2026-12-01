// 還原 backfill-embeddings.ts：把 embedding-backfill-ids.json 裡的貼文 embedding 設回 NULL。只動這一欄。
// 用法（主專案根目錄）：npx tsx video/scripts/revert-embeddings.ts
import { readFileSync } from 'node:fs';
import postgres from 'postgres';

process.loadEnvFile('.env.local');
const { ids } = JSON.parse(readFileSync('video/plan/scout/embedding-backfill-ids.json', 'utf8')) as { ids: string[] };
const sql = postgres(process.env.DATABASE_URL!.trim(), { max: 1, prepare: false });
const res = await sql`update posts set embedding = null where id = any(${ids}::uuid[])`;
console.log(`已設回 NULL：${res.count} / ${ids.length}`);
await sql.end();
