import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { and, eq } from 'drizzle-orm';
import { closeDb, db, isDatabaseConfigured } from '../src/db';
import { clubs, evaluationSubmissions, notifications, universities, users } from '../src/db/schema';
import {
  academicYearStart,
  classifyClubHealth,
  getCurrentSubmission,
  listUniversityClubHealth,
  nextEvaluationStatus,
  reviewEvaluation,
  submitEvaluation,
} from '../src/lib/services/school-console';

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

const now = new Date('2026-11-29T04:00:00Z');
const day = 86_400_000;

test('academicYearStart', () => {
  assert.equal(academicYearStart(now).toISOString(), '2026-07-31T16:00:00.000Z');
  assert.equal(academicYearStart(new Date('2026-03-01T00:00:00Z')).toISOString(), '2025-07-31T16:00:00.000Z');
});

test('classifyClubHealth with null dates', () => {
  assert.deepEqual(
    classifyClubHealth({ lastActivityAt: null, lastHandoverAt: null, verificationStatus: 'verified' }, now),
    ['inactive_60d', 'no_handover_this_year']
  );
});

test('classifyClubHealth boundaries', () => {
  const base = { lastHandoverAt: new Date('2026-09-01T00:00:00Z'), verificationStatus: 'verified' };
  assert.deepEqual(classifyClubHealth({ ...base, lastActivityAt: new Date(now.getTime() - 59 * day) }, now), []);
  assert.deepEqual(classifyClubHealth({ ...base, lastActivityAt: new Date(now.getTime() - 60 * day) }, now), [
    'inactive_60d',
  ]);
  assert.deepEqual(
    classifyClubHealth({ lastActivityAt: now, lastHandoverAt: null, verificationStatus: 'unclaimed_directory' }, now),
    ['no_handover_this_year', 'unclaimed']
  );
});

test('nextEvaluationStatus legal and illegal transitions', () => {
  assert.equal(nextEvaluationStatus(null, 'submit'), 'submitted');
  assert.equal(nextEvaluationStatus('revision_requested', 'submit'), 'submitted');
  assert.equal(nextEvaluationStatus('submitted', 'approve'), 'approved');
  assert.equal(nextEvaluationStatus('submitted', 'request_revision'), 'revision_requested');
  assert.throws(() => nextEvaluationStatus('approved', 'submit'), { code: 'EVAL_BAD_TRANSITION' });
  assert.throws(() => nextEvaluationStatus(null, 'approve'), { code: 'EVAL_BAD_TRANSITION' });
});

test('Live DB: submit, cross-school guard, revision and resubmit', async (t) => {
  if (!isDatabaseConfigured()) {
    t.skip('DATABASE_URL 未設定，略過校方後台整合測試');
    return;
  }
  const [club] = await db.select().from(clubs).where(eq(clubs.slug, 'ncu-photo')).limit(1);
  const [admin] = await db.select().from(users).where(eq(users.email, 'ncu-osa@ncu.edu.tw')).limit(1);
  const [other] = await db.select().from(universities).where(eq(universities.code, 'NTU')).limit(1);
  assert.ok(club && admin && other, 'seeded ncu-photo, NCU school admin and NTU required');

  const health = await listUniversityClubHealth(club.universityId);
  assert.ok(health.length > 0 && health.every((r) => r.slug && Array.isArray(r.flags)));

  const before = await getCurrentSubmission(club.id);
  if (before) await db.delete(evaluationSubmissions).where(eq(evaluationSubmissions.id, before.id));
  try {
    const sub = await submitEvaluation({ clubId: club.id, userId: admin.id });
    assert.equal(sub.status, 'submitted');

    const outsider = { ...admin, managedUniversityId: other.id };
    await assert.rejects(reviewEvaluation({ submissionId: sub.id, reviewer: outsider, action: 'approve' }), {
      code: 'SCHOOL_ADMIN_REQUIRED',
    });
    await assert.rejects(
      reviewEvaluation({ submissionId: sub.id, reviewer: admin, action: 'request_revision', comment: '短' }),
      { code: 'EVAL_COMMENT_REQUIRED' }
    );
    const revised = await reviewEvaluation({
      submissionId: sub.id,
      reviewer: admin,
      action: 'request_revision',
      comment: '請補上會議紀錄',
    });
    assert.equal(revised.status, 'revision_requested');
    const notes = await db
      .select()
      .from(notifications)
      .where(and(eq(notifications.type, 'evaluation_review'), eq(notifications.body, '請補上會議紀錄')));
    assert.ok(notes.length >= 1, 'owner should be notified');
    await db.delete(notifications).where(eq(notifications.body, '請補上會議紀錄'));

    await submitEvaluation({ clubId: club.id, userId: admin.id });
    const rows = await db.select().from(evaluationSubmissions).where(eq(evaluationSubmissions.clubId, club.id));
    assert.equal(rows.length, 1);
    assert.equal(rows[0].status, 'submitted');
  } finally {
    const cur = await getCurrentSubmission(club.id);
    if (cur) await db.delete(evaluationSubmissions).where(eq(evaluationSubmissions.id, cur.id));
    if (before) await db.insert(evaluationSubmissions).values(before);
  }
});
