import { NextResponse } from 'next/server';
import { requireClubOfficer } from '@/lib/auth/guards';
import { AppError, handleApiError } from '@/lib/errors';
import { getClubBySlug, listInbox, needsSeekingClub } from '@/lib/services/collab';

export async function GET(_req: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    const row = await getClubBySlug(slug);
    if (!row) throw new AppError(404, 'CLUB_NOT_FOUND', '找不到指定社團。');
    await requireClubOfficer(row.club.id);
    const [inbox, seeking] = await Promise.all([listInbox(row.club.id), needsSeekingClub(row.club.id)]);
    return NextResponse.json({ ...inbox, seeking });
  } catch (err) {
    return handleApiError(err);
  }
}
