import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProposalDraftFromRadar,
  computeComplementScore,
  computeSourceHash,
  isComplementCandidate,
  isOverlapCandidate,
  validateRadarEvidence,
} from '../src/lib/collab-radar';
import { COLLAB_LIMITS } from '../src/lib/collab';

test('computeComplementScore rewards theme similarity and penalizes overly similar skills', () => {
  const complementary = computeComplementScore(0.75, 0.25);
  const redundant = computeComplementScore(0.75, 0.85);
  assert.ok(complementary > redundant);
  assert.ok(isComplementCandidate(0.75, 0.25));
  assert.equal(isComplementCandidate(0.75, 0.85), false);
  assert.equal(isComplementCandidate(0.3, 0.2), false);
});

test('isOverlapCandidate checks theme similarity threshold', () => {
  assert.equal(isOverlapCandidate(0.65), true);
  assert.equal(isOverlapCandidate(0.82), true);
  assert.equal(isOverlapCandidate(0.64), false);
});

test('validateRadarEvidence returns real artifact and rejects hallucinated IDs', () => {
  const allowed = new Map([
    ['post-1', { id: 'post-1', title: '秋季手作塔試做', url: '/posts/post-1' }],
  ]);

  const valid = validateRadarEvidence('post-1', allowed);
  assert.deepEqual(valid, { id: 'post-1', title: '秋季手作塔試做', url: '/posts/post-1' });
  assert.equal(validateRadarEvidence('hallucinated-999', allowed), null);
  assert.equal(validateRadarEvidence(null, allowed), null);
});

test('buildProposalDraftFromRadar formats open-ended icebreaker and caps length at proposalWhat limit', () => {
  const short = buildProposalDraftFromRadar('郊山帶隊 × 現場演出');
  assert.ok(short.includes('「郊山帶隊 × 現場演出」'));
  assert.ok(short.length <= COLLAB_LIMITS.proposalWhat);

  const longTitle = '超長切入點'.repeat(50);
  const capped = buildProposalDraftFromRadar(longTitle);
  assert.ok(capped.length <= COLLAB_LIMITS.proposalWhat);
  assert.ok(capped.endsWith('…'));
});

test('computeSourceHash is deterministic and sensitive to artifact changes', () => {
  const h1 = computeSourceHash(['烘焙社', 'post-1:2026-11-01']);
  const h2 = computeSourceHash(['烘焙社', 'post-1:2026-11-01']);
  const h3 = computeSourceHash(['烘焙社', 'post-2:2026-11-02']);
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
});
