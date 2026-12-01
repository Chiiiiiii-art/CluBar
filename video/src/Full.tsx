import React from 'react';
import { AbsoluteFill, Audio, interpolate, staticFile } from 'remotion';
import { ACT, FPS, MUSIC } from './timeline';
import { dotPaper } from './tokens';
import { checkSubtitles, Subtitles } from './components/Subtitle';
import { CornerNote, SOURCE_119, SourceNote } from './components/Notes';
import { Act1 } from './scenes/Act1';
import { R1Search } from './scenes/Act2';
import { Act3 } from './scenes/Act3';
import { Act4 } from './scenes/Act4';
import { Act5 } from './scenes/Act5';

// 分鏡 video/plan/04-storyboard.md 第 3 節。checkSubtitles 在載入時驗停留秒數，不合就渲染失敗。
// 剪點吸附規則與配樂常數集中在 src/timeline.ts（snap／CUT／MUSIC）。字幕不吸附、只可加長。
export const SUBS = checkSubtitles([
  { start: 0.5, end: 4.0, text: '中大名單上有 119 個社團' },
  { start: 4.0, end: 7.0, text: '76 個近三個月還在發文' },
  { start: 7.3, end: 10.5, text: '其中從學校名單點得進去的' },
  { start: 10.5, end: 14.0, text: '只有 42 個' },
  { start: 14.5, end: 18.5, text: '沒留連結的，要先知道名字才搜' },
  { start: 21.0, end: 23.5, text: '不用知道名字' },
  { start: 23.5, end: 26.5, text: '說一句話，AI 幫你找' },
  { start: 28.0, end: 31.5, text: '創遊社、美術社，一次找到' },
  { start: 34.0, end: 37.5, text: '近期活動也找得到' },
  { start: 44.5, end: 47.5, text: 'AI 照海報先填好' },
  { start: 47.5, end: 50.5, text: '沒寫的，提醒你補' },
  { start: 53.5, end: 56.5, text: '開始時間由幹部填' },
  { start: 58.5, end: 61.5, text: '確認過，再發布' },
  { start: 63.0, end: 66.0, text: '零基礎、非社員都能來' },
  { start: 67.5, end: 70.5, text: '想去，就卡位' },
  { start: 74.5, end: 78.0, text: '這格，留給你們' },
]);

const db = (v: number) => 10 ** (v / 20);
/** 音量包絡（影片秒數）：開頭淡入 → 第一幕壓低 → 20.0 進拍回到基準 → 81–82 淡出 */
const musicVolume = (frame: number) => {
  const t = frame / FPS;
  const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
  const level = interpolate(t, [ACT.a2 - 0.6, ACT.a2], [db(MUSIC.act1Db), db(MUSIC.bodyDb)], clamp);
  const fade = interpolate(t, [0, MUSIC.fadeIn, ACT.end - MUSIC.fadeOutSec, ACT.end], [0, 1, 1, 0], clamp);
  return level * fade;
};

/**
 * 配樂。fromFrame＝這段輸出從全片第幾格開始（Sample 用 420）。
 * 不把 Audio 放進負 from 的 Sequence：實測 volume 回呼的 frame 會從 0 起算，包絡會錯位。
 */
export const Music: React.FC<{ fromFrame?: number }> = ({ fromFrame = 0 }) => (
  <Audio src={staticFile(MUSIC.file)} trimBefore={Math.round(MUSIC.offset * FPS) + fromFrame} volume={(f) => musicVolume(f + fromFrame)} />
);

export const Full: React.FC = () => (
  <>
    <FullPicture />
    <Music />
  </>
);

export const FullPicture: React.FC = () => (
  <AbsoluteFill style={dotPaper}>
    <Act1 />
    <R1Search />
    <Act3 />
    <Act4 />
    <Act5 />
    <SourceNote start={0.5} end={20} text={SOURCE_119} />
    <SourceNote start={ACT.a5 + 4} end={ACT.end} text={SOURCE_119} />
    <CornerNote start={ACT.a2 + 5} end={ACT.a3} />
    <CornerNote start={ACT.a3 + 2} end={ACT.a3 + 13.5} />
    <CornerNote start={ACT.a4 + 4} end={ACT.a4 + 8.5} />
    <Subtitles subs={SUBS} />
  </AbsoluteFill>
);
