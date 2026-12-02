import { eq } from 'drizzle-orm';
import postgres from 'postgres';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import * as schema from '../src/db/schema';
import { NCU_PROCEDURES } from '../src/lib/campus-procedures-seed';

/** 冪等：同校同名的流程已存在就跳過，不覆蓋幹部後來補的內容。 */
export async function seedCampusProcedures(db: PostgresJsDatabase<typeof schema>): Promise<number> {
  const [ncu] = await db
    .select({ id: schema.universities.id })
    .from(schema.universities)
    .where(eq(schema.universities.code, 'NCU'))
    .limit(1);
  if (!ncu) return 0;
  const inserted = await db
    .insert(schema.campusProcedures)
    .values(NCU_PROCEDURES.map((p) => ({ ...p, universityId: ncu.id })))
    .onConflictDoNothing()
    .returning({ id: schema.campusProcedures.id });
  return inserted.length;
}

async function main() {
  for (const envFile of ['.env.local', '.env']) {
    try {
      process.loadEnvFile(envFile);
    } catch {
      // ignore missing env file
    }
  }
  const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!url) throw new Error('DIRECT_URL or DATABASE_URL must be set.');
  const sql = postgres(url, { max: 1 });
  try {
    const n = await seedCampusProcedures(drizzle(sql, { schema }));
    console.log(`Campus procedures seeded: ${n} new.`);
  } finally {
    await sql.end();
  }
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/seed-campus-procedures.ts')) {
  main().catch((err) => {
    console.error('Seed campus procedures failed:', err);
    process.exit(1);
  });
}
