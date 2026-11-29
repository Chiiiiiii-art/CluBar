import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { closeDb } from '../src/db';
import { describeEventChange } from '../src/lib/services/events';

after(async () => {
  await closeDb();
});

const base = { startsAt: new Date('2026-12-01T11:00:00Z'), locationText: '志道樓二樓', status: 'open' };

test('describeEventChange', () => {
  assert.equal(describeEventChange(base, { ...base }), null);
  assert.equal(describeEventChange(base, { ...base, status: 'cancelled' }), '活動取消了。');
  assert.equal(describeEventChange(base, { ...base, locationText: '游藝館 306' }), '地點改為 游藝館 306。');
  const moved = describeEventChange(base, { ...base, startsAt: new Date('2026-12-02T11:00:00Z'), locationText: '游藝館 306' });
  assert.match(moved ?? '', /^時間改為 .*12.*02.*19:00，地點改為 游藝館 306。$/);
  assert.equal(describeEventChange(base, { ...base, startsAt: null }), '時間改為待定。');
});
