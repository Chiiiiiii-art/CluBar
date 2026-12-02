import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/guards';
import { handleApiError } from '@/lib/errors';
import { deleteProcedureTip } from '@/lib/services/campus-procedures';

export async function DELETE(_req: Request, context: { params: Promise<{ slug: string; tipId: string }> }) {
  try {
    const { tipId } = await context.params;
    const user = await requireAuth();
    await deleteProcedureTip({
      tipId,
      userId: user.id,
      isPlatformAdmin: user.platformRole === 'platform_admin',
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
