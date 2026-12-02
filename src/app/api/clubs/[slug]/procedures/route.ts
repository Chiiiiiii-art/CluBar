import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { clubs } from '@/db/schema';
import { requireClubArchiveAccess, requireClubOfficer } from '@/lib/auth/guards';
import { AppError, handleApiError } from '@/lib/errors';
import { assertRateLimit } from '@/lib/rate-limit';
import { addCampusProcedure, listClubProcedures } from '@/lib/services/campus-procedures';

async function loadClub(slug: string) {
  const [club] = await db.select().from(clubs).where(eq(clubs.slug, slug)).limit(1);
  if (!club) throw new AppError(404, 'CLUB_NOT_FOUND', '找不到指定社團。');
  return club;
}

export async function GET(_req: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    const club = await loadClub(slug);
    const { user } = await requireClubArchiveAccess(club.id);
    const view = await listClubProcedures({
      clubId: club.id,
      universityId: club.universityId,
      viewerUserId: user.id,
    });
    return NextResponse.json(view);
  } catch (err) {
    return handleApiError(err);
  }
}

const createSchema = z.object({
  phase: z.enum(['start', 'mid', 'end']),
  title: z.string().max(60),
  office: z.string().max(60).optional().default(''),
  url: z.string().max(500).optional().nullable(),
  how_to: z.string().max(1200).optional().default(''),
});

export async function POST(req: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    const club = await loadClub(slug);
    const { user } = await requireClubOfficer(club.id);
    assertRateLimit(`procedure-create:${user.id}`, 10, 60 * 60 * 1000, '新增次數太多，請一小時後再試。');
    const body = createSchema.parse(await req.json());
    const created = await addCampusProcedure({
      universityId: club.universityId,
      userId: user.id,
      phase: body.phase,
      title: body.title,
      office: body.office,
      url: body.url,
      howTo: body.how_to,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
