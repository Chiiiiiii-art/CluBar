import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireClubOfficer } from '@/lib/auth/guards';
import { AppError, handleApiError } from '@/lib/errors';
import { assertRateLimit } from '@/lib/rate-limit';
import { getOrGenerateRadarMatches } from '@/lib/services/collab-radar';

const querySchema = z.object({
  club_id: z.string().uuid('club_id 格式不正確'),
  refresh: z.enum(['0', '1']).optional(),
});

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const parsed = querySchema.safeParse({
      club_id: url.searchParams.get('club_id'),
      refresh: url.searchParams.get('refresh') ?? undefined,
    });
    if (!parsed.success) {
      throw new AppError(400, 'BAD_REQUEST', '請指定要查看雷達的社團。');
    }

    const { user } = await requireClubOfficer(parsed.data.club_id);
    const forceRefresh = parsed.data.refresh === '1';

    if (forceRefresh) {
      assertRateLimit(
        `radar-refresh:${user.id}:${parsed.data.club_id}`,
        5,
        10 * 60 * 1000,
        '雷達掃描太頻繁了，請幾分鐘後再試。'
      );
    }

    const matches = await getOrGenerateRadarMatches(parsed.data.club_id, { forceRefresh });
    return NextResponse.json({ club_id: parsed.data.club_id, matches });
  } catch (err) {
    return handleApiError(err);
  }
}
