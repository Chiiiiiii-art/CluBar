import { and, desc, eq, gt, gte, inArray, ne, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import {
  clubCollabProfiles,
  clubEvents,
  clubRadarProfiles,
  clubs,
  collabProposals,
  collabRadarMatches,
  posts,
  universities,
  type RadarEvidenceRef,
  type RadarMatchMode,
} from '@/db/schema';
import { chatJson, generateEmbedding } from '@/lib/ai/client';
import { getAiConfig } from '@/lib/ai/config';
import { COLLAB_TAG_SLUGS, DAY_MS, isCollabTag } from '@/lib/collab';
import {
  RADAR_LIMITS,
  computeComplementScore,
  computeSourceHash,
  isComplementCandidate,
  isOverlapCandidate,
  validateRadarEvidence,
  type RadarMatchDTO,
} from '@/lib/collab-radar';
import { AppError } from '@/lib/errors';

const extractedProfileSchema = z.object({
  theme_summary: z.string().min(1).max(400),
  skill_summary: z.string().min(1).max(400),
  potential_needs: z.array(z.string().min(1).max(40)).max(6).default([]),
});

const llmMatchPlanSchema = z.object({
  matches: z
    .array(
      z.object({
        target_club_id: z.string(),
        match_mode: z.enum(['skill_complement', 'theme_overlap']).optional(),
        idea_title: z.string().min(2).max(24),
        self_role: z.string().min(4).max(32),
        target_role: z.string().min(4).max(32),
        why_text: z.string().min(4).max(50).optional().default(''),
        evidence_self_ref: z.string(),
        evidence_target_ref: z.string(),
        suggested_need_tags: z.array(z.string()).max(5).default([]),
      })
    )
    .max(5),
});

interface ClubCorpus {
  clubId: string;
  universityId: string;
  universityShortName: string;
  slug: string;
  name: string;
  category: string;
  domainIds: string[];
  tagline: string;
  description: string;
  offerTags: string[];
  seekTags: string[];
  pitch: string;
  evidenceRefs: RadarEvidenceRef[];
  corpusText: string;
  sourceHash: string;
}

async function loadClubCorpus(clubId: string): Promise<ClubCorpus | null> {
  const [row] = await db
    .select({
      club: clubs,
      uniShort: universities.shortName,
      collab: clubCollabProfiles,
    })
    .from(clubs)
    .innerJoin(universities, eq(clubs.universityId, universities.id))
    .leftJoin(clubCollabProfiles, eq(clubCollabProfiles.clubId, clubs.id))
    .where(and(eq(clubs.id, clubId), eq(clubs.verificationStatus, 'verified')))
    .limit(1);

  if (!row || row.collab?.radarOptOut) return null;

  const [recentPosts, recentEvents] = await Promise.all([
    db
      .select({
        id: posts.id,
        headline: posts.headline,
        contentMd: posts.contentMd,
        updatedAt: posts.updatedAt,
      })
      .from(posts)
      .where(and(eq(posts.clubId, clubId), eq(posts.status, 'published')))
      .orderBy(desc(posts.publishedAt), desc(posts.createdAt))
      .limit(5),
    db
      .select({
        id: clubEvents.id,
        shortCode: clubEvents.shortCode,
        title: clubEvents.title,
        summary: clubEvents.summary,
        updatedAt: clubEvents.updatedAt,
      })
      .from(clubEvents)
      .where(and(eq(clubEvents.clubId, clubId), ne(clubEvents.status, 'cancelled')))
      .orderBy(desc(clubEvents.createdAt))
      .limit(5),
  ]);

  const evidenceRefs: RadarEvidenceRef[] = [
    ...recentPosts.map((p) => ({
      type: 'post' as const,
      id: p.id,
      title: p.headline,
      url: `/posts/${p.id}`,
    })),
    ...recentEvents.map((e) => ({
      type: 'event' as const,
      id: e.id,
      title: e.title,
      url: `/e/${e.shortCode}`,
    })),
  ];

  const hasContent =
    evidenceRefs.length > 0 ||
    row.club.description.trim().length > 0 ||
    row.club.tagline.trim().length > 0;
  if (!hasContent) return null;

  const offerTags = row.collab?.offerTags ?? [];
  const seekTags = row.collab?.seekTags ?? [];
  const pitch = row.collab?.pitch ?? '';

  const corpusParts = [
    `${row.uniShort} ${row.club.name}（分類：${row.club.category}）`,
    row.club.tagline ? `標語：${row.club.tagline}` : '',
    row.club.description ? `簡介：${row.club.description.slice(0, 400)}` : '',
    pitch ? `合作說明：${pitch}` : '',
    offerTags.length > 0 ? `能提供：${offerTags.join(', ')}` : '',
    seekTags.length > 0 ? `在找：${seekTags.join(', ')}` : '',
    ...recentPosts.map((p) => `貼文《${p.headline}》：${p.contentMd.slice(0, 180)}`),
    ...recentEvents.map((e) => `活動《${e.title}》：${e.summary.slice(0, 180)}`),
  ].filter(Boolean);

  const hashInputs = [
    row.club.name,
    row.club.tagline,
    row.club.description,
    pitch,
    offerTags.join(','),
    seekTags.join(','),
    ...recentPosts.map((p) => `${p.id}:${p.updatedAt.toISOString()}`),
    ...recentEvents.map((e) => `${e.id}:${e.updatedAt.toISOString()}`),
  ];

  return {
    clubId,
    universityId: row.club.universityId,
    universityShortName: row.uniShort,
    slug: row.club.slug,
    name: row.club.name,
    category: row.club.category,
    domainIds: row.club.domainIds,
    tagline: row.club.tagline,
    description: row.club.description,
    offerTags,
    seekTags,
    pitch,
    evidenceRefs,
    corpusText: corpusParts.join('\n'),
    sourceHash: computeSourceHash(hashInputs),
  };
}

/** Stage 1: Extract dual-aspect (theme vs skill) profile & embeddings when club corpus changes. */
export async function ensureClubRadarProfile(clubId: string) {
  const corpus = await loadClubCorpus(clubId);
  if (!corpus) return null;

  const [existing] = await db
    .select()
    .from(clubRadarProfiles)
    .where(eq(clubRadarProfiles.clubId, clubId))
    .limit(1);

  const cfg = getAiConfig();
  const embeddingsExpected = cfg.embeddingProvider !== 'disabled';
  const cacheHit =
    existing &&
    existing.sourceHash === corpus.sourceHash &&
    (!embeddingsExpected || (existing.themeEmbedding !== null && existing.skillEmbedding !== null));

  if (cacheHit) {
    return { profile: existing, corpus };
  }

  let extracted: z.infer<typeof extractedProfileSchema> = {
    theme_summary: [corpus.tagline, corpus.description.slice(0, 180), ...corpus.evidenceRefs.slice(0, 3).map((e) => e.title)]
      .filter(Boolean)
      .join('；')
      .slice(0, 300) || `${corpus.universityShortName}${corpus.name}日常主題`,
    skill_summary: [corpus.category, corpus.offerTags.join('、'), ...corpus.evidenceRefs.slice(0, 3).map((e) => e.title)]
      .filter(Boolean)
      .join('；')
      .slice(0, 300) || `${corpus.name}活動執行與創作`,
    potential_needs: corpus.seekTags.slice(0, 4),
  };

  try {
    extracted = await chatJson({
      systemPrompt:
        '你是台灣大專社團內容分析師。請嚴格用繁體中文把社團日常語料拆成兩個獨立面向：1) theme_summary（關注的主題、美學、議題與受眾族群，不寫技術工具）2) skill_summary（能輸出的具體技能、產出形式、器材與活動執行力）3) potential_needs（可能欠缺的跨界互補資源，最多4項短詞）。回傳 JSON。',
      userPrompt: corpus.corpusText,
      schema: extractedProfileSchema,
      timeoutMs: 20000,
      temperature: 0.1,
    });
  } catch (err) {
    console.warn('[Radar profile extraction fallback]', err instanceof Error ? err.message : err);
  }

  const [themeEmbedding, skillEmbedding] = await Promise.all([
    generateEmbedding(extracted.theme_summary),
    generateEmbedding(extracted.skill_summary),
  ]);

  const now = new Date();
  const [saved] = await db
    .insert(clubRadarProfiles)
    .values({
      clubId,
      themeSummary: extracted.theme_summary,
      skillSummary: extracted.skill_summary,
      potentialNeeds: extracted.potential_needs,
      themeEmbedding,
      skillEmbedding,
      evidenceRefs: corpus.evidenceRefs,
      sourceHash: corpus.sourceHash,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: clubRadarProfiles.clubId,
      set: {
        themeSummary: extracted.theme_summary,
        skillSummary: extracted.skill_summary,
        potentialNeeds: extracted.potential_needs,
        themeEmbedding,
        skillEmbedding,
        evidenceRefs: corpus.evidenceRefs,
        sourceHash: corpus.sourceHash,
        updatedAt: now,
      },
    })
    .returning();

  return { profile: saved, corpus };
}

interface CandidateClub {
  clubId: string;
  universityShortName: string;
  slug: string;
  name: string;
  category: string;
  themeSummary: string;
  skillSummary: string;
  potentialNeeds: string[];
  evidenceRefs: RadarEvidenceRef[];
  preferredMode: RadarMatchMode;
  score: number;
}

/** Stage 2: Cross-campus candidate recall via dual pgvector embeddings (with tag/domain fallback). */
export async function findRadarCandidates(forClubId: string): Promise<{
  self: NonNullable<Awaited<ReturnType<typeof ensureClubRadarProfile>>>;
  candidates: CandidateClub[];
} | null> {
  const self = await ensureClubRadarProfile(forClubId);
  if (!self) return null;

  const cooldownCutoff = new Date(Date.now() - RADAR_LIMITS.dismissCooldownDays * DAY_MS);

  // Exclude same university, opt-out clubs, recent dismissed, or clubs with active proposals.
  const [dismissedRows, activeProposals, peerClubRows] = await Promise.all([
    db
      .select({ targetClubId: collabRadarMatches.targetClubId })
      .from(collabRadarMatches)
      .where(
        and(
          eq(collabRadarMatches.forClubId, forClubId),
          eq(collabRadarMatches.status, 'dismissed'),
          gte(collabRadarMatches.dismissedAt, cooldownCutoff)
        )
      ),
    db
      .select({ fromClubId: collabProposals.fromClubId, toClubId: collabProposals.toClubId })
      .from(collabProposals)
      .where(
        and(
          or(eq(collabProposals.fromClubId, forClubId), eq(collabProposals.toClubId, forClubId)),
          inArray(collabProposals.status, ['pending', 'interested'])
        )
      ),
    db
      .select({ id: clubs.id })
      .from(clubs)
      .leftJoin(clubCollabProfiles, eq(clubCollabProfiles.clubId, clubs.id))
      .where(
        and(
          eq(clubs.verificationStatus, 'verified'),
          ne(clubs.universityId, self.corpus.universityId),
          ne(clubs.id, forClubId),
          or(
            sql`${clubCollabProfiles.radarOptOut} IS NULL`,
            eq(clubCollabProfiles.radarOptOut, false)
          )
        )
      )
      .orderBy(desc(clubs.lastActivityAt), desc(clubs.createdAt))
      .limit(18),
  ]);

  const excluded = new Set<string>([forClubId]);
  for (const d of dismissedRows) excluded.add(d.targetClubId);
  for (const p of activeProposals) {
    excluded.add(p.fromClubId);
    excluded.add(p.toClubId);
  }

  const eligiblePeerIds = peerClubRows.map((r) => r.id).filter((id) => !excluded.has(id));
  if (eligiblePeerIds.length === 0) return { self, candidates: [] };

  // Warm up missing profiles lazily (bounded to 12 peers per refresh).
  for (const peerId of eligiblePeerIds.slice(0, 12)) {
    await ensureClubRadarProfile(peerId);
  }

  const selfTheme = self.profile.themeEmbedding;
  const selfSkill = self.profile.skillEmbedding;

  if (selfTheme && selfSkill) {
    const themeVec = `[${selfTheme.join(',')}]`;
    const skillVec = `[${selfSkill.join(',')}]`;
    const rows = await db
      .select({
        clubId: clubRadarProfiles.clubId,
        themeSummary: clubRadarProfiles.themeSummary,
        skillSummary: clubRadarProfiles.skillSummary,
        potentialNeeds: clubRadarProfiles.potentialNeeds,
        evidenceRefs: clubRadarProfiles.evidenceRefs,
        slug: clubs.slug,
        name: clubs.name,
        category: clubs.category,
        uniShort: universities.shortName,
        themeSim: sql<number>`1 - (${clubRadarProfiles.themeEmbedding} <=> ${themeVec}::vector)`,
        skillSim: sql<number>`1 - (${clubRadarProfiles.skillEmbedding} <=> ${skillVec}::vector)`,
      })
      .from(clubRadarProfiles)
      .innerJoin(clubs, eq(clubRadarProfiles.clubId, clubs.id))
      .innerJoin(universities, eq(clubs.universityId, universities.id))
      .where(
        and(
          inArray(clubRadarProfiles.clubId, eligiblePeerIds),
          sql`${clubRadarProfiles.themeEmbedding} IS NOT NULL`,
          sql`${clubRadarProfiles.skillEmbedding} IS NOT NULL`
        )
      )
      .limit(30);

    const complementPool: CandidateClub[] = [];
    const overlapPool: CandidateClub[] = [];

    for (const r of rows) {
      if (r.evidenceRefs.length === 0) continue;
      const themeSim = Number(r.themeSim);
      const skillSim = Number(r.skillSim);
      if (isComplementCandidate(themeSim, skillSim)) {
        complementPool.push({
          clubId: r.clubId,
          universityShortName: r.uniShort,
          slug: r.slug,
          name: r.name,
          category: r.category,
          themeSummary: r.themeSummary,
          skillSummary: r.skillSummary,
          potentialNeeds: r.potentialNeeds,
          evidenceRefs: r.evidenceRefs,
          preferredMode: 'skill_complement',
          score: computeComplementScore(themeSim, skillSim),
        });
      } else if (isOverlapCandidate(themeSim)) {
        overlapPool.push({
          clubId: r.clubId,
          universityShortName: r.uniShort,
          slug: r.slug,
          name: r.name,
          category: r.category,
          themeSummary: r.themeSummary,
          skillSummary: r.skillSummary,
          potentialNeeds: r.potentialNeeds,
          evidenceRefs: r.evidenceRefs,
          preferredMode: 'theme_overlap',
          score: themeSim,
        });
      }
    }

    complementPool.sort((a, b) => b.score - a.score);
    overlapPool.sort((a, b) => b.score - a.score);

    const picked = new Map<string, CandidateClub>();
    for (const c of complementPool.slice(0, 5)) picked.set(c.clubId, c);
    for (const c of overlapPool.slice(0, 3)) {
      if (!picked.has(c.clubId) && picked.size < 8) picked.set(c.clubId, c);
    }

    if (picked.size > 0) {
      return { self, candidates: Array.from(picked.values()) };
    }
  }

  // Degraded fallback when embeddings are disabled or sparse: recall via domain/category complementarity.
  const fallbackRows = await db
    .select({
      clubId: clubRadarProfiles.clubId,
      themeSummary: clubRadarProfiles.themeSummary,
      skillSummary: clubRadarProfiles.skillSummary,
      potentialNeeds: clubRadarProfiles.potentialNeeds,
      evidenceRefs: clubRadarProfiles.evidenceRefs,
      slug: clubs.slug,
      name: clubs.name,
      category: clubs.category,
      domainIds: clubs.domainIds,
      uniShort: universities.shortName,
    })
    .from(clubRadarProfiles)
    .innerJoin(clubs, eq(clubRadarProfiles.clubId, clubs.id))
    .innerJoin(universities, eq(clubs.universityId, universities.id))
    .where(inArray(clubRadarProfiles.clubId, eligiblePeerIds))
    .limit(20);

  const selfDomains = new Set(self.corpus.domainIds);
  const scoredFallback: CandidateClub[] = fallbackRows
    .filter((r) => r.evidenceRefs.length > 0)
    .map((r) => {
      const domainOverlap = r.domainIds.filter((d) => selfDomains.has(d)).length;
      const diffCategory = r.category !== self.corpus.category ? 1 : 0;
      return {
        clubId: r.clubId,
        universityShortName: r.uniShort,
        slug: r.slug,
        name: r.name,
        category: r.category,
        themeSummary: r.themeSummary,
        skillSummary: r.skillSummary,
        potentialNeeds: r.potentialNeeds,
        evidenceRefs: r.evidenceRefs,
        preferredMode: diffCategory ? ('skill_complement' as const) : ('theme_overlap' as const),
        score: diffCategory * 0.6 + Math.min(domainOverlap, 2) * 0.25,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  return { self, candidates: scoredFallback };
}

function serializeRadarRow(
  row: typeof collabRadarMatches.$inferSelect,
  target: { id: string; slug: string; name: string; uniShort: string }
): RadarMatchDTO {
  return {
    id: row.id,
    for_club_id: row.forClubId,
    target_club: {
      id: target.id,
      slug: target.slug,
      name: target.name,
      university_short_name: target.uniShort,
    },
    match_mode: row.matchMode,
    idea_title: row.ideaTitle,
    idea_pitch: row.ideaPitch,
    why_text: row.whyText,
    suggested_need_tags: row.suggestedNeedTags,
    evidence_self: row.evidenceSelf,
    evidence_target: row.evidenceTarget,
    status: row.status,
    proposal_id: row.proposalId,
    expires_at: row.expiresAt.toISOString(),
  };
}

/** Latest active radar cards; with `freshAfter`, only those not yet expired. */
async function loadCachedRadarMatches(forClubId: string, freshAfter: Date | null): Promise<RadarMatchDTO[]> {
  const rows = await db
    .select({
      match: collabRadarMatches,
      targetId: clubs.id,
      targetSlug: clubs.slug,
      targetName: clubs.name,
      targetUniShort: universities.shortName,
    })
    .from(collabRadarMatches)
    .innerJoin(clubs, eq(collabRadarMatches.targetClubId, clubs.id))
    .innerJoin(universities, eq(clubs.universityId, universities.id))
    .where(
      and(
        eq(collabRadarMatches.forClubId, forClubId),
        eq(collabRadarMatches.status, 'active'),
        freshAfter ? gt(collabRadarMatches.expiresAt, freshAfter) : undefined
      )
    )
    .orderBy(desc(collabRadarMatches.createdAt))
    .limit(RADAR_LIMITS.maxCards);
  return rows.map((r) =>
    serializeRadarRow(r.match, {
      id: r.targetId,
      slug: r.targetSlug,
      name: r.targetName,
      uniShort: r.targetUniShort,
    })
  );
}

/** Stage 3: cached cards, else regenerate; if regeneration fails or finds nothing, keep showing the last batch. */
export async function getOrGenerateRadarMatches(
  forClubId: string,
  options?: { forceRefresh?: boolean }
): Promise<RadarMatchDTO[]> {
  if (!options?.forceRefresh) {
    const cached = await loadCachedRadarMatches(forClubId, new Date());
    if (cached.length > 0) return cached;
  }
  const fresh = await generateRadarMatches(forClubId).catch((err) => {
    console.warn('[Radar regenerate failed]', err instanceof Error ? err.message : err);
    return [] as RadarMatchDTO[];
  });
  return fresh.length > 0 ? fresh : loadCachedRadarMatches(forClubId, null);
}

async function generateRadarMatches(forClubId: string): Promise<RadarMatchDTO[]> {
  const now = new Date();

  const recalled = await findRadarCandidates(forClubId);
  if (!recalled || recalled.candidates.length === 0 || recalled.self.corpus.evidenceRefs.length === 0) {
    return [];
  }

  const { self, candidates } = recalled;
  const selfEvidenceByRef = new Map(
    self.corpus.evidenceRefs.map((e, i) => [`S${i + 1}`, e])
  );
  const candidateByRef = new Map(
    candidates.map((c, i) => [`C${i + 1}`, c])
  );
  const candidateMap = new Map(candidates.map((c) => [c.clubId, c]));

  type VerifiedDraft = {
    targetClub: CandidateClub;
    matchMode: RadarMatchMode;
    ideaTitle: string;
    ideaPitch: string;
    whyText: string;
    evidenceSelf: RadarEvidenceRef;
    evidenceTarget: RadarEvidenceRef;
    suggestedNeedTags: string[];
  };

  const verifiedDrafts: VerifiedDraft[] = [];

  try {
    const promptPayload = {
      self_club: {
        name: `${self.corpus.universityShortName} ${self.corpus.name}`,
        theme_summary: self.profile.themeSummary,
        skill_summary: self.profile.skillSummary,
        evidences: self.corpus.evidenceRefs.map((e, i) => ({
          ref: `S${i + 1}`,
          type: e.type,
          title: e.title,
        })),
      },
      candidates: candidates.map((c, ci) => ({
        target_club_id: `C${ci + 1}`,
        name: `${c.universityShortName} ${c.name}`,
        suggested_mode: c.preferredMode,
        theme_summary: c.themeSummary,
        skill_summary: c.skillSummary,
        potential_needs: c.potentialNeeds,
        evidences: c.evidenceRefs.map((e, ei) => ({
          ref: `T${ei + 1}`,
          type: e.type,
          title: e.title,
        })),
      })),
      allowed_need_tags: COLLAB_TAG_SLUGS,
    };

    const plan = await chatJson({
      systemPrompt: [
        '你是台灣大專社團「跨校合辦雷達」分析師。你的工作「不是」幫社團編活動企劃，而是客觀點出兩社團之間的「交集切入點」。',
        '從 candidates 挑出 2 至 3 組真正有交集或互補的跨校組合（優先選 skill_complement 技能互補）。硬湊或無關的不要選。',
        '嚴格規則（絕不編造具體活動名、不寫文青老梗詞如「不插電／音樂夜／共創企劃」、不照抄貼文標題、不出現分數或英文代號）：',
        '- idea_title：用「A × B」格式寫出兩邊的合作切入點（8–18字，純粹描述雙方能搭上的點）',
        '- self_role：你們社團近期展現的專長或資源（6–18字，忠於語料）',
        '- target_role：對方社團近期展現的專長或資源（6–18字，忠於語料）',
        '- why_text：一句白話點出為什麼能搭（10–28字）',
        '- target_club_id 填 C1/C2...，match_mode 填 "skill_complement" 或 "theme_overlap"，evidence_self_ref 填 S1/S2...，evidence_target_ref 填 T1/T2...',
        '- suggested_need_tags 從 allowed_need_tags 選 1–3 個。回傳 JSON { "matches": [{ "target_club_id", "match_mode", "idea_title", "self_role", "target_role", "why_text", "evidence_self_ref", "evidence_target_ref", "suggested_need_tags" }] }。',
      ].join('\n'),
      userPrompt: JSON.stringify(promptPayload),
      schema: llmMatchPlanSchema,
      timeoutMs: 25000,
      temperature: 0.35,
    });

    for (const item of plan.matches) {
      const target = candidateByRef.get(item.target_club_id) ?? candidateMap.get(item.target_club_id);
      if (!target) continue;
      if (verifiedDrafts.some((d) => d.targetClub.clubId === target.clubId)) continue;

      const evSelf =
        selfEvidenceByRef.get(item.evidence_self_ref) ??
        validateRadarEvidence(
          item.evidence_self_ref,
          new Map(self.corpus.evidenceRefs.map((e) => [e.id, e]))
        );
      const targetEvByRef = new Map(target.evidenceRefs.map((e, i) => [`T${i + 1}`, e]));
      const evTarget =
        targetEvByRef.get(item.evidence_target_ref) ??
        validateRadarEvidence(
          item.evidence_target_ref,
          new Map(target.evidenceRefs.map((e) => [e.id, e]))
        );
      if (!evSelf || !evTarget) continue;

      const tags = item.suggested_need_tags.filter(isCollabTag).slice(0, 3);
      verifiedDrafts.push({
        targetClub: target,
        matchMode: item.match_mode ?? target.preferredMode,
        ideaTitle: item.idea_title.trim(),
        ideaPitch: `你們出：${item.self_role.trim()}\n對方出：${item.target_role.trim()}`,
        whyText: item.why_text.trim(),
        evidenceSelf: evSelf,
        evidenceTarget: evTarget,
        suggestedNeedTags: tags.length > 0 ? tags : ['promotion'],
      });

      if (verifiedDrafts.length >= RADAR_LIMITS.maxCards) break;
    }
  } catch (err) {
    console.warn('[Radar LLM rerank failed]', err instanceof Error ? err.message : err);
  }

  if (verifiedDrafts.length === 0) return [];

  const expiresAt = new Date(Date.now() + RADAR_LIMITS.cacheTtlDays * DAY_MS);

  const inserted = await db.transaction(async (tx) => {
    await tx
      .update(collabRadarMatches)
      .set({ expiresAt: now })
      .where(and(eq(collabRadarMatches.forClubId, forClubId), eq(collabRadarMatches.status, 'active')));

    return tx
      .insert(collabRadarMatches)
      .values(
        verifiedDrafts.map((d) => ({
          forClubId,
          targetClubId: d.targetClub.clubId,
          matchMode: d.matchMode,
          ideaTitle: d.ideaTitle,
          ideaPitch: d.ideaPitch,
          whyText: d.whyText,
          suggestedNeedTags: d.suggestedNeedTags,
          evidenceSelf: d.evidenceSelf,
          evidenceTarget: d.evidenceTarget,
          status: 'active' as const,
          expiresAt,
        }))
      )
      .returning();
  });

  return inserted.map((row) => {
    const target = candidateMap.get(row.targetClubId)!;
    return serializeRadarRow(row, {
      id: target.clubId,
      slug: target.slug,
      name: target.name,
      uniShort: target.universityShortName,
    });
  });
}

export async function updateRadarMatchStatus(params: {
  matchId: string;
  clubId: string;
  action: 'dismiss' | 'undo_dismiss' | 'mark_interested';
  proposalId?: string;
}) {
  const [match] = await db
    .select()
    .from(collabRadarMatches)
    .where(eq(collabRadarMatches.id, params.matchId))
    .limit(1);

  if (!match || match.forClubId !== params.clubId) {
    throw new AppError(404, 'NOT_FOUND', '找不到這筆雷達推薦。');
  }

  const now = new Date();
  if (params.action === 'dismiss') {
    await db
      .update(collabRadarMatches)
      .set({ status: 'dismissed', dismissedAt: now })
      .where(eq(collabRadarMatches.id, match.id));
    return { status: 'dismissed' as const };
  }

  if (params.action === 'undo_dismiss') {
    await db
      .update(collabRadarMatches)
      .set({ status: 'active', dismissedAt: null })
      .where(eq(collabRadarMatches.id, match.id));
    return { status: 'active' as const };
  }

  await db
    .update(collabRadarMatches)
    .set({
      status: 'interested',
      proposalId: params.proposalId ?? match.proposalId,
    })
    .where(eq(collabRadarMatches.id, match.id));
  return { status: 'interested' as const };
}
