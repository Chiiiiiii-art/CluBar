// Shared, DB-free rules for 一起聚合作媒合 (docs/clubar-srs-together-collab.md).
// Safe to import from client components.

export type CollabTagCategory =
  | 'venue_equipment'
  | 'skill'
  | 'mentor'
  | 'manpower'
  | 'audience'
  | 'funding';

export interface CollabTag {
  slug: string;
  label: string;
  category: CollabTagCategory;
}

export const COLLAB_TAG_CATEGORY_LABELS: Record<CollabTagCategory, string> = {
  venue_equipment: '場地與器材',
  skill: '技能',
  mentor: '講師與知識',
  manpower: '人力',
  audience: '觀眾與宣傳',
  funding: '經費與贊助',
};

// SRS-COL-002: platform-maintained fixed list. Officers cannot add tags.
export const COLLAB_TAGS: CollabTag[] = [
  { slug: 'venue', label: '場地', category: 'venue_equipment' },
  { slug: 'sound_gear', label: '音響器材', category: 'venue_equipment' },
  { slug: 'photo_gear', label: '攝影器材', category: 'venue_equipment' },
  { slug: 'stage_props', label: '舞台與道具', category: 'venue_equipment' },
  { slug: 'kitchen', label: '廚房與料理器具', category: 'venue_equipment' },
  { slug: 'music', label: '配樂', category: 'skill' },
  { slug: 'art', label: '美術', category: 'skill' },
  { slug: 'design', label: '平面設計', category: 'skill' },
  { slug: 'programming', label: '程式', category: 'skill' },
  { slug: 'photography', label: '攝影', category: 'skill' },
  { slug: 'video_editing', label: '剪輯', category: 'skill' },
  { slug: 'hosting', label: '主持', category: 'skill' },
  { slug: 'performance', label: '表演', category: 'skill' },
  { slug: 'writing', label: '文案與企劃', category: 'skill' },
  { slug: 'translation', label: '翻譯', category: 'skill' },
  { slug: 'lecturer', label: '工作坊講師', category: 'mentor' },
  { slug: 'judge', label: '評審', category: 'mentor' },
  { slug: 'expert_advice', label: '專業諮詢', category: 'mentor' },
  { slug: 'staff', label: '活動工作人員', category: 'manpower' },
  { slug: 'volunteers', label: '志工', category: 'manpower' },
  { slug: 'audience', label: '觀眾', category: 'audience' },
  { slug: 'promotion', label: '宣傳管道', category: 'audience' },
  { slug: 'sponsor_contact', label: '贊助窗口', category: 'funding' },
  { slug: 'cost_sharing', label: '經費分攤', category: 'funding' },
];

const TAG_MAP = new Map(COLLAB_TAGS.map((t) => [t.slug, t]));
export const COLLAB_TAG_SLUGS = COLLAB_TAGS.map((t) => t.slug) as [string, ...string[]];

export function isCollabTag(slug: string): boolean {
  return TAG_MAP.has(slug);
}

export function collabTagLabel(slug: string): string {
  return TAG_MAP.get(slug)?.label ?? slug;
}

export function collabTagLabels(slugs: string[]): string {
  return slugs.map(collabTagLabel).join('、');
}

export const COLLAB_FORMATS = [
  { slug: 'joint_event', label: '聯合活動' },
  { slug: 'guest_lecture', label: '互請講師' },
  { slug: 'co_creation', label: '共同創作' },
  { slug: 'venue_share', label: '場地互借' },
  { slug: 'gear_share', label: '器材互借' },
  { slug: 'co_promotion', label: '互相宣傳' },
] as const;
export const COLLAB_FORMAT_SLUGS = COLLAB_FORMATS.map((f) => f.slug) as unknown as [string, ...string[]];

export function collabFormatLabel(slug: string): string {
  return COLLAB_FORMATS.find((f) => f.slug === slug)?.label ?? slug;
}

export const COLLAB_LIMITS = {
  profileTags: 8,
  offerCustom: 5,
  offerCustomLength: 12,
  needTags: 5,
  proposalTags: 5,
  pitch: 80,
  needNote: 80,
  proposalWhat: 200,
  introNote: 100,
  reviewBody: 200,
  showcase: 3,
  candidates: 8,
  proposalsPerWeek: 5,
  openCallBatchesPerWeek: 3,
  openCallBatchSize: 40,
  introRequestsPerWeek: 3,
  pushesPerWeek: 2,
  proposalTtlDays: 14,
  pushTtlDays: 7,
  waitNotifyDays: 30,
  caseHideDays: 7,
  reviewPublishDays: 14,
  pushMinOpenProfiles: 150,
  pushMinSchools: 5,
  reviewMinRealized: 100,
} as const;

export const DAY_MS = 24 * 60 * 60 * 1000;

// 介面用詞（AGENTS.md 規則 6）：never render the raw enum values.
export const PROPOSAL_STATUS_LABELS: Record<string, string> = {
  pending: '等待回覆',
  interested: '有興趣，已交換聯絡方式',
  declined: '對方現在不方便',
  expired: '已過期',
  realized: '已促成合作',
  withdrawn: '已撤回',
  removed_by_admin: '已被平台下架',
};

export const VISIBILITY_LABELS: Record<'officers_only' | 'public', string> = {
  officers_only: '只給其他社團的幹部',
  public: '所有人',
};

export const COLLAB_TARGET_LABELS: Record<string, string> = {
  event: '活動',
  post: '作品貼文',
  together_item: '一起聚作品',
  together_jam: '跨校共作',
};

/** SRS-COL-004: who may read a collab profile. Callers must answer 404 when false. */
export function canViewCollabProfile(params: {
  isOpen: boolean;
  visibility: 'officers_only' | 'public';
  isOwnClubOfficer: boolean;
  isPlatformAdmin: boolean;
  isOtherVerifiedClubOfficer: boolean;
}): boolean {
  if (params.isOwnClubOfficer || params.isPlatformAdmin) return true;
  if (!params.isOpen) return false;
  if (params.visibility === 'public') return true;
  return params.isOtherVerifiedClubOfficer;
}

/** YYYY-MM-DD dates; null bounds are open. */
export function isPeriodCovering(
  from: string | null,
  until: string | null,
  day: string
): boolean {
  if (from && day < from) return false;
  if (until && day > until) return false;
  return true;
}

export function isPeriodExpired(until: string | null, today: string): boolean {
  return Boolean(until && until < today);
}

/** Taipei calendar day, YYYY-MM-DD. */
export function taipeiDay(d: Date = new Date()): string {
  return new Date(d.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export interface CandidateSignal {
  clubId: string;
  offerTags: string[];
  /** Self-written offers found in the need's note; matched as plain text. */
  customHits?: string[];
  sharedMembers: number;
  collabBefore: boolean;
  sameSchool: boolean;
  recentWorkTitle: string | null;
}

export interface RankedCandidate extends CandidateSignal {
  matchedTags: string[];
  reasons: string[];
}

/**
 * SRS-COL-012–014: keep clubs offering at least one needed tag, order by
 * matched tags → shared members → collaborated before → same school → recent work.
 * Only plain-text reasons leave this function; the order key never does.
 */
export function rankCandidates(
  needTags: string[],
  signals: CandidateSignal[],
  limit: number = COLLAB_LIMITS.candidates
): RankedCandidate[] {
  const need = new Set(needTags);
  return signals
    .map((s) => ({ ...s, matchedTags: [...s.offerTags.filter((t) => need.has(t)), ...(s.customHits ?? [])] }))
    .filter((s) => s.matchedTags.length > 0)
    .sort(
      (a, b) =>
        b.matchedTags.length - a.matchedTags.length ||
        Number(b.sharedMembers > 0) - Number(a.sharedMembers > 0) ||
        Number(b.collabBefore) - Number(a.collabBefore) ||
        Number(b.sameSchool) - Number(a.sameSchool) ||
        Number(Boolean(b.recentWorkTitle)) - Number(Boolean(a.recentWorkTitle))
    )
    .slice(0, limit)
    .map((s) => ({ ...s, reasons: candidateReasons(s) }));
}

export function candidateReasons(s: CandidateSignal & { matchedTags: string[] }): string[] {
  const reasons = [`能提供：${collabTagLabels(s.matchedTags)}`];
  if (s.sharedMembers > 0) reasons.push(`你們有 ${s.sharedMembers} 位共同社員`);
  if (s.collabBefore) reasons.push('你們之前合作過');
  if (s.sameSchool) reasons.push('同一所學校');
  if (s.recentWorkTitle) reasons.push(`近期發布過「${s.recentWorkTitle}」`);
  return reasons;
}

/** Self-written offers that appear in a need's note (case-insensitive substring). */
export function matchCustomOffers(offerCustom: string[], note: string): string[] {
  const text = note.toLowerCase();
  if (!text) return [];
  return offerCustom.filter((c) => c.trim() && text.includes(c.trim().toLowerCase()));
}

/** Tag order for the offer picker: tags more same-field clubs offer come first; ties keep list order. */
export function orderTagsByUse(useCounts: Map<string, number>): string[] {
  return COLLAB_TAGS.map((t, i) => ({ slug: t.slug, n: useCounts.get(t.slug) ?? 0, i }))
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .map((t) => t.slug);
}

/** club_relations stores each pair once with club_a_id < club_b_id. */
export function relationPair(x: string, y: string): { a: string; b: string; selfIsA: boolean } {
  return x < y ? { a: x, b: y, selfIsA: true } : { a: y, b: x, selfIsA: false };
}

/** SRS-COL-072: a club may receive at most N active pushes per 7 days. */
export function canReceivePush(recentPushCount: number): boolean {
  return recentPushCount < COLLAB_LIMITS.pushesPerWeek;
}

/** SRS-COL-070: active pushes only after the admin switch is on and the network is big enough. */
export function isPushNetworkReady(params: {
  flagEnabled: boolean;
  openProfiles: number;
  schools: number;
}): boolean {
  return (
    params.flagEnabled &&
    params.openProfiles >= COLLAB_LIMITS.pushMinOpenProfiles &&
    params.schools >= COLLAB_LIMITS.pushMinSchools
  );
}

/** SRS-COL-081: reviews go public together, when both clubs wrote or after the window. */
export function areReviewsPublic(params: {
  reviewCount: number;
  endedAt: Date;
  now?: Date;
}): boolean {
  const now = params.now ?? new Date();
  return (
    params.reviewCount >= 2 ||
    now.getTime() - params.endedAt.getTime() >= COLLAB_LIMITS.reviewPublishDays * DAY_MS
  );
}

const ROLE_KEYWORDS: [string, string][] = [
  ['攝影', 'photography'], ['相機', 'photography'],
  ['視覺', 'design'], ['設計', 'design'], ['海報', 'design'],
  ['美術', 'art'], ['插畫', 'art'], ['繪', 'art'],
  ['配樂', 'music'], ['音效', 'music'], ['音樂', 'music'], ['作曲', 'music'],
  ['程式', 'programming'], ['unity', 'programming'], ['godot', 'programming'], ['工程', 'programming'],
  ['剪輯', 'video_editing'], ['影片', 'video_editing'], ['影像', 'video_editing'],
  ['主持', 'hosting'], ['文案', 'writing'], ['企劃', 'writing'], ['翻譯', 'translation'],
  ['表演', 'performance'], ['演出', 'performance'], ['舞', 'performance'],
  ['場地', 'venue'], ['音響', 'sound_gear'], ['講師', 'lecturer'], ['評審', 'judge'],
  ['志工', 'volunteers'], ['人力', 'staff'], ['場控', 'staff'], ['工作人員', 'staff'],
  ['宣傳', 'promotion'], ['觀眾', 'audience'], ['贊助', 'sponsor_contact'],
];

/**
 * SRS-COL-011: map free-text roles to tags. Mirrors the keyword table in
 * drizzle/0006_together_collab.sql; unmatched roles are returned so callers keep them.
 */
export function mapRolesToTags(roles: string[]): { tags: string[]; unmatched: string[] } {
  const tags = new Set<string>();
  const unmatched: string[] = [];
  for (const role of roles) {
    const lower = role.toLowerCase();
    const hits = ROLE_KEYWORDS.filter(([k]) => lower.includes(k)).map(([, slug]) => slug);
    if (hits.length === 0) unmatched.push(role);
    hits.forEach((h) => tags.add(h));
  }
  return { tags: Array.from(tags).slice(0, COLLAB_LIMITS.needTags), unmatched };
}
