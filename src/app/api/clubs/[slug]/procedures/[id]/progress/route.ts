import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { clubs } from '@/db/schema';
import { requireClubOfficer } from '@/lib/auth/guards';
import { AppError, handleApiError } from '@/lib/errors';
import { setProcedureDone } from '@/lib/services/campus-procedures';

const schema = z.object({ status: z.enum(['done', 'skipped', 'open']) });

export async function PUT(req: Request, context: { params: Promise<{ slug: string; id: string }> }) {
  try {
    const { slug, id } = await context.params;
    const [club] = await db.select().from(clubs).where(eq(clubs.slug, slug)).limit(1);
    if (!club) throw new AppError(404, 'CLUB_NOT_FOUND', '找不到指定社團。');
    const { user } = await requireClubOfficer(club.id);
    const { status } = schema.parse(await req.json());
    await setProcedureDone({
      clubId: club.id,
      universityId: club.universityId,
      procedureId: id,
      userId: user.id,
      status,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
