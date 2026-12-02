import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { clubs } from '@/db/schema';
import { requireClubOfficer } from '@/lib/auth/guards';
import { AppError, handleApiError } from '@/lib/errors';
import { assertRateLimit } from '@/lib/rate-limit';
import { addProcedureTip } from '@/lib/services/campus-procedures';

const schema = z.object({ body: z.string().max(600) });

export async function POST(req: Request, context: { params: Promise<{ slug: string; id: string }> }) {
  try {
    const { slug, id } = await context.params;
    const [club] = await db.select().from(clubs).where(eq(clubs.slug, slug)).limit(1);
    if (!club) throw new AppError(404, 'CLUB_NOT_FOUND', '找不到指定社團。');
    const { user } = await requireClubOfficer(club.id);
    assertRateLimit(`procedure-tip:${user.id}`, 30, 60 * 60 * 1000, '留言次數太多，請一小時後再試。');
    const { body } = schema.parse(await req.json());
    const tip = await addProcedureTip({
      clubId: club.id,
      universityId: club.universityId,
      procedureId: id,
      userId: user.id,
      body,
    });
    return NextResponse.json({ tip }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
