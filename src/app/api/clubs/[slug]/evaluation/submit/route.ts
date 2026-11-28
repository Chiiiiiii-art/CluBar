import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { clubs } from '@/db/schema';
import { requireClubOfficer } from '@/lib/auth/guards';
import { AppError, handleApiError } from '@/lib/errors';
import { getCurrentSubmission, submitEvaluation } from '@/lib/services/school-console';

async function clubIdForSlug(slug: string): Promise<string> {
  const [club] = await db.select({ id: clubs.id }).from(clubs).where(eq(clubs.slug, slug)).limit(1);
  if (!club) throw new AppError(404, 'CLUB_NOT_FOUND', '找不到指定社團。');
  return club.id;
}

export async function GET(_req: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    const clubId = await clubIdForSlug(slug);
    await requireClubOfficer(clubId);
    const sub = await getCurrentSubmission(clubId);
    return NextResponse.json({
      submission: sub ? { status: sub.status, review_comment: sub.reviewComment, updated_at: sub.updatedAt.toISOString() } : null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(_req: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    const clubId = await clubIdForSlug(slug);
    const { user } = await requireClubOfficer(clubId);
    const submission = await submitEvaluation({ clubId, userId: user.id });
    return NextResponse.json({ submission: { id: submission.id, status: submission.status } });
  } catch (err) {
    return handleApiError(err);
  }
}
