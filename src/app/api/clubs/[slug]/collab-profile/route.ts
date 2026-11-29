import { NextResponse } from 'next/server';
import { getCurrentUser, requireClubOfficer } from '@/lib/auth/guards';
import { AppError, handleApiError } from '@/lib/errors';
import { profileSchema } from '@/lib/collab-schemas';
import {
  clubPartnerships,
  getClubBySlug,
  offerTagOrder,
  readProfileForViewer,
  saveProfile,
  sharedMemberCounts,
  viewerOfficerClubs,
} from '@/lib/services/collab';

export async function GET(_req: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    const viewer = await getCurrentUser();
    const row = await getClubBySlug(slug);
    if (!row) throw new AppError(404, 'NOT_FOUND', '找不到這張合作名片。');
    const partnerships =
      row.club.verificationStatus === 'verified' ? await clubPartnerships(row.club.id) : [];
    const result = await readProfileForViewer({ slug, viewer });

    // Clubs the viewer can propose from, with shared-member counts (officers only, SRS-COL-043).
    const mine = viewer
      ? (await viewerOfficerClubs(viewer.id)).filter((c) => c.id !== row.club.id)
      : [];
    const viewerClubs = [];
    for (const c of mine) {
      viewerClubs.push({
        id: c.id,
        slug: c.slug,
        name: c.name,
        shared_member_count: (await sharedMemberCounts(c.id, [row.club.id])).get(row.club.id) ?? 0,
      });
    }
    const extra = { partnerships, viewer_clubs: viewerClubs, club_id: row.club.id };

    // SRS-COL-004: an invisible card answers 404 so its existence is not revealed.
    if (!result) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: '找不到這張合作名片。', details: {} }, ...extra },
        { status: 404 }
      );
    }
    return NextResponse.json({
      profile: result.profile,
      is_own_officer: result.isOwnOfficer,
      needs_handover_review: result.needsHandoverReview,
      tag_order: result.isOwnOfficer ? await offerTagOrder(row.club.id) : null,
      ...extra,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    const row = await getClubBySlug(slug);
    if (!row) throw new AppError(404, 'CLUB_NOT_FOUND', '找不到指定社團。');
    const { user } = await requireClubOfficer(row.club.id);
    const input = profileSchema.parse(await req.json());
    await saveProfile({ clubId: row.club.id, userId: user.id, input });
    const result = await readProfileForViewer({ slug, viewer: user });
    return NextResponse.json({ profile: result?.profile ?? null });
  } catch (err) {
    return handleApiError(err);
  }
}
