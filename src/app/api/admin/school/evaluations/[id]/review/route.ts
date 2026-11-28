import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireSchoolAdmin } from '@/lib/auth/guards';
import { handleApiError } from '@/lib/errors';
import { reviewEvaluation } from '@/lib/services/school-console';

const reviewSchema = z.object({
  action: z.enum(['approve', 'request_revision']),
  comment: z.string().trim().max(500, '留言最多 500 字').optional(),
});

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const reviewer = await requireSchoolAdmin();
    const parsed = reviewSchema.parse(await req.json());
    const submission = await reviewEvaluation({
      submissionId: z.string().uuid().parse(id),
      reviewer,
      action: parsed.action,
      comment: parsed.comment,
    });
    return NextResponse.json({ submission: { id: submission.id, status: submission.status } });
  } catch (err) {
    return handleApiError(err);
  }
}
