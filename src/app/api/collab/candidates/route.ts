import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireClubOfficer } from '@/lib/auth/guards';
import { handleApiError } from '@/lib/errors';
import { collabTagSchema } from '@/lib/collab-schemas';
import { findCandidates } from '@/lib/services/collab';

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const clubId = z.string().uuid().parse(url.searchParams.get('club_id'));
    const tags = z
      .array(collabTagSchema)
      .min(1)
      .max(5)
      .parse((url.searchParams.get('tag_ids') ?? '').split(',').filter(Boolean));
    await requireClubOfficer(clubId);
    return NextResponse.json({ candidates: await findCandidates({ clubId, tags, day: null }) });
  } catch (err) {
    return handleApiError(err);
  }
}
