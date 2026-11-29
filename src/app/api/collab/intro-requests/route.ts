import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireClubOfficer } from '@/lib/auth/guards';
import { handleApiError } from '@/lib/errors';
import { COLLAB_LIMITS } from '@/lib/collab';
import { createIntroRequest } from '@/lib/services/collab';

const schema = z.object({
  from_club_id: z.string().uuid(),
  to_club_id: z.string().uuid(),
  member_user_id: z.string().uuid(),
  note: z.string().trim().min(2, '請寫一句來意').max(COLLAB_LIMITS.introNote, '來意最多 100 字'),
});

export async function POST(req: Request) {
  try {
    const parsed = schema.parse(await req.json());
    const { user } = await requireClubOfficer(parsed.from_club_id);
    await createIntroRequest({
      user,
      fromClubId: parsed.from_club_id,
      toClubId: parsed.to_club_id,
      memberUserId: parsed.member_user_id,
      note: parsed.note,
    });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
