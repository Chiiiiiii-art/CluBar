import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireClubOfficer } from '@/lib/auth/guards';
import { AppError, handleApiError } from '@/lib/errors';
import { getClubBySlug, listRelations, setRelationContactRole } from '@/lib/services/collab';

async function officerClub(slug: string) {
  const row = await getClubBySlug(slug);
  if (!row) throw new AppError(404, 'CLUB_NOT_FOUND', '找不到指定社團。');
  await requireClubOfficer(row.club.id);
  return row.club;
}

export async function GET(_req: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const club = await officerClub((await context.params).slug);
    return NextResponse.json({ relations: await listRelations(club.id) });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchSchema = z.object({
  other_club_id: z.string().uuid(),
  contact_role: z.string().trim().max(20, '窗口職位最多 20 字'),
});

export async function PATCH(req: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const club = await officerClub((await context.params).slug);
    const parsed = patchSchema.parse(await req.json());
    await setRelationContactRole({
      clubId: club.id,
      otherClubId: parsed.other_club_id,
      role: parsed.contact_role,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
