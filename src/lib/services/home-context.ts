import { and, asc, eq, gte, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import {
  clubEvents,
  clubMemberships,
  clubQuestions,
  clubs,
  eventAlbumPhotos,
  userFollows,
  userOnboardingProfiles,
} from '@/db/schema';
import { needsSeekingClub } from '@/lib/services/collab';
import { PHASE_LABELS, currentTermPhase, nextOpenProcedureByClub } from '@/lib/services/campus-procedures';

/** One-line role hint shown above the home tabs. Never carries counts. */
export interface RoleStrip {
  text: string;
  href: string;
}

export interface HomeContext {
  /** The user already told us something (quiz, membership or follow): skip the "第一次來？" prompt. */
  known: boolean;
  /** Interests from the saved quiz, applied as removable default filters. */
  savedDomainIds: string[];
  strip: RoleStrip | null;
}

export interface OfficerClubSignal {
  slug: string;
  name: string;
  hasPendingQuestion: boolean;
  hasPendingPhoto: boolean;
  hasUpcomingEvent: boolean;
  /** 目前階段第一個還沒處理的校內行政流程，例如「課外組期初登記」。 */
  nextProcedure?: string | null;
}

/** Another club's open need that one of my clubs' collab cards can answer. */
export interface SeekingNeedSignal {
  clubName: string;
  title: string;
  matched: string[];
  url: string;
}

export interface FollowedEventSignal {
  clubName: string;
  shortCode: string;
}

/** Officer to-dos beat the student hint; at most one strip. */
export function pickRoleStrip(
  officerClubs: OfficerClubSignal[],
  followedEvent: FollowedEventSignal | null,
  seekingNeed: SeekingNeedSignal | null = null,
  phaseLabel: string = PHASE_LABELS[currentTermPhase().phase]
): RoleStrip | null {
  const manage = (c: OfficerClubSignal) => `/clubs/${c.slug}/manage`;
  const asked = officerClubs.find((c) => c.hasPendingQuestion);
  if (asked) return { text: `${asked.name}有新提問待回覆 · 去回覆`, href: `${manage(asked)}?tab=questions` };
  const photo = officerClubs.find((c) => c.hasPendingPhoto);
  if (photo) return { text: `${photo.name}有新照片待審 · 去看看`, href: manage(photo) };
  if (seekingNeed) {
    return {
      text: `請求支援！${seekingNeed.clubName}／${seekingNeed.title}需要你們的${seekingNeed.matched.join('、')}`,
      href: seekingNeed.url,
    };
  }
  const procedure = officerClubs.find((c) => c.nextProcedure);
  if (procedure) {
    return {
      text: `${phaseLabel}到了，${procedure.name}還沒辦${procedure.nextProcedure} · 看怎麼辦`,
      href: `${manage(procedure)}?tab=procedures`,
    };
  }
  // Several idle clubs share one strip that opens the club switcher, never one strip per club.
  const idle = officerClubs.filter((c) => !c.hasUpcomingEvent);
  if (idle.length === 1) return { text: `替${idle[0].name}發下一場活動`, href: `${manage(idle[0])}?new=event` };
  if (idle.length > 1) return { text: `替${idle[0].name}等社團發下一場活動`, href: '/my-clubs' };
  if (followedEvent) {
    return { text: `你追蹤的${followedEvent.clubName}本週有活動`, href: `/e/${followedEvent.shortCode}` };
  }
  return null;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export async function getHomeContext(userId: string): Promise<HomeContext> {
  const [profileRows, memberRows, followRows] = await Promise.all([
    db
      .select({ domainIds: userOnboardingProfiles.domainIds })
      .from(userOnboardingProfiles)
      .where(eq(userOnboardingProfiles.userId, userId))
      .limit(1),
    db
      .select({
        clubId: clubs.id,
        universityId: clubs.universityId,
        slug: clubs.slug,
        name: clubs.name,
        role: clubMemberships.role,
      })
      .from(clubMemberships)
      .innerJoin(clubs, eq(clubs.id, clubMemberships.clubId))
      .where(and(eq(clubMemberships.userId, userId), isNull(clubMemberships.endedAt))),
    db.select({ clubId: userFollows.clubId }).from(userFollows).where(eq(userFollows.userId, userId)),
  ]);

  const profile = profileRows[0];
  const known = Boolean(profile) || memberRows.length > 0 || followRows.length > 0;
  const savedDomainIds = profile?.domainIds ?? [];

  const officers = memberRows.filter((m) => m.role === 'owner' || m.role === 'editor');
  const officerIds = officers.map((m) => m.clubId);
  const studentClubIds = [
    ...new Set([...followRows.map((f) => f.clubId), ...memberRows.filter((m) => m.role !== 'alumni').map((m) => m.clubId)]),
  ];
  const now = new Date();

  const [askedRows, photoRows, upcomingRows, followedRows, nextProcedures] = await Promise.all([
    officerIds.length
      ? db
          .selectDistinct({ clubId: clubQuestions.clubId })
          .from(clubQuestions)
          .where(and(inArray(clubQuestions.clubId, officerIds), eq(clubQuestions.status, 'pending_reply')))
      : [],
    officerIds.length
      ? db
          .selectDistinct({ clubId: clubEvents.clubId })
          .from(eventAlbumPhotos)
          .innerJoin(clubEvents, eq(clubEvents.id, eventAlbumPhotos.eventId))
          .where(and(inArray(clubEvents.clubId, officerIds), eq(eventAlbumPhotos.status, 'pending_review')))
      : [],
    officerIds.length
      ? db
          .selectDistinct({ clubId: clubEvents.clubId })
          .from(clubEvents)
          .where(
            and(
              inArray(clubEvents.clubId, officerIds),
              eq(clubEvents.status, 'open'),
              // Undated (tbd / voting) open events count as "next event planned".
              or(isNull(clubEvents.startsAt), gte(clubEvents.startsAt, now))
            )
          )
      : [],
    studentClubIds.length
      ? db
          .select({ clubName: clubs.name, shortCode: clubEvents.shortCode })
          .from(clubEvents)
          .innerJoin(clubs, eq(clubs.id, clubEvents.clubId))
          .where(
            and(
              inArray(clubEvents.clubId, studentClubIds),
              eq(clubEvents.status, 'open'),
              gte(clubEvents.startsAt, now),
              lte(clubEvents.startsAt, new Date(now.getTime() + WEEK_MS))
            )
          )
          .orderBy(asc(clubEvents.startsAt), sql`${clubEvents.id}`)
          .limit(1)
      : [],
    nextOpenProcedureByClub(officers.map((m) => ({ clubId: m.clubId, universityId: m.universityId })), now),
  ]);

  // One random need across my clubs, so the strip rotates between visits.
  const seekingPool = (await Promise.all(officerIds.map((id) => needsSeekingClub(id, 3)))).flat();
  const pick = seekingPool.length ? seekingPool[Math.floor(Math.random() * seekingPool.length)] : null;
  const seekingNeed = pick
    ? { clubName: pick.club.name, title: pick.target.title, matched: pick.matched, url: pick.target.url }
    : null;

  const has = (rows: { clubId: string }[], id: string) => rows.some((r) => r.clubId === id);
  const strip = pickRoleStrip(
    officers.map((m) => ({
      slug: m.slug,
      name: m.name,
      hasPendingQuestion: has(askedRows, m.clubId),
      hasPendingPhoto: has(photoRows, m.clubId),
      hasUpcomingEvent: has(upcomingRows, m.clubId),
      nextProcedure: nextProcedures.get(m.clubId) ?? null,
    })),
    followedRows[0] ?? null,
    seekingNeed
  );

  return { known, savedDomainIds, strip };
}
