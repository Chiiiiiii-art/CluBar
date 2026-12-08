import { notFound, redirect } from 'next/navigation';
import { and, desc, eq, gt, isNull, or, sql } from 'drizzle-orm';
import { db, isDatabaseConfigured } from '@/db';
import {
  clubEvents,
  clubHandoverNotes,
  clubHandovers,
  clubCollabProfiles,
  clubMemberships,
  clubs,
  posts,
  universities,
  users,
  type ClubMemberRole,
} from '@/db/schema';
import { getCurrentUser } from '@/lib/auth/guards';
import { ButtonLink, EmptyState } from '@/components/ui';
import { ClubManageClient, type ManageClubData } from '@/components/ClubManageClient';

export const dynamic = 'force-dynamic';

export default async function ClubManagePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  if (!isDatabaseConfigured()) notFound();
  const { slug } = await params;

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`/clubs/${slug}/manage`)}`);
  }

  const [clubRow] = await db
    .select({ club: clubs, universityName: universities.name })
    .from(clubs)
    .innerJoin(universities, eq(clubs.universityId, universities.id))
    .where(eq(clubs.slug, slug))
    .limit(1);

  if (!clubRow) notFound();

  const [myMem] = await db
    .select()
    .from(clubMemberships)
    .where(
      and(
        eq(clubMemberships.clubId, clubRow.club.id),
        eq(clubMemberships.userId, user.id),
        or(isNull(clubMemberships.endedAt), eq(clubMemberships.role, 'alumni'))
      )
    )
    // 換屆過的人同時有校友舊紀錄與現任紀錄：現任優先。
    .orderBy(sql`${clubMemberships.endedAt} IS NOT NULL`)
    .limit(1);

  const myRole: ManageClubData['myRole'] | null = myMem
    ? (myMem.role as ClubMemberRole)
    : user.platformRole === 'platform_admin'
      ? 'platform_admin'
      : null;

  if (!myRole || myRole === 'member') {
    return (
      <div className="mx-auto max-w-lg">
        <EmptyState
          title="你沒有此社團的管理後台權限"
          description="僅現任社長、現任幹部或歷屆校友（只讀檢視評鑑檔案）可進入社團管理後台。"
          action={
            <ButtonLink href={`/clubs/${slug}`} variant="secondary">
              返回社團門面
            </ButtonLink>
          }
        />
      </div>
    );
  }

  const [postRows, eventRows, memberRows, pendingHandoverRows, noteRows] = await Promise.all([
    db.select().from(posts).where(eq(posts.clubId, clubRow.club.id)).orderBy(desc(posts.updatedAt)),
    db
      .select()
      .from(clubEvents)
      .where(eq(clubEvents.clubId, clubRow.club.id))
      .orderBy(desc(clubEvents.createdAt)),
    db
      .select({
        userId: clubMemberships.userId,
        displayName: users.displayName,
        role: clubMemberships.role,
        title: clubMemberships.title,
        endedAt: clubMemberships.endedAt,
      })
      .from(clubMemberships)
      .innerJoin(users, eq(clubMemberships.userId, users.id))
      .where(eq(clubMemberships.clubId, clubRow.club.id))
      .orderBy(desc(clubMemberships.joinedAt)),
    db
      .select({
        id: clubHandovers.id,
        toUserId: clubHandovers.toUserId,
        toUserName: users.displayName,
        expiresAt: clubHandovers.expiresAt,
      })
      .from(clubHandovers)
      .innerJoin(users, eq(clubHandovers.toUserId, users.id))
      .where(
        and(
          eq(clubHandovers.clubId, clubRow.club.id),
          eq(clubHandovers.status, 'pending'),
          gt(clubHandovers.expiresAt, new Date())
        )
      )
      .limit(1),
    db
      .select()
      .from(clubHandoverNotes)
      .where(eq(clubHandoverNotes.clubId, clubRow.club.id))
      .orderBy(desc(clubHandoverNotes.createdAt))
      .limit(5),
  ]);

  const [collabProfile] = await db
    .select({ isOpen: clubCollabProfiles.isOpen })
    .from(clubCollabProfiles)
    .where(eq(clubCollabProfiles.clubId, clubRow.club.id))
    .limit(1);

  const data: ManageClubData = {
    collabOpen: Boolean(collabProfile?.isOpen),
    club: {
      id: clubRow.club.id,
      slug: clubRow.club.slug,
      name: clubRow.club.name,
      category: clubRow.club.category,
      tagline: clubRow.club.tagline,
      description: clubRow.club.description,
      verificationStatus: clubRow.club.verificationStatus,
      universityName: clubRow.universityName,
    },
    myRole,
    posts: postRows.map((p) => ({
      id: p.id,
      postKind: p.postKind,
      headline: p.headline,
      status: p.status,
      includeInEvaluation: p.includeInEvaluation,
      pinnedAt: p.pinnedAt ? p.pinnedAt.toISOString() : null,
      publishedAt: p.publishedAt ? p.publishedAt.toISOString() : null,
    })),
    events: eventRows.map((e) => ({
      id: e.id,
      shortCode: e.shortCode,
      title: e.title,
      scheduleMode: e.scheduleMode,
      startsAt: e.startsAt ? e.startsAt.toISOString() : null,
      status: e.status,
      includeInEvaluation: e.includeInEvaluation,
      nonMembersWelcome: e.nonMembersWelcome,
    })),
    members: memberRows.map((m) => ({
      userId: m.userId,
      displayName: m.displayName,
      role: m.role,
      title: m.title,
      endedAt: m.endedAt ? m.endedAt.toISOString() : null,
    })),
    pendingHandover: pendingHandoverRows[0]
      ? {
          id: pendingHandoverRows[0].id,
          toUserName: pendingHandoverRows[0].toUserName,
          expiresAt: pendingHandoverRows[0].expiresAt.toISOString(),
        }
      : null,
    handoverNotes: noteRows.map((n) => ({
      id: n.id,
      venueTips: n.venueTips,
      hoursAndDeadlines: n.hoursAndDeadlines,
      contactsAndVendors: n.contactsAndVendors,
      createdAt: n.createdAt.toISOString(),
    })),
  };

  return <ClubManageClient data={data} />;
}
