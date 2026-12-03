import React from 'react';
import { AbsoluteFill } from 'remotion';
import { dotPaper } from '../tokens';
import { Subtitles } from '../components/Subtitle';
import { Texture, useDrift } from '../components/Texture';
import { V6Audio } from './V6Sfx';
import { V6_SUBS, beatStart } from './copy';
import { N_SECONDS, Beat, type BeatOpts } from './shared';
import { SNow1, SAi, SRsvp, SCompare, SideSubs, inSide, STUDENT_OPTS } from './beats-student';
import { OBefore, OBox1, OBox2, OBox3, OCompare, OFFICER_OPTS } from './beats-officer';
import { Open, SWho, SBefore, OWho, Close, End, BOOKEND_OPTS } from './beats-bookends';

/** 每拍的 Beat 設定（cam、overlap）由各段檔案自己提供，三段可平行修改 */
const OPTS: Record<string, BeatOpts> = { ...BOOKEND_OPTS, ...STUDENT_OPTS, ...OFFICER_OPTS };

export { N_SECONDS };

// close 拍的品牌句已畫成畫面大標，不再重複出字幕膠囊
const bottomSubs = V6_SUBS.filter((s) => !inSide(s) && s.start !== beatStart('close'));


export const V6: React.FC = () => {
  const drift = useDrift();
  return (
  <AbsoluteFill style={{ ...dotPaper, ...drift }}>
    <Beat id="open" {...OPTS['open']}><Open /></Beat>
    <Beat id="s-who" {...OPTS['s-who']}><SWho /></Beat>
    <Beat id="s-before" {...OPTS['s-before']}><SBefore /></Beat>
    <Beat id="s-now1" {...OPTS['s-now1']}><SNow1 /></Beat>
    <Beat id="s-ai" {...OPTS['s-ai']}><SAi /></Beat>
    <Beat id="s-rsvp" {...OPTS['s-rsvp']}><SRsvp /></Beat>
    <Beat id="s-compare" {...OPTS['s-compare']}><SCompare /></Beat>
    <Beat id="o-who" {...OPTS['o-who']}><OWho /></Beat>
    <Beat id="o-before" {...OPTS['o-before']}><OBefore /></Beat>
    <Beat id="o-box1" {...OPTS['o-box1']}><OBox1 /></Beat>
    <Beat id="o-box2" {...OPTS['o-box2']}><OBox2 /></Beat>
    <Beat id="o-box3" {...OPTS['o-box3']}><OBox3 /></Beat>
    <Beat id="o-compare" {...OPTS['o-compare']}><OCompare /></Beat>
    <Beat id="close" {...OPTS['close']}><Close /></Beat>
    <Beat id="end" {...OPTS['end']}><End /></Beat>
    <Texture />
    <Subtitles subs={bottomSubs} />
    <SideSubs />
    <V6Audio />
  </AbsoluteFill>
  );
};
