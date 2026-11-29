import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireClubOfficer } from '@/lib/auth/guards';
import { handleApiError } from '@/lib/errors';
import { COLLAB_LIMITS } from '@/lib/collab';
import { collabTargetTypeSchema } from '@/lib/collab-schemas';
import { sendOpenCalls } from '@/lib/services/collab';

const schema = z.object({
  club_id: z.string().uuid(),
  target_type: collabTargetTypeSchema,
  target_id: z.string().uuid(),
  to_club_ids: z
    .array(z.string().uuid())
    .min(1, '至少選 1 個社團')
    .max(COLLAB_LIMITS.openCallBatchSize, '一次最多邀請 40 個社團'),
});

export async function POST(req: Request) {
  try {
    const parsed = schema.parse(await req.json());
    const { user } = await requireClubOfficer(parsed.club_id);
    const result = await sendOpenCalls({
      clubId: parsed.club_id,
      userId: user.id,
      targetType: parsed.target_type,
      targetId: parsed.target_id,
      toClubIds: parsed.to_club_ids,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
