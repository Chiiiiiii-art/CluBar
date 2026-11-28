import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { and, eq, isNotNull } from 'drizzle-orm';
import { closeDb, db, isDatabaseConfigured } from '../src/db';
import { clubs, interestDomains, jamEntries, togetherJams, users } from '../src/db/schema';
import { toCsv } from '../src/lib/csv';
import {
  buildSponsorExport,
  canSubmitToJam,
  getJamDetail,
  isSafeWorkUrl,
  joinJam,
  submitJamEntry,
} from '../src/lib/services/jams';

for (const envFile of ['.env.local', '.env']) {
  try {
    process.loadEnvFile(envFile);
  } catch {
    // ignore missing env file
  }
}

after(async () => {
  await closeDb();
});

test('toCsv escapes and adds BOM', () => {
  const out = toCsv(['社團', '備註'], [['熱舞社, NCUPD', '他說 "好"'], ['攝影社', null]]);
  assert.ok(out.startsWith('﻿社團,備註\n'));
  assert.ok(out.includes('"熱舞社, NCUPD","他說 ""好"""'));
  assert.ok(out.includes('攝影社,\n'));
});

test('isSafeWorkUrl', () => {
  assert.equal(isSafeWorkUrl('https://itch.io/jam/tugj'), true);
  assert.equal(isSafeWorkUrl('http://itch.io/jam/tugj'), false);
  assert.equal(isSafeWorkUrl('javascript:alert(1)'), false);
  assert.equal(isSafeWorkUrl('not a url'), false);
  assert.equal(isSafeWorkUrl('https://a.io/' + 'x'.repeat(500)), false);
});

test('canSubmitToJam', () => {
  const now = new Date('2026-12-01T00:00:00Z');
  assert.equal(canSubmitToJam({ status: 'open', deadlineAt: new Date('2026-12-02T00:00:00Z') }, now), true);
  assert.equal(canSubmitToJam({ status: 'open', deadlineAt: new Date('2026-11-30T00:00:00Z') }, now), false);
  assert.equal(canSubmitToJam({ status: 'closed', deadlineAt: new Date('2026-12-02T00:00:00Z') }, now), false);
});

test('Live DB: consent, submission rules and sponsor export', async (t) => {
  if (!isDatabaseConfigured()) {
    t.skip('DATABASE_URL 未設定，略過 Jam 整合測試');
    return;
  }
  const [club] = await db.select().from(clubs).where(eq(clubs.slug, 'ncu-gamedev')).limit(1);
  const [domain] = await db.select().from(interestDomains).limit(1);
  const [userA, userB] = await db
    .select()
    .from(users)
    .where(and(eq(users.universityId, club.universityId), isNotNull(users.campusVerifiedAt)))
    .limit(2);
  assert.ok(club && domain && userA && userB, 'seeded club, domain and two verified users required');

  const future = new Date(Date.now() + 7 * 86_400_000);
  const [open] = await db
    .insert(togetherJams)
    .values({
      hostClubId: club.id,
      domainId: domain.id,
      createdBy: userA.id,
      title: 'test-jam-open',
      summary: 'integration test jam',
      collabFormat: '線上',
      deadlineAt: future,
      sponsorName: '測試贊助',
    })
    .returning();
  const [past] = await db
    .insert(togetherJams)
    .values({
      hostClubId: club.id,
      domainId: domain.id,
      createdBy: userA.id,
      title: 'test-jam-past',
      summary: 'integration test jam',
      collabFormat: '線上',
      deadlineAt: new Date(Date.now() - 86_400_000),
    })
    .returning();
  const prevOptIn = userB.talentDiscoveryOptIn;
  try {
    await db.update(users).set({ talentDiscoveryOptIn: true }).where(eq(users.id, userB.id));

    await assert.rejects(
      submitJamEntry({ jamId: open.id, userId: userA.id, title: '作品', workUrl: 'https://itch.io/a' }),
      { code: 'JAM_NOT_JOINED' }
    );

    const a = await joinJam({ jamId: open.id, userId: userA.id, teamName: '松果隊', shareWithSponsor: true });
    assert.ok(a.consentAt);
    await joinJam({ jamId: open.id, userId: userB.id, shareWithSponsor: false });

    await assert.rejects(
      submitJamEntry({ jamId: open.id, userId: userA.id, title: '作品', workUrl: 'javascript:alert(1)' }),
      { code: 'JAM_BAD_URL' }
    );
    await submitJamEntry({ jamId: open.id, userId: userA.id, title: '第一版', workUrl: 'https://itch.io/a' });
    await submitJamEntry({ jamId: open.id, userId: userA.id, title: '第二版', workUrl: 'https://itch.io/b' });
    const rows = await db.select().from(jamEntries).where(eq(jamEntries.jamId, open.id));
    assert.equal(rows.length, 1);
    assert.equal(rows[0].title, '第二版');

    const csv = await buildSponsorExport(open.id);
    assert.ok(csv.includes('第二版'));
    assert.ok(csv.includes(userA.displayName));
    assert.ok(!csv.includes(userB.email) && !csv.includes(userB.campusEmail ?? '\u0000'));

    const withdrawn = await joinJam({ jamId: open.id, userId: userA.id, shareWithSponsor: false });
    assert.equal(withdrawn.consentAt, null);
    assert.ok(!(await buildSponsorExport(open.id)).includes('第二版'));

    const detail = await getJamDetail(open.id, userA.id);
    assert.equal(detail.viewer.joined, true);
    assert.equal(detail.entries.length, 1);
    assert.equal(detail.sponsor?.name, '測試贊助');

    await joinJam({ jamId: past.id, userId: userA.id, shareWithSponsor: false });
    await assert.rejects(
      submitJamEntry({ jamId: past.id, userId: userA.id, title: '遲交', workUrl: 'https://itch.io/c' }),
      { code: 'JAM_CLOSED' }
    );
  } finally {
    await db.update(users).set({ talentDiscoveryOptIn: prevOptIn }).where(eq(users.id, userB.id));
    await db.delete(togetherJams).where(eq(togetherJams.id, open.id));
    await db.delete(togetherJams).where(eq(togetherJams.id, past.id));
  }
});
