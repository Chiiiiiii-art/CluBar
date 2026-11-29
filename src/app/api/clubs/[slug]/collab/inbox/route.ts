import { NextResponse } from 'next/server';
import { requireClubOfficer } from '@/lib/auth/guards';
import { AppError, handleApiError } from '@/lib/errors';
import { getClubBySlug, listInbox } from '@/lib/services/collab';

export async function GET(_req: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    const row = await getClubBySlug(slug);
    if (!row) throw new AppError(404, 'CLUB_NOT_FOUND', '找不到指定社團。');
    await requireClubOfficer(row.club.id);
    return NextResponse.json(await listInbox(row.club.id));
  } catch (err) {
    return handleApiError(err);
  }
}
