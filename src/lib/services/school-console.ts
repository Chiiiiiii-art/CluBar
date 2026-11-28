import { and, asc, desc, eq, isNull } from 'drizzle-orm';
import { db } from '@/db';
import {
  auditLogs,
  clubMemberships,
  clubs,
  evaluationSubmissions,
  notifications,
  type EvaluationSubmission,
} from '@/db/schema';
import type { AuthenticatedUser } from '@/lib/auth/guards';
import { CLUB_CATEGORIES, EVALUATION_STATUS_LABELS } from '@/lib/constants';
import { AppError } from '@/lib/errors';
import { getDefaultEvaluationWindow } from '@/lib/services/evaluation';

// School admin console (docs/superpowers/plans/2026-11-29-sponsored-jam-and-school-console.md, Part B).

export type ClubHealthFlag = 'inactive_60d' | 'no_handover_this_year' | 'unclaimed';

const DAY_MS = 86_400_000;

/** Aug 1 00:00 Asia/Taipei of the academic year that contains `now`. */
export function academicYearStart(now: Date): Date {
  const taipei = new Date(now.getTime() + 8 * 3_600_000);
  const year = taipei.getUTCMonth() >= 7 ? taipei.getUTCFullYear() : taipei.getUTCFullYear() - 1;
  return new Date(Date.UTC(year, 7, 1) - 8 * 3_600_000);
}

export function classifyClubHealth(
  c: { lastActivityAt: Date | null; lastHandoverAt: Date | null; verificationStatus: string },
  now: Date
): ClubHealthFlag[] {
  const flags: ClubHealthFlag[] = [];
  if (!c.lastActivityAt || now.getTime() - c.lastActivityAt.getTime() >= 60 * DAY_MS) flags.push('inactive_60d');
  if (!c.lastHandoverAt || c.lastHandoverAt < academicYearStart(now)) flags.push('no_handover_this_year');
  if (c.verificationStatus === 'unclaimed_directory') flags.push('unclaimed');
  return flags;
}

export interface ClubHealthRow {
  clubId: string;
  slug: string;
  name: string;
  categoryLabel: string;
  lastActivityAt: string | null;
  lastHandoverAt: string | null;
  flags: ClubHealthFlag[];
}

export async function listUniversityClubHealth(universityId: string, now = new Date()): Promise<ClubHealthRow[]> {
  const rows = await db
    .select()
    .from(clubs)
    .where(eq(clubs.universityId, universityId))
    .orderBy(asc(clubs.name));
  const mapped = rows
    .filter((c) => c.verificationStatus !== 'suspended')
    .map((c) => ({
      clubId: c.id,
      slug: c.slug,
      name: c.name,
      categoryLabel: CLUB_CATEGORIES[c.category]?.label ?? c.category,
      lastActivityAt: c.lastActivityAt?.toISOString() ?? null,
      lastHandoverAt: c.lastHandoverAt?.toISOString() ?? null,
      flags: classifyClubHealth(c, now),
    }));
  // Clubs that need a phone call first.
  return [...mapped.filter((r) => r.flags.length > 0), ...mapped.filter((r) => r.flags.length === 0)];
}

export type EvaluationAction = 'submit' | 'approve' | 'request_revision';

export function nextEvaluationStatus(current: string | null, action: EvaluationAction): string {
  const from = current ?? 'draft';
  if (action === 'submit' && ['draft', 'revision_requested'].includes(from)) return 'submitted';
  if (action === 'approve' && ['submitted', 'under_review'].includes(from)) return 'approved';
  if (action === 'request_revision' && ['submitted', 'under_review'].includes(from)) return 'revision_requested';
  throw new AppError(409, 'EVAL_BAD_TRANSITION', '目前的狀態不能做這個動作。');
}

export async function getCurrentSubmission(clubId: string): Promise<EvaluationSubmission | null> {
  const { fromDate, toDate } = getDefaultEvaluationWindow();
  const [row] = await db
    .select()
    .from(evaluationSubmissions)
    .where(
      and(
        eq(evaluationSubmissions.clubId, clubId),
        eq(evaluationSubmissions.periodStart, fromDate),
        eq(evaluationSubmissions.periodEnd, toDate)
      )
    )
    .limit(1);
  return row ?? null;
}

export async function submitEvaluation(p: { clubId: string; userId: string }): Promise<EvaluationSubmission> {
  const { fromDate, toDate } = getDefaultEvaluationWindow();
  const existing = await getCurrentSubmission(p.clubId);
  const status = nextEvaluationStatus(existing?.status ?? null, 'submit');
  const now = new Date();
  const [row] = existing
    ? await db
        .update(evaluationSubmissions)
        .set({ status, submittedBy: p.userId, updatedAt: now })
        .where(eq(evaluationSubmissions.id, existing.id))
        .returning()
    : await db
        .insert(evaluationSubmissions)
        .values({ clubId: p.clubId, periodStart: fromDate, periodEnd: toDate, status, submittedBy: p.userId })
        .returning();
  await db.insert(auditLogs).values({
    actorUserId: p.userId,
    action: 'evaluation_submit',
    targetType: 'evaluation_submission',
    targetId: row.id,
  });
  return row;
}

export async function reviewEvaluation(p: {
  submissionId: string;
  reviewer: AuthenticatedUser;
  action: 'approve' | 'request_revision';
  comment?: string;
}): Promise<EvaluationSubmission> {
  const [found] = await db
    .select({ sub: evaluationSubmissions, club: clubs })
    .from(evaluationSubmissions)
    .innerJoin(clubs, eq(evaluationSubmissions.clubId, clubs.id))
    .where(eq(evaluationSubmissions.id, p.submissionId))
    .limit(1);
  if (!found) throw new AppError(404, 'EVAL_NOT_FOUND', '找不到這筆評鑑送件。');
  const r = p.reviewer;
  const allowed =
    r.platformRole === 'platform_admin' ||
    (r.platformRole === 'school_admin' && r.managedUniversityId === found.club.universityId);
  if (!allowed) {
    throw new AppError(403, 'SCHOOL_ADMIN_REQUIRED', '此介面僅限對應校方授權管理人員存取。');
  }
  const comment = p.comment?.trim() ?? '';
  if (p.action === 'request_revision' && comment.length < 5) {
    throw new AppError(400, 'EVAL_COMMENT_REQUIRED', '請補件時，請至少寫 5 個字說明要補什麼。');
  }
  const status = nextEvaluationStatus(found.sub.status, p.action);
  const [row] = await db
    .update(evaluationSubmissions)
    .set({ status, reviewerUserId: r.id, reviewComment: comment || null, updatedAt: new Date() })
    .where(eq(evaluationSubmissions.id, found.sub.id))
    .returning();

  const [owner] = await db
    .select({ userId: clubMemberships.userId })
    .from(clubMemberships)
    .where(
      and(
        eq(clubMemberships.clubId, found.club.id),
        eq(clubMemberships.role, 'owner'),
        isNull(clubMemberships.endedAt)
      )
    )
    .limit(1);
  if (owner) {
    await db.insert(notifications).values({
      userId: owner.userId,
      type: 'evaluation_review',
      title: p.action === 'approve' ? '課外組已通過你們的評鑑送件' : '課外組請你們補件',
      body: comment || `${found.club.name}的評鑑送件狀態：${EVALUATION_STATUS_LABELS[status] ?? status}`,
      linkUrl: `/clubs/${found.club.slug}/manage?tab=evaluation`,
    });
  }
  await db.insert(auditLogs).values({
    actorUserId: r.id,
    action: `evaluation_${p.action}`,
    targetType: 'evaluation_submission',
    targetId: row.id,
    metadata: comment ? { comment } : {},
  });
  return row;
}

export interface EvaluationRow {
  id: string;
  clubName: string;
  clubSlug: string;
  status: string;
  periodStart: string;
  periodEnd: string;
  updatedAt: string;
  reviewComment: string | null;
}

export async function listUniversityEvaluations(universityId: string): Promise<EvaluationRow[]> {
  const rows = await db
    .select({ sub: evaluationSubmissions, club: clubs })
    .from(evaluationSubmissions)
    .innerJoin(clubs, eq(evaluationSubmissions.clubId, clubs.id))
    .where(eq(clubs.universityId, universityId))
    .orderBy(desc(evaluationSubmissions.updatedAt));
  return rows.map(({ sub, club }) => ({
    id: sub.id,
    clubName: club.name,
    clubSlug: club.slug,
    status: sub.status,
    periodStart: sub.periodStart,
    periodEnd: sub.periodEnd,
    updatedAt: sub.updatedAt.toISOString(),
    reviewComment: sub.reviewComment,
  }));
}
