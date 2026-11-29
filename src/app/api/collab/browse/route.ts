import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/guards';
import { handleApiError } from '@/lib/errors';
import { isCollabTag } from '@/lib/collab';
import { browseProfiles, listCases } from '@/lib/services/collab';

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const offer = url.searchParams.get('offer');
    const seek = url.searchParams.get('seek');
    const viewer = await getCurrentUser();
    const [browse, cases] = await Promise.all([
      browseProfiles({
        viewer,
        offerTag: offer && isCollabTag(offer) ? offer : null,
        seekTag: seek && isCollabTag(seek) ? seek : null,
      }),
      listCases({ limit: 12 }),
    ]);
    return NextResponse.json({ ...browse, cases });
  } catch (err) {
    return handleApiError(err);
  }
}
