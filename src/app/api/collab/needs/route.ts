import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireClubOfficer } from '@/lib/auth/guards';
import { handleApiError } from '@/lib/errors';
import { collabTargetTypeSchema, needSchema } from '@/lib/collab-schemas';
import { assertTargetOwnedBy, findCandidates, getNeed, saveNeed } from '@/lib/services/collab';

const querySchema = z.object({
  club_id: z.string().uuid(),
  target_type: collabTargetTypeSchema,
  target_id: z.string().uuid(),
});

export async function GET(req: Request) {
  try {
    const q = querySchema.parse(Object.fromEntries(new URL(req.url).searchParams));
    await requireClubOfficer(q.club_id);
    const target = await assertTargetOwnedBy(q.target_type, q.target_id, q.club_id);
    const need = await getNeed(q.target_type, q.target_id);
    const candidates = need
      ? await findCandidates({ clubId: q.club_id, tags: need.tags, note: need.note, day: target.day })
      : [];
    return NextResponse.json({
      need: need ? { id: need.id, tag_ids: need.tags, note: need.note } : null,
      candidates,
      target: { title: target.title, url: target.url },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: Request) {
  try {
    const parsed = needSchema.parse(await req.json());
    const { user } = await requireClubOfficer(parsed.club_id);
    const { need, candidates } = await saveNeed({
      clubId: parsed.club_id,
      userId: user.id,
      targetType: parsed.target_type,
      targetId: parsed.target_id,
      tags: parsed.tag_ids,
      note: parsed.note,
    });
    return NextResponse.json({
      need: { id: need.id, tag_ids: need.tags, note: need.note },
      candidates,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
