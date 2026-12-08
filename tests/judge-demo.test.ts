import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isJudgeDemoEmail, isJudgeDemoWriteAllowed, JUDGE_DEMO_EMAIL } from '../src/lib/judge-demo';

test('reads are always allowed', () => {
  assert.equal(isJudgeDemoWriteAllowed('GET', '/api/clubs/ncu-art/evaluation/export'), true);
});

test('demo-safe writes are allowed', () => {
  assert.equal(isJudgeDemoWriteAllowed('POST', '/api/ai/draft-from-raw'), true);
  assert.equal(isJudgeDemoWriteAllowed('POST', '/api/events/ncu-art-01/poll-vote'), true);
  assert.equal(isJudgeDemoWriteAllowed('POST', '/api/events/ncu-art-01/rsvp'), true);
  assert.equal(isJudgeDemoWriteAllowed('POST', '/api/auth/signout'), true);
});

test('writes that change shared club data are blocked', () => {
  for (const [m, p] of [
    ['POST', '/api/clubs/ncu-art/handovers'],
    ['DELETE', '/api/clubs/ncu-art/members'],
    ['PATCH', '/api/clubs/ncu-art'],
    ['POST', '/api/clubs/ncu-art/events'],
    ['POST', '/api/clubs/ncu-art/posts'],
    ['PUT', '/api/clubs/ncu-art/publish-channels'],
    ['PATCH', '/api/collab/radar/abc'],
    ['POST', '/api/collab/proposals'],
    ['POST', '/api/events/ncu-art-01/rsvp/extra'],
    ['POST', '/clubs/ncu-art/manage'],
  ]) {
    assert.equal(isJudgeDemoWriteAllowed(m, p), false, `${m} ${p}`);
  }
});

test('demo email match is case-insensitive', () => {
  assert.equal(isJudgeDemoEmail(JUDGE_DEMO_EMAIL.toUpperCase()), true);
  assert.equal(isJudgeDemoEmail('someone@ncu.edu.tw'), false);
  assert.equal(isJudgeDemoEmail(undefined), false);
});
