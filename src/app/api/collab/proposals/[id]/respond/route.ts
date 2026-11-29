import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireVerifiedStudent } from '@/lib/auth/guards';
import { handleApiError } from '@/lib/errors';
import { respondProposal } from '@/lib/services/collab';

const schema = z.object({ action: z.enum(['interested', 'declined', 'withdraw', 'restore']) });

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const user = await requireVerifiedStudent();
    const { action } = schema.parse(await req.json());
    return NextResponse.json(await respondProposal({ proposalId: id, userId: user.id, action }));
  } catch (err) {
    return handleApiError(err);
  }
}
