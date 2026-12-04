import { randomUUID } from 'node:crypto';
import {
  and,
  arrayOverlaps,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNull,
  lt,
  ne,
  or,
  sql,
} from 'drizzle-orm';
import { db, type CluBarDb } from '@/db';
import {
  clubCollabProfiles,
  clubEvents,
  clubMemberships,
  clubRelations,
  clubs,
  coClubLinks,
  collabIntroRequests,
  collabNeeds,
  collabProposals,
  collabPushLog,
  collabReviews,
  platformFlags,
  posts,
  togetherItems,
  togetherJams,
  universities,
  type CollabShowcaseRef,
  type ExternalLink,
} from '@/db/schema';
import { AppError } from '@/lib/errors';
import { notifyUsers } from '@/lib/notifications/push';
import {
  COLLAB_LIMITS,
  COLLAB_TARGET_LABELS,
  DAY_MS,
  areReviewsPublic,
  canReceivePush,
  canViewCollabProfile,
  collabTagLabel,
  collabTagLabels,
  isPeriodCovering,
  isPushNetworkReady,
  matchCustomOffers,
  orderTagsByUse,
  rankCandidates,
  relationPair,
  taipeiDay,
  type RankedCandidate,
} from '@/lib/collab';

type Tx = Parameters<Parameters<CluBarDb['transaction']>[0]>[0];
type TxOrDb = Tx | CluBarDb;

export type CollabTargetType = 'event' | 'together_jam';
export type CoClubTarget = 'event' | 'post' | 'together_item' | 'together_jam';

export const FLAG_COLLAB_PUSH = 'collab_push';
export const FLAG_COLLAB_REVIEWS = 'collab_reviews';

// ── small helpers ────────────────────────────────────────────────────────────

export async function officerUserIds(tx: TxOrDb, clubId: string): Promise<string[]> {
  const rows = await tx
    .select({ userId: clubMemberships.userId })
    .from(clubMemberships)
    .where(
      and(
        eq(clubMemberships.clubId, clubId),
        isNull(clubMemberships.endedAt),
        inArray(clubMemberships.role, ['owner', 'editor'])
      )
    );
  return rows.map((r) => r.userId);
}

async function ownerUserIds(tx: TxOrDb, clubId: string): Promise<string[]> {
  const rows = await tx
    .select({ userId: clubMemberships.userId })
    .from(clubMemberships)
    .where(
      and(
        eq(clubMemberships.clubId, clubId),
        isNull(clubMemberships.endedAt),
        eq(clubMemberships.role, 'owner')
      )
    );
  return rows.map((r) => r.userId);
}

/** Verified clubs where this user is a current owner or editor. */
export async function viewerOfficerClubs(userId: string) {
  return db
    .select({ id: clubs.id, slug: clubs.slug, name: clubs.name, universityId: clubs.universityId })
    .from(clubMemberships)
    .innerJoin(clubs, eq(clubMemberships.clubId, clubs.id))
    .where(
      and(
        eq(clubMemberships.userId, userId),
        isNull(clubMemberships.endedAt),
        inArray(clubMemberships.role, ['owner', 'editor']),
        eq(clubs.verificationStatus, 'verified')
      )
    );
}

export async function getFlag(key: string): Promise<boolean> {
  const [row] = await db
    .select({ enabled: platformFlags.enabled })
    .from(platformFlags)
    .where(eq(platformFlags.key, key))
    .limit(1);
  return row?.enabled ?? false;
}

export async function setFlag(key: string, enabled: boolean, userId: string) {
  await db
    .insert(platformFlags)
    .values({ key, enabled, updatedBy: userId })
    .onConflictDoUpdate({
      target: platformFlags.key,
      set: { enabled, updatedBy: userId, updatedAt: new Date() },
    });
}

async function notify(
  userIds: string[],
  type: string,
  title: string,
  body: string,
  linkUrl: string
) {
  if (userIds.length === 0) return;
  // In-app + Web Push; no email fallback so collab traffic never floods inboxes.
  await notifyUsers({ userIds, type, title, body, linkUrl, fallbackToEmail: false });
}

function manageCollabUrl(slug: string) {
  return `/clubs/${slug}/manage?tab=collab`;
}

async function countSince(
  table: typeof collabProposals,
  where: ReturnType<typeof and>
): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(table)
    .where(where);
  return Number(row?.n ?? 0);
}

// ── target lookup (events and jams) ─────────────────────────────────────────

export interface TargetInfo {
  type: CollabTargetType;
  id: string;
  clubId: string;
  title: string;
  url: string;
  day: string | null;
  domainIds: string[];
  ended: boolean;
  endedAt: Date | null;
}

export async function getTargetInfo(
  type: CollabTargetType,
  id: string
): Promise<TargetInfo | null> {
  const now = new Date();
  if (type === 'event') {
    const [row] = await db
      .select({ ev: clubEvents, domainIds: clubs.domainIds })
      .from(clubEvents)
      .innerJoin(clubs, eq(clubEvents.clubId, clubs.id))
      .where(eq(clubEvents.id, id))
      .limit(1);
    if (!row) return null;
    const end = row.ev.endsAt ?? row.ev.startsAt;
    return {
      type,
      id,
      clubId: row.ev.clubId,
      title: row.ev.title,
      url: `/e/${row.ev.shortCode}`,
      day: row.ev.startsAt ? taipeiDay(row.ev.startsAt) : null,
      domainIds: row.domainIds,
      ended: Boolean(end && end < now),
      endedAt: end && end < now ? end : null,
    };
  }
  const [jam] = await db.select().from(togetherJams).where(eq(togetherJams.id, id)).limit(1);
  if (!jam) return null;
  const ended = jam.status === 'closed' || jam.deadlineAt < now;
  return {
    type,
    id,
    clubId: jam.hostClubId,
    title: jam.title,
    url: `/together/jams/${jam.id}`,
    day: taipeiDay(jam.startsAt ?? jam.deadlineAt),
    domainIds: [jam.domainId],
    ended,
    endedAt: ended ? (jam.deadlineAt < now ? jam.deadlineAt : now) : null,
  };
}

// ── sweeps (lazy, no cron in this project) ─────────────────────────────────

let lastSweepAt = 0;

/**
 * SRS-COL-006 / 034 / 081: expire profiles past their period, proposals past 14 days,
 * and invite reviews. Runs at most every 10 minutes per instance, triggered by reads.
 */
export async function runCollabSweeps(force = false): Promise<void> {
  const nowMs = Date.now();
  if (!force && nowMs - lastSweepAt < 10 * 60 * 1000) return;
  lastSweepAt = nowMs;
  const today = taipeiDay();

  const expiredProfiles = await db
    .update(clubCollabProfiles)
    .set({ isOpen: false, updatedAt: new Date() })
    .where(and(eq(clubCollabProfiles.isOpen, true), lt(clubCollabProfiles.availableUntil, today)))
    .returning({ clubId: clubCollabProfiles.clubId });
  for (const p of expiredProfiles) {
    const [club] = await db
      .select({ slug: clubs.slug, name: clubs.name })
      .from(clubs)
      .where(eq(clubs.id, p.clubId))
      .limit(1);
    if (!club) continue;
    await notify(
      await ownerUserIds(db, p.clubId),
      'collab_profile_expired',
      `${club.name} 的合作名片已暫停`,
      '你設定的可合作期間已經過了，名片先幫你關起來。更新期間後就能重新開放。',
      manageCollabUrl(club.slug)
    );
  }

  const expiredProposals = await db
    .update(collabProposals)
    .set({ status: 'expired' })
    .where(and(eq(collabProposals.status, 'pending'), lt(collabProposals.expiresAt, new Date())))
    .returning({
      fromClubId: collabProposals.fromClubId,
      toClubId: collabProposals.toClubId,
      kind: collabProposals.kind,
    });
  for (const p of expiredProposals) {
    if (p.kind !== 'proposal') continue;
    const rows = await db
      .select({ id: clubs.id, slug: clubs.slug, name: clubs.name })
      .from(clubs)
      .where(inArray(clubs.id, [p.fromClubId, p.toClubId]));
    const from = rows.find((r) => r.id === p.fromClubId);
    const to = rows.find((r) => r.id === p.toClubId);
    if (!from || !to) continue;
    await notify(
      await officerUserIds(db, p.fromClubId),
      'collab_proposal_expired',
      `給 ${to.name} 的合作提案已過期`,
      `${to.name} 這兩週沒有回覆，提案已自動結束。可以換個時間再試，或看看其他能提供的社團。`,
      manageCollabUrl(from.slug)
    );
  }

  if (await getFlag(FLAG_COLLAB_REVIEWS)) {
    const cases = await listCases({ limit: 50, includeHidden: false, onlyUninvited: true });
    for (const c of cases) {
      await db
        .update(coClubLinks)
        .set({ reviewInvitedAt: new Date() })
        .where(eq(coClubLinks.id, c.id));
      for (const club of [c.host, c.partner]) {
        await notify(
          await officerUserIds(db, club.id),
          'collab_review_invite',
          `寫一段和 ${club.id === c.host.id ? c.partner.name : c.host.name} 合作的回顧`,
          '兩邊都寫完，或 14 天後，回顧會一起公開。只放文字，不打分數。',
          `/together?tab=collab`
        );
      }
    }
  }
}

// ── P1 合作名片 ─────────────────────────────────────────────────────────────

export interface CollabProfileDTO {
  club: { id: string; slug: string; name: string; university_short_name: string };
  is_open: boolean;
  visibility: 'officers_only' | 'public';
  offer_tags: string[];
  offer_custom: string[];
  seek_tags: string[];
  formats: string[];
  available_from: string | null;
  available_until: string | null;
  pitch: string;
  showcase: { type: CollabShowcaseRef['type']; id: string; title: string; url: string }[];
  push_enabled: boolean;
  radar_opt_out: boolean;
  updated_at: string;
}

async function resolveShowcase(clubId: string, refs: CollabShowcaseRef[]) {
  const out: CollabProfileDTO['showcase'] = [];
  for (const ref of refs.slice(0, COLLAB_LIMITS.showcase)) {
    if (ref.type === 'post') {
      const [p] = await db
        .select({ id: posts.id, headline: posts.headline })
        .from(posts)
        .where(and(eq(posts.id, ref.id), eq(posts.clubId, clubId), eq(posts.status, 'published')))
        .limit(1);
      if (p) out.push({ type: 'post', id: p.id, title: p.headline, url: `/posts/${p.id}` });
    } else if (ref.type === 'event') {
      const [e] = await db
        .select({ id: clubEvents.id, title: clubEvents.title, code: clubEvents.shortCode })
        .from(clubEvents)
        .where(and(eq(clubEvents.id, ref.id), eq(clubEvents.clubId, clubId)))
        .limit(1);
      if (e) out.push({ type: 'event', id: e.id, title: e.title, url: `/e/${e.code}` });
    } else {
      const [t] = await db
        .select({ id: togetherItems.id, title: togetherItems.title })
        .from(togetherItems)
        .where(
          and(
            eq(togetherItems.id, ref.id),
            eq(togetherItems.clubId, clubId),
            eq(togetherItems.status, 'published')
          )
        )
        .limit(1);
      if (t) out.push({ type: 'together_item', id: t.id, title: t.title, url: `/together/${t.id}` });
    }
  }
  return out;
}

async function toProfileDTO(
  profile: typeof clubCollabProfiles.$inferSelect,
  club: { id: string; slug: string; name: string; uniShort: string }
): Promise<CollabProfileDTO> {
  return {
    club: { id: club.id, slug: club.slug, name: club.name, university_short_name: club.uniShort },
    is_open: profile.isOpen,
    visibility: profile.visibility,
    offer_tags: profile.offerTags,
    offer_custom: profile.offerCustom,
    seek_tags: profile.seekTags,
    formats: profile.formats,
    available_from: profile.availableFrom,
    available_until: profile.availableUntil,
    pitch: profile.pitch,
    showcase: await resolveShowcase(club.id, profile.showcaseRefs),
    push_enabled: profile.pushEnabled,
    radar_opt_out: profile.radarOptOut,
    updated_at: profile.updatedAt.toISOString(),
  };
}

export async function getClubBySlug(slug: string) {
  const [row] = await db
    .select({ club: clubs, uniShort: universities.shortName })
    .from(clubs)
    .innerJoin(universities, eq(clubs.universityId, universities.id))
    .where(eq(clubs.slug, slug))
    .limit(1);
  return row ?? null;
}

export async function isActiveOfficer(userId: string, clubId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: clubMemberships.id })
    .from(clubMemberships)
    .where(
      and(
        eq(clubMemberships.clubId, clubId),
        eq(clubMemberships.userId, userId),
        isNull(clubMemberships.endedAt),
        inArray(clubMemberships.role, ['owner', 'editor'])
      )
    )
    .limit(1);
  return Boolean(row);
}

/** Returns the profile when the viewer may see it, otherwise null (callers answer 404). */
export async function readProfileForViewer(params: {
  slug: string;
  viewer: { id: string; platformRole: string } | null;
}): Promise<{
  profile: CollabProfileDTO;
  isOwnOfficer: boolean;
  needsHandoverReview: boolean;
} | null> {
  await runCollabSweeps();
  const row = await getClubBySlug(params.slug);
  if (!row || row.club.verificationStatus !== 'verified') return null;

  const [profile] = await db
    .select()
    .from(clubCollabProfiles)
    .where(eq(clubCollabProfiles.clubId, row.club.id))
    .limit(1);

  const isOwnOfficer = params.viewer
    ? await isActiveOfficer(params.viewer.id, row.club.id)
    : false;
  const viewerClubs = params.viewer ? await viewerOfficerClubs(params.viewer.id) : [];
  const isOtherOfficer = viewerClubs.some((c) => c.id !== row.club.id);

  if (!profile) {
    if (!isOwnOfficer) return null;
    // SRS-COL-003: first open defaults to officers-only.
    return {
      profile: await toProfileDTO(
        {
          clubId: row.club.id,
          isOpen: false,
          visibility: 'officers_only',
          offerTags: [],
          offerCustom: [],
          seekTags: [],
          formats: [],
          availableFrom: null,
          availableUntil: null,
          pitch: '',
          showcaseRefs: [],
          pushEnabled: true,
          radarOptOut: false,
          updatedBy: null,
          updatedAt: new Date(0),
        },
        { id: row.club.id, slug: row.club.slug, name: row.club.name, uniShort: row.uniShort }
      ),
      isOwnOfficer,
      needsHandoverReview: false,
    };
  }

  const visible = canViewCollabProfile({
    isOpen: profile.isOpen,
    visibility: profile.visibility,
    isOwnClubOfficer: isOwnOfficer,
    isPlatformAdmin: params.viewer?.platformRole === 'platform_admin',
    isOtherVerifiedClubOfficer: isOtherOfficer,
  });
  if (!visible) return null;

  return {
    profile: await toProfileDTO(profile, {
      id: row.club.id,
      slug: row.club.slug,
      name: row.club.name,
      uniShort: row.uniShort,
    }),
    isOwnOfficer,
    // SRS-COL-007: after a handover the new owner confirms the card.
    needsHandoverReview: Boolean(
      isOwnOfficer && row.club.lastHandoverAt && profile.updatedAt < row.club.lastHandoverAt
    ),
  };
}

/** Offer-picker order from what open clubs in the same field offer. Only an order leaves; no counts. */
export async function offerTagOrder(clubId: string): Promise<string[]> {
  const rows = await db.execute<{ tag: string; n: number }>(sql`
    SELECT t.tag, count(*)::int AS n
    FROM club_collab_profiles p
    JOIN clubs c ON c.id = p.club_id
    JOIN clubs me ON me.id = ${clubId}::uuid
    CROSS JOIN LATERAL unnest(p.offer_tags) AS t(tag)
    WHERE p.is_open AND c.id <> me.id AND c.domain_ids && me.domain_ids
    GROUP BY t.tag
  `);
  return orderTagsByUse(new Map(rows.map((r) => [r.tag, Number(r.n)])));
}

export interface ProfileInput {
  is_open: boolean;
  visibility: 'officers_only' | 'public';
  offer_tags: string[];
  offer_custom: string[];
  seek_tags: string[];
  formats: string[];
  available_from: string | null;
  available_until: string | null;
  pitch: string;
  showcase: CollabShowcaseRef[];
  push_enabled: boolean;
  radar_opt_out?: boolean;
}

export async function saveProfile(params: {
  clubId: string;
  userId: string;
  input: ProfileInput;
}) {
  const { input } = params;
  if (input.is_open && input.available_until && input.available_until < taipeiDay()) {
    throw new AppError(400, 'COLLAB_PERIOD_PAST', '可合作期間已經過了，請改成今天以後的日期。');
  }
  const values = {
    isOpen: input.is_open,
    visibility: input.visibility,
    offerTags: Array.from(new Set(input.offer_tags)),
    offerCustom: Array.from(new Set(input.offer_custom.map((c) => c.trim()).filter(Boolean))),
    seekTags: Array.from(new Set(input.seek_tags)),
    formats: Array.from(new Set(input.formats)),
    availableFrom: input.available_from,
    availableUntil: input.available_until,
    pitch: input.pitch,
    showcaseRefs: input.showcase.slice(0, COLLAB_LIMITS.showcase),
    pushEnabled: input.push_enabled,
    radarOptOut: input.radar_opt_out ?? false,
    updatedBy: params.userId,
    updatedAt: new Date(),
  };
  await db
    .insert(clubCollabProfiles)
    .values({ clubId: params.clubId, ...values })
    .onConflictDoUpdate({ target: clubCollabProfiles.clubId, set: values });

  if (values.isOpen && values.offerTags.length > 0) {
    await notifyWaitingNeeds(params.clubId, values.offerTags);
  }
}

/** SRS-COL-015: tell officers whose need had no candidate when a matching card opens (once, 30 days). */
async function notifyWaitingNeeds(openedClubId: string, offerTags: string[]) {
  const since = new Date(Date.now() - COLLAB_LIMITS.waitNotifyDays * DAY_MS);
  const waiting = await db
    .select()
    .from(collabNeeds)
    .where(
      and(
        gte(collabNeeds.waitingSince, since),
        isNull(collabNeeds.waitingNotifiedAt),
        ne(collabNeeds.clubId, openedClubId),
        arrayOverlaps(collabNeeds.tags, offerTags)
      )
    )
    .limit(50);
  if (waiting.length === 0) return;
  const [opened] = await db
    .select({ name: clubs.name })
    .from(clubs)
    .where(eq(clubs.id, openedClubId))
    .limit(1);
  for (const need of waiting) {
    const target = await getTargetInfo(need.targetType, need.targetId);
    if (!target || target.ended) continue;
    await db
      .update(collabNeeds)
      .set({ waitingNotifiedAt: new Date() })
      .where(eq(collabNeeds.id, need.id));
    const matched = need.tags.filter((t) => offerTags.includes(t));
    await notify(
      need.createdBy ? [need.createdBy] : await officerUserIds(db, need.clubId),
      'collab_need_match',
      `有社團能提供：${collabTagLabels(matched)}`,
      `${opened?.name ?? '一個社團'} 剛開放合作名片，和「${target.title}」缺的項目相符。`,
      target.url
    );
  }
}

export interface SeekingNeedDTO {
  need_id: string;
  club: { id: string; slug: string; name: string };
  target: { type: CollabTargetType; id: string; title: string; url: string };
  matched: string[];
}

/** Open needs from other clubs that this club's card can answer: 「這些社團在找你」. */
export async function needsSeekingClub(clubId: string, limit = 10): Promise<SeekingNeedDTO[]> {
  const [profile] = await db
    .select({ isOpen: clubCollabProfiles.isOpen, tags: clubCollabProfiles.offerTags, custom: clubCollabProfiles.offerCustom })
    .from(clubCollabProfiles)
    .where(eq(clubCollabProfiles.clubId, clubId))
    .limit(1);
  if (!profile?.isOpen || profile.tags.length + profile.custom.length === 0) return [];
  const rows = await db
    .select({ need: collabNeeds, club: { id: clubs.id, slug: clubs.slug, name: clubs.name } })
    .from(collabNeeds)
    .innerJoin(clubs, eq(collabNeeds.clubId, clubs.id))
    .where(
      and(
        ne(collabNeeds.clubId, clubId),
        eq(clubs.verificationStatus, 'verified'),
        or(
          profile.tags.length > 0 ? arrayOverlaps(collabNeeds.tags, profile.tags) : undefined,
          profile.custom.length > 0 ? sql`${collabNeeds.note} <> ''` : undefined
        )
      )
    )
    .orderBy(desc(collabNeeds.updatedAt))
    .limit(50);
  const out: SeekingNeedDTO[] = [];
  for (const r of rows) {
    const matched = [
      ...r.need.tags.filter((t) => profile.tags.includes(t)).map(collabTagLabel),
      ...matchCustomOffers(profile.custom, r.need.note),
    ];
    if (matched.length === 0) continue;
    const target = await getTargetInfo(r.need.targetType, r.need.targetId);
    if (!target || target.ended) continue;
    out.push({
      need_id: r.need.id,
      club: r.club,
      target: { type: target.type, id: target.id, title: target.title, url: target.url },
      matched,
    });
    if (out.length >= limit) break;
  }
  return out;
}

// ── 共同社員（SRS-COL-040–043）───────────────────────────────────────────────

export async function sharedMemberCounts(
  clubId: string,
  otherIds: string[]
): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (otherIds.length === 0) return out;
  const rows = await db.execute<{ club_id: string; n: number }>(sql`
    SELECT other.club_id, count(DISTINCT other.user_id)::int AS n
    FROM club_memberships mine
    JOIN club_memberships other ON other.user_id = mine.user_id
    WHERE mine.club_id = ${clubId}
      AND other.club_id IN (${sql.join(otherIds.map((id) => sql`${id}::uuid`), sql`, `)})
      AND mine.ended_at IS NULL AND other.ended_at IS NULL
      AND mine.role IN ('owner', 'editor', 'member')
      AND other.role IN ('owner', 'editor', 'member')
    GROUP BY other.club_id
  `);
  for (const r of rows) out.set(r.club_id, Number(r.n));
  return out;
}

/** Only members who opted in to intro requests are named (SRS-COL-041). */
export async function sharedMembers(clubId: string, otherId: string) {
  const rows = await db.execute<{ user_id: string; display_name: string; allow: boolean }>(sql`
    SELECT DISTINCT u.id AS user_id, u.display_name, u.allow_intro_requests AS allow
    FROM club_memberships mine
    JOIN club_memberships other ON other.user_id = mine.user_id
    JOIN users u ON u.id = mine.user_id
    WHERE mine.club_id = ${clubId} AND other.club_id = ${otherId}
      AND mine.ended_at IS NULL AND other.ended_at IS NULL
      AND mine.role IN ('owner', 'editor', 'member')
      AND other.role IN ('owner', 'editor', 'member')
  `);
  return {
    count: rows.length,
    named: rows.filter((r) => r.allow).map((r) => ({ user_id: r.user_id, display_name: r.display_name })),
  };
}

export async function createIntroRequest(params: {
  user: { id: string; displayName: string };
  fromClubId: string;
  toClubId: string;
  memberUserId: string;
  note: string;
}) {
  if (params.memberUserId === params.user.id) {
    throw new AppError(400, 'INTRO_SELF', '不能請自己引介。');
  }
  const shared = await sharedMembers(params.fromClubId, params.toClubId);
  if (!shared.named.some((m) => m.user_id === params.memberUserId)) {
    throw new AppError(404, 'INTRO_MEMBER_NOT_FOUND', '找不到這位共同社員，或對方沒有開放被請求引介。');
  }
  const since = new Date(Date.now() - 7 * DAY_MS);
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(collabIntroRequests)
    .where(
      and(
        eq(collabIntroRequests.requesterUserId, params.user.id),
        gte(collabIntroRequests.createdAt, since)
      )
    );
  if (Number(row?.n ?? 0) >= COLLAB_LIMITS.introRequestsPerWeek) {
    throw new AppError(429, 'RATE_LIMITED', '這週已經請人引介 3 次了，下週再試。');
  }
  await db.insert(collabIntroRequests).values({
    requesterUserId: params.user.id,
    fromClubId: params.fromClubId,
    toClubId: params.toClubId,
    memberUserId: params.memberUserId,
    note: params.note,
  });
  const rows = await db
    .select({ id: clubs.id, slug: clubs.slug, name: clubs.name })
    .from(clubs)
    .where(inArray(clubs.id, [params.fromClubId, params.toClubId]));
  const from = rows.find((r) => r.id === params.fromClubId);
  const to = rows.find((r) => r.id === params.toClubId);
  await notify(
    [params.memberUserId],
    'collab_intro_request',
    `${params.user.displayName} 想請你幫忙引介 ${to?.name ?? ''}`,
    `${from?.name ?? ''} 想和 ${to?.name ?? ''} 合作：「${params.note}」。你可以把這則訊息轉給 ${to?.name ?? '對方'} 的幹部，不方便也沒關係。`,
    `/clubs/${to?.slug ?? ''}`
  );
}

// ── P2 候選社團（SRS-COL-012–015）────────────────────────────────────────────

export interface CandidateDTO {
  club: { id: string; slug: string; name: string; university_short_name: string };
  matched_tags: string[];
  reasons: string[];
  shared_member_count: number;
}

export async function findCandidates(params: {
  clubId: string;
  tags: string[];
  /** The need's note; matched against clubs' self-written offers. */
  note?: string;
  day: string | null;
}): Promise<CandidateDTO[]> {
  const note = params.note?.trim() ?? '';
  if (params.tags.length === 0 && !note) return [];
  const [self] = await db
    .select({ universityId: clubs.universityId })
    .from(clubs)
    .where(eq(clubs.id, params.clubId))
    .limit(1);
  if (!self) return [];

  const rows = await db
    .select({
      profile: clubCollabProfiles,
      club: { id: clubs.id, slug: clubs.slug, name: clubs.name, universityId: clubs.universityId },
      uniShort: universities.shortName,
    })
    .from(clubCollabProfiles)
    .innerJoin(clubs, eq(clubCollabProfiles.clubId, clubs.id))
    .innerJoin(universities, eq(clubs.universityId, universities.id))
    .where(
      and(
        eq(clubCollabProfiles.isOpen, true),
        eq(clubs.verificationStatus, 'verified'),
        ne(clubs.id, params.clubId),
        or(
          params.tags.length > 0 ? arrayOverlaps(clubCollabProfiles.offerTags, params.tags) : undefined,
          note ? sql`cardinality(${clubCollabProfiles.offerCustom}) > 0` : undefined
        )
      )
    )
    .limit(300);

  const day = params.day ?? taipeiDay();
  const eligible = rows.filter((r) =>
    isPeriodCovering(r.profile.availableFrom, r.profile.availableUntil, day)
  );
  if (eligible.length === 0) return [];
  const ids = eligible.map((r) => r.club.id);

  const [shared, relations, recent] = await Promise.all([
    sharedMemberCounts(params.clubId, ids),
    db
      .select({ a: clubRelations.clubAId, b: clubRelations.clubBId })
      .from(clubRelations)
      .where(
        or(
          and(eq(clubRelations.clubAId, params.clubId), inArray(clubRelations.clubBId, ids)),
          and(eq(clubRelations.clubBId, params.clubId), inArray(clubRelations.clubAId, ids))
        )
      ),
    db.execute<{ club_id: string; headline: string }>(sql`
      SELECT DISTINCT ON (club_id) club_id, headline
      FROM posts
      WHERE status = 'published'
        AND club_id IN (${sql.join(ids.map((id) => sql`${id}::uuid`), sql`, `)})
        AND published_at > now() - INTERVAL '60 days'
      ORDER BY club_id, published_at DESC
    `),
  ]);
  const related = new Set(relations.map((r) => (r.a === params.clubId ? r.b : r.a)));
  const recentMap = new Map(recent.map((r) => [r.club_id, r.headline]));

  const ranked: RankedCandidate[] = rankCandidates(
    params.tags,
    eligible.map((r) => ({
      clubId: r.club.id,
      offerTags: r.profile.offerTags,
      customHits: matchCustomOffers(r.profile.offerCustom, note),
      sharedMembers: shared.get(r.club.id) ?? 0,
      collabBefore: related.has(r.club.id),
      sameSchool: r.club.universityId === self.universityId,
      recentWorkTitle: recentMap.get(r.club.id) ?? null,
    }))
  );
  const byId = new Map(eligible.map((r) => [r.club.id, r]));
  return ranked.map((c) => {
    const r = byId.get(c.clubId)!;
    return {
      club: { id: r.club.id, slug: r.club.slug, name: r.club.name, university_short_name: r.uniShort },
      matched_tags: c.matchedTags,
      reasons: c.reasons,
      shared_member_count: c.sharedMembers,
    };
  });
}

export async function assertTargetOwnedBy(
  type: CollabTargetType,
  id: string,
  clubId: string
): Promise<TargetInfo> {
  const target = await getTargetInfo(type, id);
  if (!target || target.clubId !== clubId) {
    throw new AppError(404, 'COLLAB_TARGET_NOT_FOUND', '找不到這場活動或共作，或它不是你們社團發起的。');
  }
  return target;
}

export async function getNeed(type: CollabTargetType, id: string) {
  const [need] = await db
    .select()
    .from(collabNeeds)
    .where(and(eq(collabNeeds.targetType, type), eq(collabNeeds.targetId, id)))
    .limit(1);
  return need ?? null;
}

export async function saveNeed(params: {
  clubId: string;
  userId: string;
  targetType: CollabTargetType;
  targetId: string;
  tags: string[];
  note: string;
}) {
  const target = await assertTargetOwnedBy(params.targetType, params.targetId, params.clubId);
  const tags = Array.from(new Set(params.tags));
  const [need] = await db
    .insert(collabNeeds)
    .values({
      clubId: params.clubId,
      targetType: params.targetType,
      targetId: params.targetId,
      tags,
      note: params.note,
      createdBy: params.userId,
    })
    .onConflictDoUpdate({
      target: [collabNeeds.targetType, collabNeeds.targetId],
      set: { tags, note: params.note, updatedAt: new Date() },
    })
    .returning();

  const candidates = await findCandidates({ clubId: params.clubId, tags, note: params.note, day: target.day });
  await db
    .update(collabNeeds)
    .set(
      candidates.length === 0 && tags.length > 0
        ? { waitingSince: new Date(), waitingNotifiedAt: null }
        : { waitingSince: null }
    )
    .where(eq(collabNeeds.id, need.id));

  if (tags.length > 0) await maybeActivePush(need, target);
  return { need, candidates, target };
}

// ── P4 主動推播（SRS-COL-070–074）────────────────────────────────────────────

export async function pushNetworkStatus() {
  const [row] = await db
    .select({
      open: sql<number>`count(*)::int`,
      schools: sql<number>`count(DISTINCT ${clubs.universityId})::int`,
    })
    .from(clubCollabProfiles)
    .innerJoin(clubs, eq(clubCollabProfiles.clubId, clubs.id))
    .where(and(eq(clubCollabProfiles.isOpen, true), eq(clubs.verificationStatus, 'verified')));
  const flagEnabled = await getFlag(FLAG_COLLAB_PUSH);
  const openProfiles = Number(row?.open ?? 0);
  const schools = Number(row?.schools ?? 0);
  const [best] = await db.execute<{ n: number }>(sql`
    SELECT count(*)::int AS n
    FROM club_collab_profiles p
    JOIN clubs c ON c.id = p.club_id
    CROSS JOIN LATERAL unnest(c.domain_ids) AS d(id)
    WHERE p.is_open AND c.verification_status = 'verified'
    GROUP BY d.id ORDER BY n DESC LIMIT 1
  `);
  return {
    flagEnabled,
    openProfiles,
    schools,
    /** True once at least one field has enough open cards; pushes then run in those fields only. */
    ready: isPushNetworkReady({ flagEnabled, domainOpenProfiles: Number(best?.n ?? 0) }),
  };
}

/** Open, verified cards in clubs sharing any of these fields. */
async function domainOpenProfiles(domainIds: string[]): Promise<number> {
  if (domainIds.length === 0) return 0;
  const [row] = await db.execute<{ n: number }>(sql`
    SELECT count(*)::int AS n
    FROM club_collab_profiles p
    JOIN clubs c ON c.id = p.club_id
    WHERE p.is_open AND c.verification_status = 'verified'
      AND c.domain_ids && ${sql`ARRAY[${sql.join(domainIds.map((id) => sql`${id}::uuid`), sql`, `)}]`}
  `);
  return Number(row?.n ?? 0);
}

/**
 * Only fires for a concrete need that matches another club's offer (SRS-COL-071).
 * No model is used: ranking and reasons come from rankCandidates (SRS-COL-074).
 */
async function maybeActivePush(need: typeof collabNeeds.$inferSelect, target: TargetInfo) {
  if (target.ended || !(await getFlag(FLAG_COLLAB_PUSH))) return;
  const ready = isPushNetworkReady({
    flagEnabled: true,
    domainOpenProfiles: await domainOpenProfiles(target.domainIds),
  });
  if (!ready) return;
  const candidates = await findCandidates({ clubId: need.clubId, tags: need.tags, note: need.note, day: target.day });
  const since = new Date(Date.now() - 7 * DAY_MS);
  const [fromClub] = await db
    .select({ name: clubs.name })
    .from(clubs)
    .where(eq(clubs.id, need.clubId))
    .limit(1);
  for (const c of candidates) {
    const [profile] = await db
      .select({ pushEnabled: clubCollabProfiles.pushEnabled })
      .from(clubCollabProfiles)
      .where(eq(clubCollabProfiles.clubId, c.club.id))
      .limit(1);
    if (!profile?.pushEnabled) continue;
    const [recent] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(collabPushLog)
      .where(and(eq(collabPushLog.toClubId, c.club.id), gte(collabPushLog.createdAt, since)));
    if (!canReceivePush(Number(recent?.n ?? 0))) continue;
    const reason = `${fromClub?.name ?? '一個社團'} 的「${target.title}」需要${collabTagLabels(c.matched_tags)}，和你們名片上能提供的相符。`;
    const inserted = await db
      .insert(collabPushLog)
      .values({
        toClubId: c.club.id,
        needId: need.id,
        reason,
        linkUrl: target.url,
        expiresAt: new Date(Date.now() + COLLAB_LIMITS.pushTtlDays * DAY_MS),
      })
      .onConflictDoNothing()
      .returning({ id: collabPushLog.id });
    if (inserted.length === 0) continue;
    await notify(
      await officerUserIds(db, c.club.id),
      'collab_push',
      '有社團在找你們能提供的',
      `${reason}（7 天內有效）`,
      target.url
    );
  }
}

// ── P2 徵集推播（SRS-COL-020–023）────────────────────────────────────────────

export async function openCallTargets(params: {
  clubId: string;
  targetType: CollabTargetType;
  targetId: string;
}) {
  const target = await assertTargetOwnedBy(params.targetType, params.targetId, params.clubId);
  const [self] = await db
    .select({ universityId: clubs.universityId, domainIds: clubs.domainIds })
    .from(clubs)
    .where(eq(clubs.id, params.clubId))
    .limit(1);
  const domainIds = Array.from(new Set([...(self?.domainIds ?? []), ...target.domainIds]));
  if (!self || domainIds.length === 0) return { target, clubs: [] };

  const already = await db
    .select({ toClubId: collabProposals.toClubId })
    .from(collabProposals)
    .where(
      and(
        eq(collabProposals.kind, 'open_call'),
        eq(collabProposals.refType, params.targetType),
        eq(collabProposals.refId, params.targetId)
      )
    );
  const invited = new Set(already.map((a) => a.toClubId));

  const rows = await db
    .select({ id: clubs.id, slug: clubs.slug, name: clubs.name, uniShort: universities.shortName })
    .from(clubCollabProfiles)
    .innerJoin(clubs, eq(clubCollabProfiles.clubId, clubs.id))
    .innerJoin(universities, eq(clubs.universityId, universities.id))
    .where(
      and(
        eq(clubCollabProfiles.isOpen, true),
        eq(clubs.verificationStatus, 'verified'),
        ne(clubs.universityId, self.universityId),
        arrayOverlaps(clubs.domainIds, domainIds)
      )
    )
    .orderBy(universities.shortName, clubs.name)
    .limit(200);

  return {
    target,
    clubs: rows.map((r) => ({
      club: { id: r.id, slug: r.slug, name: r.name, university_short_name: r.uniShort },
      already_invited: invited.has(r.id),
    })),
  };
}

export async function sendOpenCalls(params: {
  clubId: string;
  userId: string;
  targetType: CollabTargetType;
  targetId: string;
  toClubIds: string[];
}) {
  const { target, clubs: allowed } = await openCallTargets(params);
  const allowedIds = new Set(allowed.filter((c) => !c.already_invited).map((c) => c.club.id));
  const toIds = Array.from(new Set(params.toClubIds)).filter((id) => allowedIds.has(id));
  if (toIds.length === 0) {
    throw new AppError(400, 'OPEN_CALL_EMPTY', '沒有可以邀請的社團，可能都已經邀請過了。');
  }
  if (toIds.length > COLLAB_LIMITS.openCallBatchSize) {
    throw new AppError(400, 'OPEN_CALL_TOO_MANY', `一次最多邀請 ${COLLAB_LIMITS.openCallBatchSize} 個社團。`);
  }
  const since = new Date(Date.now() - 7 * DAY_MS);
  const [row] = await db
    .select({ n: sql<number>`count(DISTINCT ${collabProposals.batchId})::int` })
    .from(collabProposals)
    .where(
      and(
        eq(collabProposals.fromClubId, params.clubId),
        eq(collabProposals.kind, 'open_call'),
        gte(collabProposals.createdAt, since)
      )
    );
  if (Number(row?.n ?? 0) >= COLLAB_LIMITS.openCallBatchesPerWeek) {
    throw new AppError(429, 'RATE_LIMITED', '這週已經送出 3 批徵集邀請了，下週再試。');
  }

  const batchId = randomUUID();
  const [fromClub] = await db
    .select({ name: clubs.name, slug: clubs.slug })
    .from(clubs)
    .where(eq(clubs.id, params.clubId))
    .limit(1);
  const need = await getNeed(params.targetType, params.targetId);
  await db.insert(collabProposals).values(
    toIds.map((toClubId) => ({
      fromClubId: params.clubId,
      toClubId,
      kind: 'open_call' as const,
      batchId,
      what: target.title.slice(0, COLLAB_LIMITS.proposalWhat),
      needTags: need?.tags ?? [],
      refType: params.targetType,
      refId: params.targetId,
      sentBy: params.userId,
      expiresAt: new Date(Date.now() + COLLAB_LIMITS.proposalTtlDays * DAY_MS),
    }))
  );

  const toClubs = await db
    .select({ id: clubs.id, slug: clubs.slug })
    .from(clubs)
    .where(inArray(clubs.id, toIds));
  for (const c of toClubs) {
    await notify(
      await officerUserIds(db, c.id),
      'collab_open_call',
      `${fromClub?.name ?? '同領域社團'} 邀請你們參加「${target.title}」`,
      '同領域的他校社團在徵集一起參加的社團。有興趣就按「我們想參加」，雙方社團頁都會出現這場合作。',
      manageCollabUrl(c.slug)
    );
  }
  return { sent: toIds.length };
}

// ── P3 合作提案（SRS-COL-030–036）────────────────────────────────────────────

export async function createProposal(params: {
  fromClubId: string;
  toClubId: string;
  userId: string;
  what: string;
  needTags: string[];
  plannedPeriod: string | null;
  refType: CollabTargetType | null;
  refId: string | null;
}) {
  if (params.fromClubId === params.toClubId) {
    throw new AppError(400, 'PROPOSAL_SELF', '不能對自己的社團提出合作。');
  }
  const [toClub] = await db
    .select({ id: clubs.id, slug: clubs.slug, name: clubs.name, status: clubs.verificationStatus })
    .from(clubs)
    .where(eq(clubs.id, params.toClubId))
    .limit(1);
  if (!toClub || toClub.status !== 'verified') {
    throw new AppError(404, 'PARTNER_CLUB_NOT_FOUND', '找不到這個已認證的社團。');
  }
  if (params.refType && params.refId) {
    await assertTargetOwnedBy(params.refType, params.refId, params.fromClubId);
  }

  const weekAgo = new Date(Date.now() - 7 * DAY_MS);
  const sentThisWeek = await countSince(
    collabProposals,
    and(
      eq(collabProposals.fromClubId, params.fromClubId),
      eq(collabProposals.kind, 'proposal'),
      gte(collabProposals.createdAt, weekAgo)
    )
  );
  if (sentThisWeek >= COLLAB_LIMITS.proposalsPerWeek) {
    throw new AppError(429, 'RATE_LIMITED', '這週已經送出 5 則合作提案了，下週再試。');
  }
  const monthAgo = new Date(Date.now() - 30 * DAY_MS);
  const pendingToSame = await countSince(
    collabProposals,
    and(
      eq(collabProposals.fromClubId, params.fromClubId),
      eq(collabProposals.toClubId, params.toClubId),
      eq(collabProposals.kind, 'proposal'),
      eq(collabProposals.status, 'pending'),
      gte(collabProposals.createdAt, monthAgo)
    )
  );
  if (pendingToSame > 0) {
    throw new AppError(429, 'RATE_LIMITED', `你們給 ${toClub.name} 的提案還在等回覆，先等對方回覆或過期再送。`);
  }

  const [created] = await db
    .insert(collabProposals)
    .values({
      fromClubId: params.fromClubId,
      toClubId: params.toClubId,
      kind: 'proposal',
      what: params.what,
      needTags: Array.from(new Set(params.needTags)),
      plannedPeriod: params.plannedPeriod,
      refType: params.refType,
      refId: params.refId,
      sentBy: params.userId,
      expiresAt: new Date(Date.now() + COLLAB_LIMITS.proposalTtlDays * DAY_MS),
    })
    .returning();

  const [fromClub] = await db
    .select({ name: clubs.name })
    .from(clubs)
    .where(eq(clubs.id, params.fromClubId))
    .limit(1);
  await notify(
    await officerUserIds(db, params.toClubId),
    'collab_proposal',
    `${fromClub?.name ?? '一個社團'} 想和你們合作`,
    `「${params.what.slice(0, 60)}」需要你們：${collabTagLabels(params.needTags)}。14 天內回覆即可。`,
    manageCollabUrl(toClub.slug)
  );
  return created;
}

/** Upserts club_relations and marks interested proposals between the two clubs as realized. */
export async function recordCollaboration(
  tx: TxOrDb,
  params: { clubX: string; clubY: string; targetType: string; targetId: string }
) {
  const { a, b } = relationPair(params.clubX, params.clubY);
  const now = new Date();
  await tx
    .insert(clubRelations)
    .values({
      clubAId: a,
      clubBId: b,
      collabCount: 1,
      lastCollabAt: now,
      lastTargetType: params.targetType,
      lastTargetId: params.targetId,
    })
    .onConflictDoUpdate({
      target: [clubRelations.clubAId, clubRelations.clubBId],
      set: {
        collabCount: sql`${clubRelations.collabCount} + 1`,
        lastCollabAt: now,
        lastTargetType: params.targetType,
        lastTargetId: params.targetId,
      },
    });
  await tx
    .update(collabProposals)
    .set({ status: 'realized' })
    .where(
      and(
        inArray(collabProposals.status, ['interested', 'pending']),
        or(
          and(eq(collabProposals.fromClubId, params.clubX), eq(collabProposals.toClubId, params.clubY)),
          and(eq(collabProposals.fromClubId, params.clubY), eq(collabProposals.toClubId, params.clubX))
        ),
        // pending ones are only closed when they point at this exact target
        or(
          eq(collabProposals.status, 'interested'),
          and(eq(collabProposals.refType, params.targetType as CollabTargetType), eq(collabProposals.refId, params.targetId))
        )
      )
    );
}

export async function respondProposal(params: {
  proposalId: string;
  userId: string;
  action: 'interested' | 'declined' | 'withdraw' | 'restore';
}) {
  const [p] = await db
    .select()
    .from(collabProposals)
    .where(eq(collabProposals.id, params.proposalId))
    .limit(1);
  if (!p) throw new AppError(404, 'PROPOSAL_NOT_FOUND', '找不到這則合作提案。');

  const actingClub = params.action === 'withdraw' || params.action === 'restore' ? p.fromClubId : p.toClubId;
  if (!(await isActiveOfficer(params.userId, actingClub))) {
    throw new AppError(403, 'CLUB_OFFICER_REQUIRED', '僅限此社團現任幹部或社長執行此操作。');
  }

  if (params.action === 'withdraw') {
    if (p.status !== 'pending') throw new AppError(409, 'PROPOSAL_NOT_PENDING', '這則提案已經有結果，不能撤回。');
    await db.update(collabProposals).set({ status: 'withdrawn' }).where(eq(collabProposals.id, p.id));
    return { status: 'withdrawn' as const };
  }
  if (params.action === 'restore') {
    if (p.status !== 'withdrawn' || p.expiresAt < new Date()) {
      throw new AppError(409, 'PROPOSAL_NOT_RESTORABLE', '這則提案已經無法復原。');
    }
    await db.update(collabProposals).set({ status: 'pending' }).where(eq(collabProposals.id, p.id));
    return { status: 'pending' as const };
  }

  if (p.status !== 'pending') throw new AppError(409, 'PROPOSAL_NOT_PENDING', '這則提案已經回覆過或已過期。');
  if (p.expiresAt < new Date()) {
    await db.update(collabProposals).set({ status: 'expired' }).where(eq(collabProposals.id, p.id));
    throw new AppError(409, 'PROPOSAL_EXPIRED', '這則提案已過期。');
  }

  const rows = await db
    .select({ id: clubs.id, slug: clubs.slug, name: clubs.name })
    .from(clubs)
    .where(inArray(clubs.id, [p.fromClubId, p.toClubId]));
  const from = rows.find((r) => r.id === p.fromClubId)!;
  const to = rows.find((r) => r.id === p.toClubId)!;

  if (params.action === 'declined') {
    await db
      .update(collabProposals)
      .set({ status: 'declined', respondedBy: params.userId, respondedAt: new Date() })
      .where(eq(collabProposals.id, p.id));
    if (p.kind === 'proposal') {
      await notify(
        await officerUserIds(db, p.fromClubId),
        'collab_proposal_declined',
        `${to.name} 現在不方便合作`,
        '對方這次排不開，不代表以後不行。可以看看其他能提供的社團。',
        manageCollabUrl(from.slug)
      );
    }
    return { status: 'declined' as const };
  }

  // interested
  if (p.kind === 'open_call' && p.refType && p.refId) {
    // SRS-COL-023: joining an open call co-signs the jam/event right away.
    await db.transaction(async (tx) => {
      await tx
        .insert(coClubLinks)
        .values({
          targetType: p.refType!,
          targetId: p.refId!,
          hostClubId: p.fromClubId,
          partnerClubId: p.toClubId,
          status: 'accepted',
          invitedBy: p.sentBy,
          respondedBy: params.userId,
          respondedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [coClubLinks.targetType, coClubLinks.targetId, coClubLinks.partnerClubId],
          set: { status: 'accepted', respondedBy: params.userId, respondedAt: new Date() },
        });
      await tx
        .update(collabProposals)
        .set({ status: 'realized', respondedBy: params.userId, respondedAt: new Date() })
        .where(eq(collabProposals.id, p.id));
      await recordCollaboration(tx, {
        clubX: p.fromClubId,
        clubY: p.toClubId,
        targetType: p.refType!,
        targetId: p.refId!,
      });
    });
    await notify(
      await officerUserIds(db, p.fromClubId),
      'collab_open_call_joined',
      `${to.name} 要參加「${p.what}」`,
      `${to.name} 接受了徵集，這場合作已經出現在雙方社團頁。`,
      manageCollabUrl(from.slug)
    );
    return { status: 'realized' as const };
  }

  await db
    .update(collabProposals)
    .set({ status: 'interested', respondedBy: params.userId, respondedAt: new Date() })
    .where(eq(collabProposals.id, p.id));
  await notify(
    await officerUserIds(db, p.fromClubId),
    'collab_proposal_interested',
    `${to.name} 對你們的提案有興趣`,
    '雙方的社團聯絡方式已經打開，到後台「合作」看對方怎麼聯絡。',
    manageCollabUrl(from.slug)
  );
  return { status: 'interested' as const };
}

export interface ProposalDTO {
  id: string;
  direction: 'incoming' | 'outgoing';
  kind: 'proposal' | 'open_call';
  status: string;
  what: string;
  need_tags: string[];
  planned_period: string | null;
  ref: { type: string; title: string; url: string } | null;
  other_club: { id: string; slug: string; name: string; university_short_name: string };
  // SRS-COL-033: only club-level public contact links, never personal email/phone.
  other_contacts: ExternalLink[] | null;
  shared_member_count: number;
  shared_members_named: { user_id: string; display_name: string }[];
  created_at: string;
  expires_at: string;
}

export async function listInbox(clubId: string) {
  await runCollabSweeps();
  const rows = await db
    .select()
    .from(collabProposals)
    .where(
      and(
        or(eq(collabProposals.fromClubId, clubId), eq(collabProposals.toClubId, clubId)),
        ne(collabProposals.status, 'removed_by_admin')
      )
    )
    .orderBy(desc(collabProposals.createdAt))
    .limit(80);

  const otherIds = Array.from(
    new Set(rows.map((r) => (r.fromClubId === clubId ? r.toClubId : r.fromClubId)))
  );
  const clubRows = otherIds.length
    ? await db
        .select({
          id: clubs.id,
          slug: clubs.slug,
          name: clubs.name,
          links: clubs.externalLinks,
          uniShort: universities.shortName,
        })
        .from(clubs)
        .innerJoin(universities, eq(clubs.universityId, universities.id))
        .where(inArray(clubs.id, otherIds))
    : [];
  const clubMap = new Map(clubRows.map((c) => [c.id, c]));
  const sharedCounts = await sharedMemberCounts(clubId, otherIds);

  const refCache = new Map<string, TargetInfo | null>();
  async function ref(type: string | null, id: string | null) {
    if (!type || !id) return null;
    const key = `${type}:${id}`;
    if (!refCache.has(key)) refCache.set(key, await getTargetInfo(type as CollabTargetType, id));
    const t = refCache.get(key);
    return t ? { type, title: t.title, url: t.url } : null;
  }

  const proposals: ProposalDTO[] = [];
  for (const r of rows) {
    const otherId = r.fromClubId === clubId ? r.toClubId : r.fromClubId;
    const other = clubMap.get(otherId);
    if (!other) continue;
    const contactsOpen = r.status === 'interested' || r.status === 'realized';
    const named =
      r.status === 'pending' && r.fromClubId === clubId
        ? (await sharedMembers(clubId, otherId)).named
        : [];
    proposals.push({
      id: r.id,
      direction: r.fromClubId === clubId ? 'outgoing' : 'incoming',
      kind: r.kind,
      status: r.status,
      what: r.what,
      need_tags: r.needTags,
      planned_period: r.plannedPeriod,
      ref: await ref(r.refType, r.refId),
      other_club: {
        id: other.id,
        slug: other.slug,
        name: other.name,
        university_short_name: other.uniShort,
      },
      other_contacts: contactsOpen ? other.links : null,
      shared_member_count: sharedCounts.get(otherId) ?? 0,
      shared_members_named: named,
      created_at: r.createdAt.toISOString(),
      expires_at: r.expiresAt.toISOString(),
    });
  }

  const pushes = await db
    .select()
    .from(collabPushLog)
    .where(and(eq(collabPushLog.toClubId, clubId), gt(collabPushLog.expiresAt, new Date())))
    .orderBy(desc(collabPushLog.createdAt))
    .limit(10);

  return {
    proposals,
    cases: await listCases({ limit: 20, clubId, includeHidden: true }),
    pushes: pushes.map((p) => ({
      id: p.id,
      reason: p.reason,
      link_url: p.linkUrl,
      expires_at: p.expiresAt.toISOString(),
    })),
  };
}

// ── P4 合作過的社團（SRS-COL-060–063）────────────────────────────────────────

export async function listRelations(clubId: string) {
  const rows = await db
    .select()
    .from(clubRelations)
    .where(or(eq(clubRelations.clubAId, clubId), eq(clubRelations.clubBId, clubId)))
    .orderBy(desc(clubRelations.lastCollabAt));
  const otherIds = rows.map((r) => (r.clubAId === clubId ? r.clubBId : r.clubAId));
  const clubRows = otherIds.length
    ? await db
        .select({ id: clubs.id, slug: clubs.slug, name: clubs.name, uniShort: universities.shortName })
        .from(clubs)
        .innerJoin(universities, eq(clubs.universityId, universities.id))
        .where(inArray(clubs.id, otherIds))
    : [];
  const map = new Map(clubRows.map((c) => [c.id, c]));
  const out = [];
  for (const r of rows) {
    const selfIsA = r.clubAId === clubId;
    const other = map.get(selfIsA ? r.clubBId : r.clubAId);
    if (!other) continue;
    const last =
      r.lastTargetType && r.lastTargetId
        ? r.lastTargetType === 'event' || r.lastTargetType === 'together_jam'
          ? await getTargetInfo(r.lastTargetType, r.lastTargetId)
          : null
        : null;
    out.push({
      other_club: { id: other.id, slug: other.slug, name: other.name, university_short_name: other.uniShort },
      // SRS-COL-063: count only leaves this endpoint, which is officer-only.
      collab_count: r.collabCount,
      last_collab_at: r.lastCollabAt?.toISOString() ?? null,
      last_target: last
        ? { type: r.lastTargetType, title: last.title, url: last.url }
        : r.lastTargetType
          ? { type: r.lastTargetType, title: COLLAB_TARGET_LABELS[r.lastTargetType] ?? '合作', url: null }
          : null,
      my_contact_role: selfIsA ? r.contactRoleA : r.contactRoleB,
      their_contact_role: selfIsA ? r.contactRoleB : r.contactRoleA,
    });
  }
  return out;
}

export async function setRelationContactRole(params: {
  clubId: string;
  otherClubId: string;
  role: string;
}) {
  const { a, b, selfIsA } = relationPair(params.clubId, params.otherClubId);
  const updated = await db
    .update(clubRelations)
    .set(selfIsA ? { contactRoleA: params.role || null } : { contactRoleB: params.role || null })
    .where(and(eq(clubRelations.clubAId, a), eq(clubRelations.clubBId, b)))
    .returning({ a: clubRelations.clubAId });
  if (updated.length === 0) throw new AppError(404, 'RELATION_NOT_FOUND', '你們還沒有和這個社團合作過。');
}

// ── P3 合作案例（SRS-COL-050–053）與 P5 回顧（SRS-COL-080–081）─────────────────

export interface CollabCaseDTO {
  id: string;
  host: { id: string; slug: string; name: string; university_short_name: string };
  partner: { id: string; slug: string; name: string; university_short_name: string };
  target_type: string;
  title: string;
  url: string;
  format: string;
  tags: string[];
  ended_at: string;
  can_hide_until: string;
  reviews: { club_id: string; body: string }[] | null;
  review_pending_for: string[];
  hidden: boolean;
}

export async function listCases(params: {
  limit: number;
  includeHidden?: boolean;
  onlyUninvited?: boolean;
  clubId?: string;
}): Promise<CollabCaseDTO[]> {
  const conds = [
    eq(coClubLinks.status, 'accepted'),
    inArray(coClubLinks.targetType, ['event', 'together_jam']),
  ];
  if (!params.includeHidden) conds.push(isNull(coClubLinks.caseHiddenAt));
  if (params.onlyUninvited) conds.push(isNull(coClubLinks.reviewInvitedAt));
  if (params.clubId) {
    conds.push(or(eq(coClubLinks.hostClubId, params.clubId), eq(coClubLinks.partnerClubId, params.clubId))!);
  }
  const links = await db
    .select()
    .from(coClubLinks)
    .where(and(...conds))
    .orderBy(desc(coClubLinks.respondedAt))
    .limit(150);
  if (links.length === 0) return [];

  const clubIds = Array.from(new Set(links.flatMap((l) => [l.hostClubId, l.partnerClubId])));
  const clubRows = await db
    .select({ id: clubs.id, slug: clubs.slug, name: clubs.name, uniShort: universities.shortName })
    .from(clubs)
    .innerJoin(universities, eq(clubs.universityId, universities.id))
    .where(inArray(clubs.id, clubIds));
  const clubMap = new Map(
    clubRows.map((c) => [c.id, { id: c.id, slug: c.slug, name: c.name, university_short_name: c.uniShort }])
  );

  const reviewsFlag = await getFlag(FLAG_COLLAB_REVIEWS);
  const out: CollabCaseDTO[] = [];
  for (const l of links) {
    if (out.length >= params.limit) break;
    const target = await getTargetInfo(l.targetType as CollabTargetType, l.targetId);
    if (!target || !target.ended || !target.endedAt) continue;
    const host = clubMap.get(l.hostClubId);
    const partner = clubMap.get(l.partnerClubId);
    if (!host || !partner) continue;
    const need = await getNeed(target.type, target.id);
    let format = '聯合活動';
    if (target.type === 'together_jam') {
      const [jam] = await db
        .select({ f: togetherJams.collabFormat })
        .from(togetherJams)
        .where(eq(togetherJams.id, target.id))
        .limit(1);
      format = jam?.f || '跨校共作';
    }
    let reviews: CollabCaseDTO['reviews'] = null;
    let pending: string[] = [];
    if (reviewsFlag) {
      const rows = await db.select().from(collabReviews).where(eq(collabReviews.linkId, l.id));
      pending = [host.id, partner.id].filter((id) => !rows.some((r) => r.clubId === id));
      reviews = areReviewsPublic({ reviewCount: rows.length, endedAt: target.endedAt })
        ? rows.map((r) => ({ club_id: r.clubId, body: r.body }))
        : [];
    }
    out.push({
      id: l.id,
      host,
      partner,
      target_type: target.type,
      title: target.title,
      url: target.url,
      format,
      tags: need?.tags ?? [],
      ended_at: target.endedAt.toISOString(),
      can_hide_until: new Date(target.endedAt.getTime() + COLLAB_LIMITS.caseHideDays * DAY_MS).toISOString(),
      reviews,
      review_pending_for: pending,
      hidden: Boolean(l.caseHiddenAt),
    });
  }
  return out;
}

export async function hideCase(params: { linkId: string; userId: string }) {
  const [l] = await db.select().from(coClubLinks).where(eq(coClubLinks.id, params.linkId)).limit(1);
  if (!l || l.status !== 'accepted') throw new AppError(404, 'CASE_NOT_FOUND', '找不到這個合作案例。');
  const owners = [...(await ownerUserIds(db, l.hostClubId)), ...(await ownerUserIds(db, l.partnerClubId))];
  if (!owners.includes(params.userId)) {
    throw new AppError(403, 'CLUB_OWNER_REQUIRED', '只有合作雙方的社長可以選擇不公開。');
  }
  const target = await getTargetInfo(l.targetType as CollabTargetType, l.targetId);
  if (target?.endedAt && Date.now() - target.endedAt.getTime() > COLLAB_LIMITS.caseHideDays * DAY_MS) {
    throw new AppError(409, 'CASE_HIDE_WINDOW_PASSED', '活動結束超過 7 天，已經不能改成不公開。如需下架請用檢舉。');
  }
  await db.update(coClubLinks).set({ caseHiddenAt: new Date() }).where(eq(coClubLinks.id, l.id));
}

export async function submitReview(params: {
  linkId: string;
  clubId: string;
  userId: string;
  body: string;
}) {
  if (!(await getFlag(FLAG_COLLAB_REVIEWS))) {
    throw new AppError(404, 'FEATURE_OFF', '合作回顧尚未開放。');
  }
  const [l] = await db.select().from(coClubLinks).where(eq(coClubLinks.id, params.linkId)).limit(1);
  if (!l || l.status !== 'accepted' || ![l.hostClubId, l.partnerClubId].includes(params.clubId)) {
    throw new AppError(404, 'CASE_NOT_FOUND', '找不到這個合作案例。');
  }
  await db
    .insert(collabReviews)
    .values({ linkId: l.id, clubId: params.clubId, authorUserId: params.userId, body: params.body })
    .onConflictDoUpdate({
      target: [collabReviews.linkId, collabReviews.clubId],
      set: { body: params.body, authorUserId: params.userId, createdAt: new Date() },
    });
}

/** Accepted co-signed partnerships for a club page (no counts, SRS-TOG-003 / COL-023). */
export async function clubPartnerships(clubId: string) {
  const links = await db
    .select()
    .from(coClubLinks)
    .where(
      and(
        eq(coClubLinks.status, 'accepted'),
        inArray(coClubLinks.targetType, ['event', 'together_jam']),
        or(eq(coClubLinks.hostClubId, clubId), eq(coClubLinks.partnerClubId, clubId))
      )
    )
    .orderBy(desc(coClubLinks.respondedAt))
    .limit(12);
  const otherIds = links.map((l) => (l.hostClubId === clubId ? l.partnerClubId : l.hostClubId));
  const clubRows = otherIds.length
    ? await db
        .select({ id: clubs.id, slug: clubs.slug, name: clubs.name })
        .from(clubs)
        .where(inArray(clubs.id, otherIds))
    : [];
  const map = new Map(clubRows.map((c) => [c.id, c]));
  const out = [];
  for (const l of links) {
    const target = await getTargetInfo(l.targetType as CollabTargetType, l.targetId);
    const other = map.get(l.hostClubId === clubId ? l.partnerClubId : l.hostClubId);
    if (!target || !other) continue;
    out.push({
      title: target.title,
      url: target.url,
      target_label: COLLAB_TARGET_LABELS[l.targetType] ?? '合作',
      other_club: other,
    });
  }
  return out;
}

// ── 找合作（SRS-COL-UI-02）與營運指標（§8）───────────────────────────────────

export async function browseProfiles(params: {
  viewer: { id: string; platformRole: string } | null;
  offerTag: string | null;
  seekTag: string | null;
}) {
  await runCollabSweeps();
  const viewerClubs = params.viewer ? await viewerOfficerClubs(params.viewer.id) : [];
  const isAdmin = params.viewer?.platformRole === 'platform_admin';
  const seesOfficerOnly = isAdmin || viewerClubs.length > 0;
  const conds = [eq(clubCollabProfiles.isOpen, true), eq(clubs.verificationStatus, 'verified')];
  if (!seesOfficerOnly) conds.push(eq(clubCollabProfiles.visibility, 'public'));
  if (params.offerTag) conds.push(arrayOverlaps(clubCollabProfiles.offerTags, [params.offerTag]));
  if (params.seekTag) conds.push(arrayOverlaps(clubCollabProfiles.seekTags, [params.seekTag]));

  const rows = await db
    .select({
      profile: clubCollabProfiles,
      club: { id: clubs.id, slug: clubs.slug, name: clubs.name },
      uniShort: universities.shortName,
    })
    .from(clubCollabProfiles)
    .innerJoin(clubs, eq(clubCollabProfiles.clubId, clubs.id))
    .innerJoin(universities, eq(clubs.universityId, universities.id))
    .where(and(...conds))
    .orderBy(desc(clubCollabProfiles.updatedAt))
    .limit(60);

  return {
    viewer_clubs: viewerClubs.map((c) => ({ id: c.id, slug: c.slug, name: c.name })),
    profiles: await Promise.all(
      rows.map((r) =>
          toProfileDTO(r.profile, { id: r.club.id, slug: r.club.slug, name: r.club.name, uniShort: r.uniShort })
        )
    ),
  };
}

export async function adminCollabMetrics() {
  const [verified] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(clubs)
    .where(eq(clubs.verificationStatus, 'verified'));
  const network = await pushNetworkStatus();
  const semesterStart = new Date(Date.now() - 183 * DAY_MS);
  const [proposalStats] = await db
    .select({
      sent: sql<number>`count(*) filter (where ${collabProposals.kind} = 'proposal')::int`,
      replied: sql<number>`count(*) filter (where ${collabProposals.kind} = 'proposal' and ${collabProposals.respondedAt} is not null and ${collabProposals.respondedAt} <= ${collabProposals.createdAt} + interval '14 days')::int`,
      realized: sql<number>`count(*) filter (where ${collabProposals.status} = 'realized')::int`,
      medianDays: sql<number | null>`percentile_cont(0.5) within group (order by extract(epoch from (${collabProposals.respondedAt} - ${collabProposals.createdAt})) / 86400) filter (where ${collabProposals.status} in ('interested','realized'))`,
    })
    .from(collabProposals)
    .where(gte(collabProposals.createdAt, semesterStart));
  const [crossDomain] = await db.execute<{ total: number; cross: number }>(sql`
    SELECT count(*)::int AS total,
      count(*) FILTER (WHERE NOT (h.domain_ids && p.domain_ids))::int AS cross
    FROM co_club_links l
    JOIN clubs h ON h.id = l.host_club_id
    JOIN clubs p ON p.id = l.partner_club_id
    WHERE l.status = 'accepted' AND l.responded_at > now() - interval '183 days'
  `);
  const [firstTime] = await db.execute<{ n: number }>(sql`
    SELECT count(*)::int AS n FROM club_relations
    WHERE collab_count = 1 AND last_collab_at > now() - interval '183 days'
  `);
  const [jamSchools] = await db.execute<{ avg: number | null }>(sql`
    SELECT avg(n)::float AS avg FROM (
      SELECT j.id, count(DISTINCT c.university_id) AS n
      FROM together_jams j
      LEFT JOIN co_club_links l ON l.target_type = 'together_jam' AND l.target_id = j.id AND l.status = 'accepted'
      JOIN clubs c ON c.id = l.partner_club_id OR c.id = j.host_club_id
      GROUP BY j.id
    ) s
  `);
  // Self-written offers, to decide which deserve a fixed tag.
  const customOffers = await db.execute<{ text: string; n: number }>(sql`
    SELECT lower(trim(t)) AS text, count(*)::int AS n
    FROM club_collab_profiles, unnest(offer_custom) AS t
    GROUP BY 1 ORDER BY n DESC, 1 LIMIT 50
  `);
  const verifiedCount = Number(verified?.n ?? 0);
  const total = Number(crossDomain?.total ?? 0);
  return {
    open_profiles: network.openProfiles,
    verified_clubs: verifiedCount,
    open_ratio: verifiedCount ? network.openProfiles / verifiedCount : 0,
    schools_with_open_profiles: network.schools,
    realized_per_100_clubs: verifiedCount ? (Number(proposalStats?.realized ?? 0) * 100) / verifiedCount : 0,
    collaborations_this_semester: total,
    first_time_ratio: total ? Number(firstTime?.n ?? 0) / total : 0,
    cross_domain_ratio: total ? Number(crossDomain?.cross ?? 0) / total : 0,
    proposal_reply_ratio: proposalStats?.sent ? Number(proposalStats.replied) / Number(proposalStats.sent) : 0,
    median_days_to_reply: proposalStats?.medianDays ?? null,
    avg_schools_per_jam: jamSchools?.avg ?? null,
    flags: {
      collab_push: network.flagEnabled,
      collab_reviews: await getFlag(FLAG_COLLAB_REVIEWS),
    },
    push_ready: network.ready,
    reviews_threshold_met: Number(proposalStats?.realized ?? 0) >= COLLAB_LIMITS.reviewMinRealized,
    custom_offers: customOffers.map((r) => ({ text: r.text, clubs: Number(r.n) })),
  };
}

