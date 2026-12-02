import assert from 'node:assert/strict';
import test from 'node:test';
import { checkSubtitles } from '../video/src/subtitle-rules';
import { BEATS, DEMO_NOTE, V6_SUBS, V6_TOTAL, beatStart } from '../video/src/v6/copy';

// 分鏡表（context.md「時間軸與分鏡」）：id、起點、字幕全文（去掉「／」）
const TABLE: [string, number, string][] = [
  ['open', 0.0, '找社團，不如玩社團'],
  ['s-who', 5.0, '小安想找人一起畫畫……但他能去哪裡找？'],
  ['s-before', 10.3, 'Dcard、IG 都翻過，還是不知道哪一社收新手'],
  ['s-now1', 16.5, '社團聚，一句話幫你找'],
  ['s-ai', 21.5, '你說「沒基礎」，AI 找到寫著「零基礎」的社課'],
  ['s-rsvp', 28.5, '時間、地點、費用一頁看完'],
  ['s-compare', 34.0, '想去的社團在哪，一句話搞定'],
  ['o-who', 38.0, '阿哲接下美術社，前社長下個月就畢業了'],
  ['o-before', 43.1, '其他的，只能一直問前社長'],
  ['o-box1', 50.1, '權限和歷屆活動，跟著職位一起交接'],
  ['o-box2', 56.1, '這學期要跑的流程，學長姐早就留了提醒'],
  ['o-box3', 62.1, '海報漏寫的，AI 先幫你抓出來'],
  ['o-compare', 69.1, '前社長畢業了，社團還記得'],
  ['close', 73.6, '找社團，不如玩社團'],
  ['end', 78.1, '社團聚｜掃碼試試看'],
];

test('字幕通過 checkSubtitles（含拆行後的 minHold）', () => {
  assert.doesNotThrow(() => checkSubtitles(V6_SUBS));
});

test('總長 82.6 秒', () => {
  assert.ok(Math.abs(V6_TOTAL - 82.6) < 1e-6);
});

test('15 拍順序、起點、字幕全文照分鏡表', () => {
  assert.deepEqual(BEATS.map((b) => b.id), TABLE.map((r) => r[0]));
  for (const [id, start, text] of TABLE) {
    assert.ok(Math.abs(beatStart(id) - start) < 1e-6, `${id} 起點`);
    const beat = BEATS.find((b) => b.id === id)!;
    assert.equal(beat.lines.join(''), text, `${id} 字幕`);
  }
});

test('角落出處 C1／C2／C3／C4', () => {
  const note = (id: string) => BEATS.find((b) => b.id === id)!.note;
  assert.equal(note('s-before'), '中央大學 119 個社團的官方簡介，寫到「零基礎」的：0 個');
  assert.equal(note('o-before'), '3 位社團幹部訪談都提到');
  assert.equal(note('s-compare'), '錄影實測');
  assert.equal(DEMO_NOTE, '示範資料');
  for (const id of ['s-now1', 's-ai', 's-rsvp', 'o-box1', 'o-box2', 'o-box3']) assert.equal(note(id), DEMO_NOTE);
});
