import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { auditLogs, togetherJams } from '@/db/schema';
import { requireClubOfficer } from '@/lib/auth/guards';
import { AppError, handleApiError } from '@/lib/errors';
import { buildSponsorExport } from '@/lib/services/jams';

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const jamId = z.string().uuid().parse(id);
    const [jam] = await db.select().from(togetherJams).where(eq(togetherJams.id, jamId)).limit(1);
    if (!jam) throw new AppError(404, 'JAM_NOT_FOUND', '找不到這場 Jam。');
    // Only the host club's current officers can hand the list to the sponsor.
    const { user } = await requireClubOfficer(jam.hostClubId);
    const csv = await buildSponsorExport(jam.id);
    await db.insert(auditLogs).values({
      actorUserId: user.id,
      action: 'jam_sponsor_export',
      targetType: 'together_jam',
      targetId: jam.id,
    });
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="jam-${jam.id}-sponsor.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
