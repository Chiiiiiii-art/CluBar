import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireVerifiedStudent } from '@/lib/auth/guards';
import { handleApiError } from '@/lib/errors';
import { submitJamEntry } from '@/lib/services/jams';

const entrySchema = z.object({
  title: z.string().trim().min(3, '作品標題至少 3 字').max(80, '作品標題最多 80 字'),
  work_url: z.string().trim().min(1, '請貼作品連結'),
  description: z.string().trim().max(500, '說明最多 500 字').optional(),
  team_name: z.string().trim().max(40).optional().nullable(),
});

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const user = await requireVerifiedStudent();
    const parsed = entrySchema.parse(await req.json());
    const entry = await submitJamEntry({
      jamId: z.string().uuid().parse(id),
      userId: user.id,
      title: parsed.title,
      workUrl: parsed.work_url,
      description: parsed.description,
      teamName: parsed.team_name ?? null,
    });
    return NextResponse.json({ entry: { id: entry.id, title: entry.title } });
  } catch (err) {
    return handleApiError(err);
  }
}
