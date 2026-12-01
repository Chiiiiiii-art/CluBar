import r2 from '../../public/rec/r2/manifest.json';
import r3 from '../../public/rec/r3/manifest.json';
import type { Manifest, RecEvent } from '../components/Recording';

// R2（AI 草稿）、R3（卡位）錄影資料。scripts/rec-r2.mjs、rec-r3.mjs 產生；座標是錄影當下 1280×800 視窗 CSS px。
const mk = (dir: string, m: unknown) => {
  const src = { dir, m: m as Manifest };
  const ev = (type: string, name?: string): RecEvent => {
    const e = src.m.events.find((x) => x.type === type && (!name || x.name === name));
    if (!e) throw new Error(`${dir} manifest 缺少事件 ${type} ${name ?? ''}`);
    return e;
  };
  return { src, ev, t: (type: string, name?: string) => ev(type, name).t, box: (name: string) => ev('box', name).box! };
};
export const R2 = mk('rec/r2', r2);
export const R3 = mk('rec/r3', r3);
