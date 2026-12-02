import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { and, eq, ne } from 'drizzle-orm';
import { closeDb, db, isDatabaseConfigured } from '../src/db';
import {
  campusProcedureTips,
  campusProcedures,
  clubMemberships,
  clubProcedureProgress,
  clubs,
  universities,
} from '../src/db/schema';
import {
  addCampusProcedure,
  addProcedureTip,
  currentTermPhase,
  deleteProcedureTip,
  listClubProcedures,
  nextOpenProcedureByClub,
  normalizeProcedureUrl,
  setProcedureDone,
  validateTipBody,
} from '../src/lib/services/campus-procedures';
import { pickRoleStrip } from '../src/lib/services/home-context';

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

// 台北時間中午，避免跨日誤差。
const at = (iso: string) => new Date(`${iso}T12:00:00+08:00`);

test('term and phase follow the Taiwan academic calendar', () => {
  assert.deepEqual(currentTermPhase(at('2026-09-10')), { academicYear: 115, term: 1, phase: 'start' });
  assert.deepEqual(currentTermPhase(at('2026-11-02')), { academicYear: 115, term: 1, phase: 'mid' });
  assert.deepEqual(currentTermPhase(at('2026-12-02')), { academicYear: 115, term: 1, phase: 'end' });
  assert.deepEqual(currentTermPhase(at('2027-01-15')), { academicYear: 115, term: 1, phase: 'end' });
  assert.deepEqual(currentTermPhase(at('2027-02-20')), { academicYear: 115, term: 2, phase: 'start' });
  assert.deepEqual(currentTermPhase(at('2027-04-20')), { academicYear: 115, term: 2, phase: 'mid' });
  assert.deepEqual(currentTermPhase(at('2027-06-20')), { academicYear: 115, term: 2, phase: 'end' });
  assert.deepEqual(currentTermPhase(at('2027-08-01')), { academicYear: 116, term: 1, phase: 'start' });
});

test('procedure urls must be http(s); tips must be 2–300 chars', () => {
  assert.equal(normalizeProcedureUrl('javascript:alert(1)'), null);
  assert.equal(normalizeProcedureUrl('  '), null);
  assert.equal(normalizeProcedureUrl('https://club.adm.ncu.edu.tw'), 'https://club.adm.ncu.edu.tw/');
  assert.throws(() => validateTipBody(' a '));
  assert.throws(() => validateTipBody('x'.repeat(301)));
  assert.equal(validateTipBody('  要附活動照片  '), '要附活動照片');
});

test('home strip points officers to the next open procedure, without digits', () => {
  const strip = pickRoleStrip(
    [
      {
        slug: 'game',
        name: '創遊社',
        hasPendingQuestion: false,
        hasPendingPhoto: false,
        hasUpcomingEvent: false,
        nextProcedure: '組織延續申請',
      },
    ],
    null,
    null,
    '學期末'
  );
  assert.deepEqual(strip, {
    text: '學期末到了，創遊社還沒辦組織延續申請 · 看怎麼辦',
    href: '/clubs/game/manage?tab=procedures',
  });
  // 待回覆提問仍然優先。
  const asked = pickRoleStrip(
    [
      {
        slug: 'game',
        name: '創遊社',
        hasPendingQuestion: true,
        hasPendingPhoto: false,
        hasUpcomingEvent: true,
        nextProcedure: '組織延續申請',
      },
    ],
    null
  );
  assert.equal(asked?.href, '/clubs/game/manage?tab=questions');
});

test('Live DB: mark done, skip, tips stay de-identified across clubs, other schools cannot touch', async (t) => {
  if (!isDatabaseConfigured()) {
    t.skip('DATABASE_URL 未設定，略過行政流程測試');
    return;
  }

  const [ncu] = await db.select().from(universities).where(eq(universities.code, 'NCU')).limit(1);
  assert.ok(ncu, 'Seeded NCU required');
  const [photo] = await db.select().from(clubs).where(eq(clubs.slug, 'ncu-photo')).limit(1);
  assert.ok(photo, 'Seeded ncu-photo required');
  const [owner] = await db
    .select()
    .from(clubMemberships)
    .where(and(eq(clubMemberships.clubId, photo.id), eq(clubMemberships.role, 'owner')))
    .limit(1);
  assert.ok(owner, 'ncu-photo owner required');
  const [otherClub] = await db
    .select()
    .from(clubs)
    .where(and(eq(clubs.universityId, ncu.id), ne(clubs.id, photo.id)))
    .limit(1);
  assert.ok(otherClub, 'Another NCU club required');
  const [otherSchoolClub] = await db.select().from(clubs).where(ne(clubs.universityId, ncu.id)).limit(1);

  const title = `測試流程-${Date.now()}`;
  const { id: procId } = await addCampusProcedure({
    universityId: ncu.id,
    userId: owner.userId,
    phase: currentTermPhase().phase,
    title,
    url: 'https://example.edu.tw/x',
  });

  try {
    await assert.rejects(
      addCampusProcedure({ universityId: ncu.id, userId: owner.userId, phase: 'start', title }),
      /同名/
    );
    await assert.rejects(
      addCampusProcedure({ universityId: ncu.id, userId: owner.userId, phase: 'start', title: `${title}b`, url: 'ftp://x' }),
      /https/
    );

    // 本學期完成 → 檢視顯示完成者；改成不用跑 → skipped；取消 → 回到未處理
    await setProcedureDone({ clubId: photo.id, universityId: ncu.id, procedureId: procId, userId: owner.userId, status: 'done' });
    let view = await listClubProcedures({ clubId: photo.id, universityId: ncu.id, viewerUserId: owner.userId });
    let mine = view.procedures.find((p) => p.id === procId)!;
    assert.ok(mine.done_this_term && !mine.done_this_term.skipped);
    let next = await nextOpenProcedureByClub([{ clubId: photo.id, universityId: ncu.id }]);
    assert.notEqual(next.get(photo.id), title, 'handled procedure must not be suggested');

    await setProcedureDone({ clubId: photo.id, universityId: ncu.id, procedureId: procId, userId: owner.userId, status: 'skipped' });
    view = await listClubProcedures({ clubId: photo.id, universityId: ncu.id, viewerUserId: owner.userId });
    mine = view.procedures.find((p) => p.id === procId)!;
    assert.equal(mine.done_this_term?.skipped, true);

    await setProcedureDone({ clubId: photo.id, universityId: ncu.id, procedureId: procId, userId: owner.userId, status: 'open' });
    view = await listClubProcedures({ clubId: photo.id, universityId: ncu.id, viewerUserId: owner.userId });
    assert.equal(view.procedures.find((p) => p.id === procId)!.done_this_term, null);

    // 卡點：本社看得到「本社」，他社看到的是同校幹部，看不到作者
    const tip = await addProcedureTip({
      clubId: photo.id,
      universityId: ncu.id,
      procedureId: procId,
      userId: owner.userId,
      body: '要附活動照片',
    });
    const otherView = await listClubProcedures({ clubId: otherClub.id, universityId: ncu.id, viewerUserId: 'x' });
    const seen = otherView.procedures.find((p) => p.id === procId)!.tips.find((x) => x.id === tip.id)!;
    assert.equal(seen.from_my_club, false);
    assert.equal(seen.mine, false);
    assert.equal(JSON.stringify(seen).includes(owner.userId), false);

    // 他校社團不能對這個流程做任何事
    if (otherSchoolClub) {
      await assert.rejects(
        setProcedureDone({
          clubId: otherSchoolClub.id,
          universityId: otherSchoolClub.universityId,
          procedureId: procId,
          userId: owner.userId,
          status: 'done',
        }),
        /找不到/
      );
      const theirs = await listClubProcedures({
        clubId: otherSchoolClub.id,
        universityId: otherSchoolClub.universityId,
        viewerUserId: owner.userId,
      });
      assert.equal(theirs.procedures.some((p) => p.id === procId), false);
    }

    // 只有作者能刪
    await assert.rejects(
      deleteProcedureTip({ tipId: tip.id, userId: otherClub.id, isPlatformAdmin: false }),
      /自己/
    );
    await deleteProcedureTip({ tipId: tip.id, userId: owner.userId, isPlatformAdmin: false });
    const left = await db.select().from(campusProcedureTips).where(eq(campusProcedureTips.id, tip.id));
    assert.equal(left.length, 0);
  } finally {
    await db.delete(clubProcedureProgress).where(eq(clubProcedureProgress.procedureId, procId));
    await db.delete(campusProcedures).where(eq(campusProcedures.id, procId));
  }
});
