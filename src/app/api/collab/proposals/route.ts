import { NextResponse } from 'next/server';
import { requireClubOfficer } from '@/lib/auth/guards';
import { handleApiError } from '@/lib/errors';
import { proposalSchema } from '@/lib/collab-schemas';
import { createProposal } from '@/lib/services/collab';

export async function POST(req: Request) {
  try {
    const parsed = proposalSchema.parse(await req.json());
    const { user } = await requireClubOfficer(parsed.from_club_id);
    const hasRef = Boolean(parsed.ref_type && parsed.ref_id);
    const created = await createProposal({
      fromClubId: parsed.from_club_id,
      toClubId: parsed.to_club_id,
      userId: user.id,
      what: parsed.what,
      needTags: parsed.need_tag_ids,
      plannedPeriod: parsed.planned_period?.trim() || null,
      refType: hasRef ? parsed.ref_type! : null,
      refId: hasRef ? parsed.ref_id! : null,
    });
    return NextResponse.json(
      { proposal: { id: created.id, status: created.status } },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
