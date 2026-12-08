import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstPerClub } from '../src/lib/membership-dedupe';

test('keeps the first row per club, in order', () => {
  const rows = [
    { clubId: 'art', role: 'owner' },
    { clubId: 'photo', role: 'editor' },
    { clubId: 'art', role: 'alumni' },
    { clubId: 'art', role: 'alumni' },
  ];
  assert.deepEqual(firstPerClub(rows), [
    { clubId: 'art', role: 'owner' },
    { clubId: 'photo', role: 'editor' },
  ]);
});
