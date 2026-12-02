import assert from 'node:assert/strict';
import test from 'node:test';
import { charCount, checkSubtitles, minHold } from '../video/src/subtitle-rules';

test('charCount: 空白不算，標點算', () => {
  assert.equal(charCount('Dcard、IG 都翻過，'), 12);
});

test('minHold = 字數 ÷ 4.5 ＋ 0.5', () => {
  assert.ok(Math.abs(minHold('找社團，不如玩社團') - (9 / 4.5 + 0.5)) < 1e-9);
});

test('checkSubtitles: 17 字丟錯', () => {
  assert.throws(() => checkSubtitles([{ start: 0, end: 10, text: '一二三四五六七八九十一二三四五六七' }]), /超過 16 字/);
});

test('checkSubtitles: 停留太短丟錯', () => {
  assert.throws(() => checkSubtitles([{ start: 0, end: 1, text: '找社團，不如玩社團' }]), /停留太短/);
});

test('checkSubtitles: 重疊丟錯、合法通過', () => {
  assert.throws(
    () => checkSubtitles([{ start: 0, end: 3, text: '你好' }, { start: 2, end: 5, text: '再見' }]),
    /重疊/,
  );
  assert.doesNotThrow(() => checkSubtitles([{ start: 0, end: 3, text: '你好' }]));
});
