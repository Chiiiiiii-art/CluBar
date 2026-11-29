import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { users } from '@/db/schema';
import { requireAuth } from '@/lib/auth/guards';
import { handleApiError } from '@/lib/errors';

export async function GET() {
  try {
    const user = await requireAuth();
    return NextResponse.json({ allow_intro_requests: user.allowIntroRequests });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireAuth();
    const { allow_intro_requests } = z
      .object({ allow_intro_requests: z.boolean() })
      .parse(await req.json());
    await db
      .update(users)
      .set({ allowIntroRequests: allow_intro_requests, updatedAt: new Date() })
      .where(eq(users.id, user.id));
    return NextResponse.json({ allow_intro_requests });
  } catch (err) {
    return handleApiError(err);
  }
}
