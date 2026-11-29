import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/db';
import { auditLogs } from '@/db/schema';
import { requirePlatformAdmin } from '@/lib/auth/guards';
import { handleApiError } from '@/lib/errors';
import {
  FLAG_COLLAB_PUSH,
  FLAG_COLLAB_REVIEWS,
  adminCollabMetrics,
  setFlag,
} from '@/lib/services/collab';

export async function GET() {
  try {
    await requirePlatformAdmin();
    return NextResponse.json({ metrics: await adminCollabMetrics() });
  } catch (err) {
    return handleApiError(err);
  }
}

const schema = z.object({
  key: z.enum([FLAG_COLLAB_PUSH, FLAG_COLLAB_REVIEWS]),
  enabled: z.boolean(),
});

export async function PATCH(req: Request) {
  try {
    const admin = await requirePlatformAdmin();
    const parsed = schema.parse(await req.json());
    await setFlag(parsed.key, parsed.enabled, admin.id);
    // audit_logs.target_id is a uuid; the flag key goes in metadata.
    await db.insert(auditLogs).values({
      actorUserId: admin.id,
      action: `platform_flag.${parsed.enabled ? 'on' : 'off'}`,
      targetType: 'platform_flag',
      targetId: admin.id,
      metadata: { key: parsed.key },
    });
    return NextResponse.json({ metrics: await adminCollabMetrics() });
  } catch (err) {
    return handleApiError(err);
  }
}
