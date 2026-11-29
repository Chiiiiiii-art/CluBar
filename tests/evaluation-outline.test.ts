import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { closeDb } from '../src/db';
import { buildEvaluationOutline, type EvaluationPack } from '../src/lib/services/evaluation';

after(async () => {
  await closeDb();
});

const pack: EvaluationPack = {
  club: { id: 'c', slug: 'ncu-photo', name: '攝影社', category: 'arts', university_name: '中央大學', university_short_name: '中央' },
  period: { from_date: '2026-05-01', to_date: '2027-05-31' },
  generated_at: '2026-11-29',
  active_officers: [{ display_name: '林同學', role: 'owner', title: null }],
  events: [
    { id: '1', short_code: 'a', title: '暗房體驗', starts_at: '2026-10-01T11:00:00Z', location_text: 'B1', learning_hours_category: 'art', learning_hours_count: 2, going_count: 10, attended_count: 8, is_co_hosted: true, partner_or_host_club: '美術社' },
    { id: '2', short_code: 'b', title: '街拍', starts_at: '2026-11-01T11:00:00Z', location_text: '中大湖', learning_hours_category: 'none', learning_hours_count: 0, going_count: 3, attended_count: 0, is_co_hosted: false, partner_or_host_club: null },
  ],
  posts: [{ id: 'p', post_kind: 'wip_work', headline: '夜色松林', published_at: '2026-10-02' }],
  album_photos: [],
  archive_files: [{ id: 'f', category: 'finance_ledger', title: '帳', occurred_on: '2026-10-15', mime_type: 'x', size_bytes: 1 }],
  latest_pitfall_note: null,
};

test('buildEvaluationOutline', () => {
  const o = buildEvaluationOutline(pack, new Date('2026-11-29T00:00:00Z'));
  const early = buildEvaluationOutline(pack, new Date('2026-10-15T00:00:00Z'));
  assert.ok(!early.missing.some((m) => m.includes('沒有簽到紀錄')), 'future events are not flagged');
  assert.equal(o.summary[0], '2026-05-01 至 2027-05-31，攝影社共辦理 2 場活動，累計出席 8 人次。');
  assert.ok(o.summary.some((s) => s.includes('美術社')));
  assert.ok(o.missing.includes('尚未上傳「會議記錄」'));
  assert.ok(!o.missing.includes('尚未上傳「經費收支核銷」'));
  assert.ok(o.missing.some((m) => m.includes('沒有簽到紀錄')));
  assert.equal(o.slides.length, 6);
  assert.ok(o.slides[0].bullets[0].startsWith('藝文'));
  assert.equal(o.slides[1].bullets[0], '社長：林同學');
  const text = JSON.stringify(o);
  assert.ok(!/\b(owner|arts|finance_ledger|wip_work)\b/.test(text), 'no raw enum values');
});
