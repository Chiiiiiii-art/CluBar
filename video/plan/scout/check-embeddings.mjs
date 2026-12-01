import { readFileSync } from 'node:fs';
import postgres from 'postgres';
const url = readFileSync('.env.local','utf8').match(/^DATABASE_URL="?([^"\n]+)"?/m)[1];
const sql = postgres(url, { max: 1 });
const r = await sql`select count(*)::int total, count(embedding)::int with_emb from posts where status='published'`;
const e = await sql`select count(*)::int total from club_events`.catch(()=>[{total:'n/a'}]);
console.log(r[0], e[0]);
await sql.end();
