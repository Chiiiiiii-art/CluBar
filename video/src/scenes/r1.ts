import manifest from '../../public/rec/r1/manifest.json';
import type { Manifest } from '../components/Recording';

// R1 語意探索錄影（scripts/rec-r1.mjs 產生）。時間是錄影的虛擬秒數；座標是 1280×800 CSS px（捲動後的視窗座標）。
export const R1 = { dir: 'rec/r1', m: manifest as unknown as Manifest };
const ev = (type: string, name?: string) => R1.m.events.find((e) => e.type === type && (!name || e.name === name))!;
export const R1_EVENTS = {
  clickSearchbox: ev('click', 'searchbox').t,
  typeStart: ev('typeStart').t,
  typeEnd: ev('typeEnd').t,
  clickSearch: ev('click', 'searchButton').t,
  streamResult: ev('streamResult').t,
  scrolled: ev('scrolled').t,
  scrollBack: ev('scrollBack').t, // 捲回分頁鈕（成片不用）
  eventsTabBox: ev('box', 'eventsTab').t, // 游標開始移向「近期活動」
  clickEvents: ev('click', 'eventsTab').t,
  eventsResult: ev('eventsResult').t,
  end: ev('end').t,
  cards: [0, 1, 2].map((i) => ev('box', `streamCard${i}`).box!),
  card0: ev('box', 'streamCard0').box!,
  artEventCard: ev('box', 'artEventCard').box!,
};
