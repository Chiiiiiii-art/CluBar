import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireClubOfficer } from '@/lib/auth/guards';
import { handleApiError } from '@/lib/errors';
import { COLLAB_LIMITS } from '@/lib/collab';
import { submitReview } from '@/lib/services/collab';

const schema = z.object({
  link_id: z.string().uuid(),
  club_id: z.string().uuid(),
  body: z.string().trim().min(5, '回顧至少 5 字').max(COLLAB_LIMITS.reviewBody, '回顧最多 200 字'),
});

export async function POST(req: Request) {
  try {
    const parsed = schema.parse(await req.json());
    const { user } = await requireClubOfficer(parsed.club_id);
    await submitReview({
      linkId: parsed.link_id,
      clubId: parsed.club_id,
      userId: user.id,
      body: parsed.body,
    });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
