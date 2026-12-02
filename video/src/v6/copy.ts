import { type Sub, minHold } from '../subtitle-rules';

/** C4：所有錄影畫面的角落出處 */
export const DEMO_NOTE = '示範資料';

type Beat = { id: string; dur: number; lines: string[]; labels?: string[]; note?: string };

/** 依 context.md 分鏡表；lines 是拆好的字幕，labels 是 B 標籤／圖例，note 是角落出處 */
export const BEATS: Beat[] = [
  { id: 'open', dur: 5.0, lines: ['找社團，不如玩社團'], labels: ['社團聚｜專屬於社團的社團'] },
  { id: 's-who', dur: 5.3, lines: ['小安想找人一起畫畫……', '但他能去哪裡找？'], labels: ['大一，開學第二週'] },
  {
    id: 's-before',
    dur: 6.2,
    lines: ['Dcard、IG 都翻過，', '還是不知道哪一社收新手'],
    note: '中央大學 119 個社團的官方簡介，寫到「零基礎」的：0 個',
  },
  { id: 's-now1', dur: 5.0, lines: ['社團聚，一句話幫你找'], note: DEMO_NOTE },
  { id: 's-ai', dur: 7.0, lines: ['你說「沒基礎」，', 'AI 找到寫著「零基礎」的社課'], note: DEMO_NOTE },
  { id: 's-rsvp', dur: 5.5, lines: ['時間、地點、費用一頁看完'], note: DEMO_NOTE },
  { id: 's-compare', dur: 4.0, lines: ['想去的社團在哪，一句話搞定'], note: '錄影實測' },
  { id: 'o-who', dur: 5.1, lines: ['阿哲接下美術社，', '前社長下個月就畢業了'], labels: ['接任當天'] },
  {
    id: 'o-before',
    dur: 7.0,
    lines: ['其他的，只能一直問前社長'],
    labels: ['出納盒／帳本／一頁說明', '發文權限？／學校流程？／新生想知道什麼？', '？＝還要問人的事'],
    note: '3 位社團幹部訪談都提到',
  },
  { id: 'o-box1', dur: 6.0, lines: ['權限和歷屆活動，跟著職位一起交接'], note: DEMO_NOTE },
  { id: 'o-box2', dur: 6.0, lines: ['這學期要跑的流程，', '學長姐早就留了提醒'], note: DEMO_NOTE },
  { id: 'o-box3', dur: 7.0, lines: ['海報漏寫的，AI 先幫你抓出來'], note: DEMO_NOTE },
  { id: 'o-compare', dur: 4.5, lines: ['前社長畢業了，社團還記得'] },
  { id: 'close', dur: 4.5, lines: ['找社團，不如玩社團'] },
  { id: 'end', dur: 4.5, lines: ['社團聚｜掃碼試試看'] },
];

const starts = new Map<string, number>();
let acc = 0;
for (const b of BEATS) {
  starts.set(b.id, acc);
  acc += b.dur;
}

export const V6_TOTAL = acc;
export const beatStart = (id: string) => {
  const t = starts.get(id);
  if (t === undefined) throw new Error(`沒有這一拍：${id}`);
  return t;
};

/** 一行＝整拍；兩行＝前句停 minHold，後句接到拍尾 */
export const V6_SUBS: Sub[] = BEATS.flatMap((b) => {
  const s = beatStart(b.id);
  const e = s + b.dur;
  if (b.lines.length === 1) return [{ start: s, end: e, text: b.lines[0] }];
  const mid = s + minHold(b.lines[0]);
  return [
    { start: s, end: mid, text: b.lines[0] },
    { start: mid, end: e, text: b.lines[1] },
  ];
});
