import { NextResponse } from 'next/server';
import { requireVerifiedStudent } from '@/lib/auth/guards';
import { handleApiError } from '@/lib/errors';
import { hideCase } from '@/lib/services/collab';

export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const user = await requireVerifiedStudent();
    await hideCase({ linkId: id, userId: user.id });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
