import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { and, eq, inArray } from 'drizzle-orm';
import {
  COLLAB_LIMITS,
  COLLAB_TAGS,
  PROPOSAL_STATUS_LABELS,
  areReviewsPublic,
  canReceivePush,
  canViewCollabProfile,
  isPeriodCovering,
  isPeriodExpired,
  isPushNetworkReady,
  mapRolesToTags,
  rankCandidates,
  matchCustomOffers,
  orderTagsByUse,
  relationPair,
} from '../src/lib/collab';
import { closeDb, db, isDatabaseConfigured } from '../src/db';
import {
  clubMemberships,
  clubRelations,
  clubs,
  coClubLinks,
  collabProposalStatusEnum,
  interestDomains,
  togetherJams,
  universities,
  users,
} from '../src/db/schema';

for (const envFile of ['.env.local', '.env']) {
  try {
    process.loadEnvFile(envFile);
  } catch {
    // ignore missing env file
  }
}

after(async () => {
  await closeDb();
});

// ── pure rules ──────────────────────────────────────────────────────────────

test('SRS-COL-002: fixed tag list covers the six required categories with unique slugs', () => {
  const cats = new Set(COLLAB_TAGS.map((t) => t.category));
  for (const c of ['venue_equipment', 'skill', 'mentor', 'manpower', 'audience', 'funding']) {
    assert.ok(cats.has(c as never), `missing category ${c}`);
  }
  assert.equal(new Set(COLLAB_TAGS.map((t) => t.slug)).size, COLLAB_TAGS.length);
});

test('SRS-COL-004: officers-only card is visible only to other verified-club officers', () => {
  const base = { isOpen: true, visibility: 'officers_only' as const, isOwnClubOfficer: false, isPlatformAdmin: false };
  assert.equal(canViewCollabProfile({ ...base, isOtherVerifiedClubOfficer: false }), false);
  assert.equal(canViewCollabProfile({ ...base, isOtherVerifiedClubOfficer: true }), true);
  assert.equal(canViewCollabProfile({ ...base, visibility: 'public', isOtherVerifiedClubOfficer: false }), true);
  assert.equal(canViewCollabProfile({ ...base, isOpen: false, visibility: 'public', isOtherVerifiedClubOfficer: true }), false);
  assert.equal(canViewCollabProfile({ ...base, isOpen: false, isOwnClubOfficer: true, isOtherVerifiedClubOfficer: false }), true);
});

test('SRS-COL-012–014: candidates need a matching tag and follow the fixed order; reasons carry no scores', () => {
  const ranked = rankCandidates(['music', 'art'], [
    { clubId: 'none', offerTags: ['venue'], sharedMembers: 9, collabBefore: true, sameSchool: true, recentWorkTitle: 'x' },
    { clubId: 'recent', offerTags: ['music'], sharedMembers: 0, collabBefore: false, sameSchool: false, recentWorkTitle: '原創曲' },
    { clubId: 'school', offerTags: ['music'], sharedMembers: 0, collabBefore: false, sameSchool: true, recentWorkTitle: null },
    { clubId: 'before', offerTags: ['music'], sharedMembers: 0, collabBefore: true, sameSchool: false, recentWorkTitle: null },
    { clubId: 'shared', offerTags: ['art'], sharedMembers: 2, collabBefore: false, sameSchool: false, recentWorkTitle: null },
    { clubId: 'two', offerTags: ['music', 'art'], sharedMembers: 0, collabBefore: false, sameSchool: false, recentWorkTitle: null },
  ]);
  assert.deepEqual(ranked.map((r) => r.clubId), ['two', 'shared', 'before', 'school', 'recent']);
  assert.deepEqual(ranked[1].reasons, ['能提供：美術', '你們有 2 位共同社員']);
  assert.ok(ranked[4].reasons.includes('近期發布過「原創曲」'));
  for (const r of ranked) for (const reason of r.reasons) assert.doesNotMatch(reason, /%|分數|排名/);
  assert.equal(rankCandidates(['music'], Array.from({ length: 12 }, (_, i) => ({
    clubId: String(i), offerTags: ['music'], sharedMembers: 0, collabBefore: false, sameSchool: false, recentWorkTitle: null,
  }))).length, COLLAB_LIMITS.candidates);
});

test('self-written offers match by text in the need note; tag order follows same-field use', () => {
  assert.deepEqual(matchCustomOffers(['天文望遠鏡', 'VR 頭盔'], '想借天文望遠鏡辦觀星'), ['天文望遠鏡']);
  assert.deepEqual(matchCustomOffers(['VR 頭盔'], '需要 vr 頭盔'), ['VR 頭盔']);
  assert.deepEqual(matchCustomOffers(['天文望遠鏡'], ''), []);
  const ranked = rankCandidates([], [
    { clubId: 'astro', offerTags: [], customHits: ['天文望遠鏡'], sharedMembers: 0, collabBefore: false, sameSchool: false, recentWorkTitle: null },
    { clubId: 'none', offerTags: ['music'], sharedMembers: 0, collabBefore: false, sameSchool: false, recentWorkTitle: null },
  ]);
  assert.deepEqual(ranked.map((r) => r.clubId), ['astro']);
  assert.deepEqual(ranked[0].reasons, ['能提供：天文望遠鏡']);
  const order = orderTagsByUse(new Map([['photography', 3], ['photo_gear', 5]]));
  assert.deepEqual(order.slice(0, 3), ['photo_gear', 'photography', 'venue']);
  assert.equal(order.length, COLLAB_TAGS.length);
});

test('SRS-COL-011: free-text roles map to tags and unmatched text is kept', () => {
  const r = mapRolesToTags(['遊戲美術', '音效配樂', 'Unity/Godot 程式', '吉祥物']);
  assert.deepEqual(r.tags.sort(), ['art', 'music', 'programming']);
  assert.deepEqual(r.unmatched, ['吉祥物']);
  // The SQL migration mirrors this keyword table.
  const migration = readFileSync(join(__dirname, '..', 'drizzle', '0006_together_collab.sql'), 'utf8');
  assert.match(migration, /原本徵求：/);
  for (const slug of r.tags) assert.ok(migration.includes(`'${slug}'`), `migration lacks ${slug}`);
});

test('SRS-COL-006 / 012: period checks', () => {
  assert.equal(isPeriodCovering(null, null, '2026-12-01'), true);
  assert.equal(isPeriodCovering('2026-12-02', null, '2026-12-01'), false);
  assert.equal(isPeriodCovering(null, '2026-11-30', '2026-12-01'), false);
  assert.equal(isPeriodExpired('2026-11-28', '2026-11-29'), true);
  assert.equal(isPeriodExpired(null, '2026-11-29'), false);
});

test('SRS-COL-070 / 072: pushes need the switch plus 150 clubs in 5 schools, max 2 per week', () => {
  assert.equal(isPushNetworkReady({ flagEnabled: true, domainOpenProfiles: 4 }), false);
  assert.equal(isPushNetworkReady({ flagEnabled: false, domainOpenProfiles: 50 }), false);
  assert.equal(isPushNetworkReady({ flagEnabled: true, domainOpenProfiles: 5 }), true);
  assert.equal(canReceivePush(1), true);
  assert.equal(canReceivePush(2), false);
});

test('SRS-COL-081: reviews go public together', () => {
  const now = new Date('2026-12-20T00:00:00Z');
  assert.equal(areReviewsPublic({ reviewCount: 1, endedAt: new Date('2026-12-10T00:00:00Z'), now }), false);
  assert.equal(areReviewsPublic({ reviewCount: 2, endedAt: new Date('2026-12-19T00:00:00Z'), now }), true);
  assert.equal(areReviewsPublic({ reviewCount: 1, endedAt: new Date('2026-12-05T00:00:00Z'), now }), true);
});

test('club_relations pair is ordered', () => {
  assert.deepEqual(relationPair('b', 'a'), { a: 'a', b: 'b', selfIsA: false });
  assert.deepEqual(relationPair('a', 'b'), { a: 'a', b: 'b', selfIsA: true });
});

test('NFR-COL-05: every proposal status has a plain label and collab UI never prints raw codes', () => {
  for (const s of collabProposalStatusEnum.enumValues) assert.ok(PROPOSAL_STATUS_LABELS[s], `no label for ${s}`);
  const dir = join(__dirname, '..', 'src', 'components', 'collab');
  for (const f of readdirSync(dir)) {
    const src = readFileSync(join(dir, f), 'utf8');
    // raw codes may appear in code, but never as JSX text between tags
    assert.doesNotMatch(src, />\s*(officers_only|open_call|pending|interested|realized|together_jam)\s*</, f);
  }
});

// ── live DB flow ────────────────────────────────────────────────────────────

test('Live DB: card visibility, candidates with reasons, proposals, open call and relations', async (t) => {
  if (!isDatabaseConfigured()) {
    t.skip('DATABASE_URL 未設定，略過合作媒合測試');
    return;
  }
  const svc = await import('../src/lib/services/collab');
  const unis = await db.select({ id: universities.id }).from(universities).limit(2);
  const [domain] = await db.select({ id: interestDomains.id }).from(interestDomains).limit(1);
  assert.ok(unis.length === 2 && domain, 'needs two universities and one domain');

  const stamp = Date.now();
  const clubIds: string[] = [];
  const userIds: string[] = [];
  try {
    const mkUser = async (name: string, uni: string, allowIntro = false) => {
      const [u] = await db
        .insert(users)
        .values({
          email: `collab-test-${name}-${stamp}@example.test`,
          displayName: `合作測試${name}`,
          universityId: uni,
          campusVerifiedAt: new Date(),
          allowIntroRequests: allowIntro,
        })
        .returning();
      userIds.push(u.id);
      return u;
    };
    const mkClub = async (name: string, uni: string) => {
      const [c] = await db
        .insert(clubs)
        .values({
          universityId: uni,
          slug: `collab-test-${name}-${stamp}`,
          name: `合作測試社${name}${stamp}`,
          category: 'academic',
          domainIds: [domain.id],
          verificationStatus: 'verified',
          isDemo: true,
        })
        .returning();
      clubIds.push(c.id);
      return c;
    };

    const officerA = await mkUser('A', unis[0].id);
    const officerB = await mkUser('B', unis[1].id);
    const bridge = await mkUser('橋', unis[0].id, true);
    const quiet = await mkUser('靜', unis[0].id, false);
    const clubA = await mkClub('甲', unis[0].id);
    const clubB = await mkClub('乙', unis[1].id);

    await db.insert(clubMemberships).values([
      { clubId: clubA.id, userId: officerA.id, role: 'owner' },
      { clubId: clubB.id, userId: officerB.id, role: 'owner' },
      { clubId: clubA.id, userId: bridge.id, role: 'member' },
      { clubId: clubB.id, userId: bridge.id, role: 'member' },
      { clubId: clubA.id, userId: quiet.id, role: 'member' },
      { clubId: clubB.id, userId: quiet.id, role: 'member' },
    ]);

    // P1: officers-only card is a 404 for guests and plain members, visible to other officers.
    await svc.saveProfile({
      clubId: clubB.id,
      userId: officerB.id,
      input: {
        is_open: true,
        visibility: 'officers_only',
        offer_tags: ['music'],
        offer_custom: ['天文望遠鏡'],
        seek_tags: ['art'],
        formats: ['joint_event'],
        available_from: null,
        available_until: null,
        pitch: '有錄音室',
        showcase: [],
        push_enabled: true,
      },
    });
    assert.equal(await svc.readProfileForViewer({ slug: clubB.slug, viewer: null }), null);
    assert.equal(
      await svc.readProfileForViewer({ slug: clubB.slug, viewer: { id: bridge.id, platformRole: 'user' } }),
      null
    );
    const seen = await svc.readProfileForViewer({ slug: clubB.slug, viewer: { id: officerA.id, platformRole: 'user' } });
    assert.deepEqual(seen?.profile.offer_tags, ['music']);

    // P2: a jam gap lists club B with plain-text reasons.
    const [jam] = await db
      .insert(togetherJams)
      .values({
        hostClubId: clubA.id,
        domainId: domain.id,
        createdBy: officerA.id,
        title: '合作測試 Jam',
        summary: '測試用跨校共作企劃',
        collabFormat: '線上共創',
        deadlineAt: new Date(Date.now() + 14 * 86400000),
      })
      .returning();
    const { candidates } = await svc.saveNeed({
      clubId: clubA.id,
      userId: officerA.id,
      targetType: 'together_jam',
      targetId: jam.id,
      tags: ['music'],
      note: '',
    });
    const cand = candidates.find((c) => c.club.id === clubB.id);
    assert.ok(cand, 'club B should be a candidate');
    assert.ok(cand.reasons.includes('能提供：配樂'));
    assert.ok(cand.reasons.includes('你們有 2 位共同社員'));

    // A note naming a self-written offer finds the club even with no tag.
    const byNote = await svc.saveNeed({
      clubId: clubA.id,
      userId: officerA.id,
      targetType: 'together_jam',
      targetId: jam.id,
      tags: [],
      note: '想借天文望遠鏡',
    });
    assert.ok(byNote.candidates.some((c) => c.club.id === clubB.id && c.reasons.includes('能提供：天文望遠鏡')));
    // 「這些社團在找你」: club B sees club A's need.
    const seeking = await svc.needsSeekingClub(clubB.id);
    assert.ok(seeking.some((n) => n.club.id === clubA.id && n.matched.includes('天文望遠鏡')));

    // P3: only the opted-in shared member is named.
    const shared = await svc.sharedMembers(clubA.id, clubB.id);
    assert.equal(shared.count, 2);
    assert.deepEqual(shared.named.map((m) => m.user_id), [bridge.id]);

    // P3: proposal, one pending per pair, contacts open after interest.
    const proposal = await svc.createProposal({
      fromClubId: clubA.id,
      toClubId: clubB.id,
      userId: officerA.id,
      what: '一起辦配樂放映會',
      needTags: ['music'],
      plannedPeriod: '12 月',
      refType: null,
      refId: null,
    });
    await assert.rejects(
      svc.createProposal({
        fromClubId: clubA.id,
        toClubId: clubB.id,
        userId: officerA.id,
        what: '再提一次看看',
        needTags: ['music'],
        plannedPeriod: null,
        refType: null,
        refId: null,
      }),
      (e: { status?: number }) => e.status === 429
    );
    await assert.rejects(
      svc.respondProposal({ proposalId: proposal.id, userId: officerA.id, action: 'interested' }),
      (e: { status?: number }) => e.status === 403
    );
    await svc.respondProposal({ proposalId: proposal.id, userId: officerB.id, action: 'interested' });
    const inboxA = await svc.listInbox(clubA.id);
    const sent = inboxA.proposals.find((p) => p.id === proposal.id);
    assert.equal(sent?.status, 'interested');
    assert.ok(Array.isArray(sent?.other_contacts));

    // P2: open call to same-domain clubs at other schools; joining co-signs and records the relation.
    const targets = await svc.openCallTargets({ clubId: clubA.id, targetType: 'together_jam', targetId: jam.id });
    assert.ok(targets.clubs.some((c) => c.club.id === clubB.id));
    await svc.sendOpenCalls({
      clubId: clubA.id,
      userId: officerA.id,
      targetType: 'together_jam',
      targetId: jam.id,
      toClubIds: [clubB.id],
    });
    const inboxB = await svc.listInbox(clubB.id);
    const call = inboxB.proposals.find((p) => p.kind === 'open_call' && p.direction === 'incoming');
    assert.ok(call);
    await svc.respondProposal({ proposalId: call.id, userId: officerB.id, action: 'interested' });

    const [link] = await db
      .select()
      .from(coClubLinks)
      .where(and(eq(coClubLinks.targetType, 'together_jam'), eq(coClubLinks.targetId, jam.id)));
    assert.equal(link?.status, 'accepted');
    const rel = await svc.listRelations(clubA.id);
    assert.equal(rel[0]?.other_club.id, clubB.id);
    assert.ok(rel[0].collab_count >= 1);
    const [relRow] = await db.select().from(clubRelations).where(inArray(clubRelations.clubAId, [clubA.id, clubB.id]));
    assert.ok(relRow);
    // the interested proposal between the two clubs is now realized (SRS-COL-036)
    const after = await svc.listInbox(clubA.id);
    assert.equal(after.proposals.find((p) => p.id === proposal.id)?.status, 'realized');
  } finally {
    if (clubIds.length) await db.delete(clubs).where(inArray(clubs.id, clubIds));
    if (userIds.length) await db.delete(users).where(inArray(users.id, userIds));
  }
});
