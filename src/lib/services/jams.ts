import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import {
  clubs,
  interestDomains,
  jamEntries,
  jamParticipants,
  togetherJams,
  universities,
  users,
  type JamEntry,
  type JamParticipant,
} from '@/db/schema';
import { toCsv } from '@/lib/csv';
import { AppError } from '@/lib/errors';
import { recordAnalyticsEvent } from '@/lib/services/analytics';

// Sponsored cross-school Jam (docs/superpowers/plans/2026-11-29-sponsored-jam-and-school-console.md, Part A).

/** Work links become clickable on a public page: https only, bounded length. */
export function isSafeWorkUrl(raw: string): boolean {
  if (typeof raw !== 'string' || raw.length > 500) return false;
  try {
    return new URL(raw).protocol === 'https:';
  } catch {
    return false;
  }
}

export function canSubmitToJam(jam: { status: string; deadlineAt: Date }, now: Date): boolean {
  return jam.status === 'open' && jam.deadlineAt.getTime() > now.getTime();
}

async function getJamRow(jamId: string) {
  const [jam] = await db.select().from(togetherJams).where(eq(togetherJams.id, jamId)).limit(1);
  if (!jam || jam.status === 'removed_by_admin') {
    throw new AppError(404, 'JAM_NOT_FOUND', '找不到這場 Jam。');
  }
  return jam;
}

export async function joinJam(p: {
  jamId: string;
  userId: string;
  teamName?: string | null;
  shareWithSponsor: boolean;
}): Promise<JamParticipant> {
  const jam = await getJamRow(p.jamId);
  const now = new Date();
  const values = {
    teamName: p.teamName?.trim() || null,
    shareWithSponsor: p.shareWithSponsor,
    consentAt: p.shareWithSponsor ? now : null,
  };
  const [row] = await db
    .insert(jamParticipants)
    .values({ jamId: jam.id, userId: p.userId, ...values })
    .onConflictDoUpdate({ target: [jamParticipants.jamId, jamParticipants.userId], set: values })
    .returning();
  await recordAnalyticsEvent({ eventType: 'jam_join', clubId: jam.hostClubId, targetId: jam.id, userId: p.userId });
  return row;
}

export async function submitJamEntry(p: {
  jamId: string;
  userId: string;
  title: string;
  workUrl: string;
  description?: string;
  teamName?: string | null;
}): Promise<JamEntry> {
  const jam = await getJamRow(p.jamId);
  const [participant] = await db
    .select()
    .from(jamParticipants)
    .where(and(eq(jamParticipants.jamId, jam.id), eq(jamParticipants.userId, p.userId)))
    .limit(1);
  if (!participant) throw new AppError(403, 'JAM_NOT_JOINED', '請先報名這場 Jam，再交作品。');
  if (!canSubmitToJam(jam, new Date())) {
    throw new AppError(409, 'JAM_CLOSED', '這場 Jam 已經截止，不能再交作品了。');
  }
  if (!isSafeWorkUrl(p.workUrl)) {
    throw new AppError(400, 'JAM_BAD_URL', '作品連結請貼 https 開頭的網址。');
  }
  const values = {
    title: p.title.trim(),
    workUrl: p.workUrl,
    description: p.description?.trim() ?? '',
    teamName: p.teamName?.trim() || participant.teamName,
    updatedAt: new Date(),
  };
  const [row] = await db
    .insert(jamEntries)
    .values({ jamId: jam.id, submitterUserId: p.userId, ...values })
    .onConflictDoUpdate({ target: [jamEntries.jamId, jamEntries.submitterUserId], set: values })
    .returning();
  await recordAnalyticsEvent({
    eventType: 'jam_entry_submit',
    clubId: jam.hostClubId,
    targetId: jam.id,
    userId: p.userId,
  });
  return row;
}

export interface JamDetail {
  id: string;
  title: string;
  summary: string;
  brief_md: string;
  domain_name: string;
  needed_roles: string[];
  collab_format: string;
  starts_at: string | null;
  deadline_at: string;
  is_open: boolean;
  sponsor: { name: string; url: string | null; prize_note: string | null } | null;
  host_club: { id: string; slug: string; name: string; university_short_name: string };
  entries: { id: string; title: string; team_name: string | null; work_url: string; description: string }[];
  viewer: {
    joined: boolean;
    share_with_sponsor: boolean;
    team_name: string | null;
    entry: { title: string; work_url: string; description: string } | null;
  };
}

export async function getJamDetail(jamId: string, viewerUserId: string | null): Promise<JamDetail> {
  const [row] = await db
    .select({
      jam: togetherJams,
      domainName: interestDomains.nameZh,
      club: { id: clubs.id, slug: clubs.slug, name: clubs.name, uniShort: universities.shortName },
    })
    .from(togetherJams)
    .innerJoin(interestDomains, eq(togetherJams.domainId, interestDomains.id))
    .innerJoin(clubs, eq(togetherJams.hostClubId, clubs.id))
    .innerJoin(universities, eq(clubs.universityId, universities.id))
    .where(eq(togetherJams.id, jamId))
    .limit(1);
  if (!row || row.jam.status === 'removed_by_admin') {
    throw new AppError(404, 'JAM_NOT_FOUND', '找不到這場 Jam。');
  }
  const { jam } = row;

  const entries = await db
    .select()
    .from(jamEntries)
    .where(and(eq(jamEntries.jamId, jam.id), eq(jamEntries.status, 'published')))
    .orderBy(asc(jamEntries.createdAt));

  let participant: JamParticipant | undefined;
  if (viewerUserId) {
    [participant] = await db
      .select()
      .from(jamParticipants)
      .where(and(eq(jamParticipants.jamId, jam.id), eq(jamParticipants.userId, viewerUserId)))
      .limit(1);
  }
  const own = viewerUserId ? entries.find((e) => e.submitterUserId === viewerUserId) : undefined;

  return {
    id: jam.id,
    title: jam.title,
    summary: jam.summary,
    brief_md: jam.briefMd,
    domain_name: row.domainName,
    needed_roles: jam.neededRoles,
    collab_format: jam.collabFormat,
    starts_at: jam.startsAt?.toISOString() ?? null,
    deadline_at: jam.deadlineAt.toISOString(),
    is_open: canSubmitToJam(jam, new Date()),
    sponsor: jam.sponsorName
      ? { name: jam.sponsorName, url: jam.sponsorUrl, prize_note: jam.prizeNote }
      : null,
    host_club: {
      id: row.club.id,
      slug: row.club.slug,
      name: row.club.name,
      university_short_name: row.club.uniShort,
    },
    entries: entries.map((e) => ({
      id: e.id,
      title: e.title,
      team_name: e.teamName,
      work_url: e.workUrl,
      description: e.description,
    })),
    viewer: {
      joined: Boolean(participant),
      share_with_sponsor: participant?.shareWithSponsor ?? false,
      team_name: participant?.teamName ?? null,
      entry: own ? { title: own.title, work_url: own.workUrl, description: own.description } : null,
    },
  };
}

/** Only participants who ticked consent for this jam; the global talent opt-in is ignored on purpose. */
export async function buildSponsorExport(jamId: string): Promise<string> {
  const jam = await getJamRow(jamId);
  const rows = await db
    .select({
      name: users.displayName,
      email: users.email,
      campusEmail: users.campusEmail,
      school: universities.shortName,
      teamName: jamParticipants.teamName,
      consentAt: jamParticipants.consentAt,
      entryTitle: jamEntries.title,
      workUrl: jamEntries.workUrl,
    })
    .from(jamParticipants)
    .innerJoin(users, eq(jamParticipants.userId, users.id))
    .leftJoin(universities, eq(users.universityId, universities.id))
    .leftJoin(
      jamEntries,
      and(
        eq(jamEntries.jamId, jamParticipants.jamId),
        eq(jamEntries.submitterUserId, jamParticipants.userId),
        eq(jamEntries.status, 'published')
      )
    )
    .where(and(eq(jamParticipants.jamId, jam.id), eq(jamParticipants.shareWithSponsor, true)))
    .orderBy(asc(jamParticipants.joinedAt));

  return toCsv(
    ['姓名', '學校', '聯絡信箱', '隊名', '作品標題', '作品連結', '同意時間'],
    rows.map((r) => [
      r.name,
      r.school ?? '',
      r.campusEmail ?? r.email,
      r.teamName ?? '',
      r.entryTitle ?? '',
      r.workUrl ?? '',
      r.consentAt?.toISOString() ?? '',
    ])
  );
}
