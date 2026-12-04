// Client-safe, DB-free rules and helpers for 一起聚「跨校合辦雷達」.

import { COLLAB_LIMITS } from './collab';

export type RadarMatchMode = 'skill_complement' | 'theme_overlap';
export type RadarMatchStatus = 'active' | 'interested' | 'dismissed';

export interface RadarEvidenceRef {
  type: 'post' | 'event';
  id: string;
  title: string;
  url: string;
}

export interface RadarMatchDTO {
  id: string;
  for_club_id: string;
  target_club: {
    id: string;
    slug: string;
    name: string;
    university_short_name: string;
  };
  match_mode: RadarMatchMode;
  idea_title: string;
  idea_pitch: string;
  why_text: string;
  suggested_need_tags: string[];
  evidence_self: RadarEvidenceRef;
  evidence_target: RadarEvidenceRef;
  status: RadarMatchStatus;
  proposal_id: string | null;
  expires_at: string;
}

export const RADAR_LIMITS = {
  maxCards: 3,
  cacheTtlDays: 7,
  dismissCooldownDays: 30,
  minThemeSimComplement: 0.45,
  maxSkillSimComplement: 0.78,
  minThemeSimOverlap: 0.65,
  maxIdeaPitchChars: 120,
} as const;

export const RADAR_MODE_LABELS: Record<RadarMatchMode, string> = {
  skill_complement: '技能互補',
  theme_overlap: '主題重疊',
};

/**
 * TeamUp-inspired repulsion regularization: reward theme/audience alignment
 * while penalizing overly similar skills so complementary partners surface first.
 */
export function computeComplementScore(themeSim: number, skillSim: number): number {
  return 0.65 * themeSim - 0.35 * skillSim;
}

export function isComplementCandidate(themeSim: number, skillSim: number): boolean {
  return (
    themeSim >= RADAR_LIMITS.minThemeSimComplement &&
    skillSim <= RADAR_LIMITS.maxSkillSimComplement
  );
}

export function isOverlapCandidate(themeSim: number): boolean {
  return themeSim >= RADAR_LIMITS.minThemeSimOverlap;
}

/** Deterministic pure-JS dual-lane FNV-1a fingerprint (safe in client & server). */
export function computeSourceHash(parts: string[]): string {
  const joined = parts.join('\n\u0000');
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5 ^ 0x9e3779b9;
  for (let i = 0; i < joined.length; i += 1) {
    const c = joined.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + (i & 0xff);
    h2 = Math.imul(h2, 0x01000193);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

/** Guard against LLM-hallucinated evidence IDs by checking against real fetched artifacts. */
export function validateRadarEvidence<T extends { id: string }>(
  id: string | null | undefined,
  allowed: Map<string, T>
): T | null {
  if (!id) return null;
  return allowed.get(id) ?? null;
}

/** Format radar intersection into an open-ended, low-pressure icebreaker within COLLAB_LIMITS.proposalWhat (200 chars). */
export function buildProposalDraftFromRadar(ideaTitle: string, _ideaPitch?: string): string {
  const cleanTitle = ideaTitle.trim();
  const full = cleanTitle
    ? `嗨！在社團聚看到你們最近的動態，覺得「${cleanTitle}」這個方向有機會合作，不知道這學期有沒有興趣先聊聊看？`
    : '嗨！在社團聚看到你們最近的動態，覺得兩邊專長有機會互補，不知道這學期有沒有興趣先聊聊看？';
  if (full.length <= COLLAB_LIMITS.proposalWhat) return full;
  return `${full.slice(0, COLLAB_LIMITS.proposalWhat - 1)}…`;
}
