import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireClubOfficer } from '@/lib/auth/guards';
import { handleApiError } from '@/lib/errors';
import { updateRadarMatchStatus } from '@/lib/services/collab-radar';

const patchSchema = z.object({
  club_id: z.string().uuid(),
  action: z.enum(['dismiss', 'undo_dismiss', 'mark_interested']),
  proposal_id: z.string().uuid().optional(),
});

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = patchSchema.parse(await req.json());
    await requireClubOfficer(body.club_id);
    const result = await updateRadarMatchStatus({
      matchId: id,
      clubId: body.club_id,
      action: body.action,
      proposalId: body.proposal_id,
    });
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
