// 唯讀：對幾句白話查詢跑向量相似度，列出前 6 名社團與分數（與 dbVectorSearch 同門檻 0.32）
import postgres from 'postgres';
process.loadEnvFile('.env.local');
const { generateEmbedding } = await import('../../../src/lib/ai/client');
const sql = postgres(process.env.DATABASE_URL!.trim(), { max: 1, prepare: false });
const qs = process.argv.slice(2);
for (const q of qs) {
  const v = await generateEmbedding(q);
  if (!v) { console.log(q, 'EMBED FAIL'); continue; }
  const lit = `[${v.join(',')}]`;
  const rows = await sql`select c.slug, left(p.headline,24) h, round((1-(p.embedding <=> ${lit}::vector))::numeric,3) s
    from posts p join clubs c on c.id=p.club_id where p.status='published' and p.embedding is not null
    order by p.embedding <=> ${lit}::vector limit 6`;
  console.log('\n# ' + q); for (const r of rows) console.log(r.s, r.slug, r.h);
}
await sql.end();
