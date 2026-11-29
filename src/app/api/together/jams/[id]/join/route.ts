import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireVerifiedStudent } from '@/lib/auth/guards';
import { handleApiError } from '@/lib/errors';
import { joinJam } from '@/lib/services/jams';

const joinSchema = z.object({
  team_name: z.string().trim().max(40, '隊名最多 40 字').optional().nullable(),
  share_with_sponsor: z.boolean(),
});

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const user = await requireVerifiedStudent();
    const parsed = joinSchema.parse(await req.json());
    const participant = await joinJam({
      jamId: z.string().uuid().parse(id),
      userId: user.id,
      teamName: parsed.team_name ?? null,
      shareWithSponsor: parsed.share_with_sponsor,
    });
    return NextResponse.json({ participant: { share_with_sponsor: participant.shareWithSponsor } });
  } catch (err) {
    return handleApiError(err);
  }
}
