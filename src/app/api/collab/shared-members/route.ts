import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireClubOfficer } from '@/lib/auth/guards';
import { handleApiError } from '@/lib/errors';
import { sharedMembers } from '@/lib/services/collab';

const querySchema = z.object({ from_club_id: z.string().uuid(), to_club_id: z.string().uuid() });

// SRS-COL-040–043: only officers of the asking club see the count; names only when opted in.
export async function GET(req: Request) {
  try {
    const q = querySchema.parse(Object.fromEntries(new URL(req.url).searchParams));
    await requireClubOfficer(q.from_club_id);
    return NextResponse.json(await sharedMembers(q.from_club_id, q.to_club_id));
  } catch (err) {
    return handleApiError(err);
  }
}
