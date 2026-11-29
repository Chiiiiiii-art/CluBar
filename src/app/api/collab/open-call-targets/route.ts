import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireClubOfficer } from '@/lib/auth/guards';
import { handleApiError } from '@/lib/errors';
import { collabTargetTypeSchema } from '@/lib/collab-schemas';
import { openCallTargets } from '@/lib/services/collab';

const querySchema = z.object({
  club_id: z.string().uuid(),
  target_type: collabTargetTypeSchema,
  target_id: z.string().uuid(),
});

export async function GET(req: Request) {
  try {
    const q = querySchema.parse(Object.fromEntries(new URL(req.url).searchParams));
    await requireClubOfficer(q.club_id);
    const { clubs } = await openCallTargets({
      clubId: q.club_id,
      targetType: q.target_type,
      targetId: q.target_id,
    });
    return NextResponse.json({ clubs });
  } catch (err) {
    return handleApiError(err);
  }
}
