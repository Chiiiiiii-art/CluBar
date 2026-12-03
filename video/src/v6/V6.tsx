import React from 'react';
import { AbsoluteFill, Audio, interpolate, staticFile } from 'remotion';
import { MUSIC } from '../timeline';
import { dotPaper } from '../tokens';
import { Subtitles } from '../components/Subtitle';
import { Texture, useDrift } from '../components/Texture';
import { V6_SUBS, V6_TOTAL } from './copy';
import { FPS, N_SECONDS, Beat } from './shared';
import { SNow1, SAi, SRsvp, SCompare, SideSubs, inSide } from './beats-student';
import { OBefore, OBox1, OBox2, OBox3, OCompare } from './beats-officer';
import { Open, SWho, SBefore, OWho, Close, End } from './beats-bookends';

export { N_SECONDS };

const bottomSubs = V6_SUBS.filter((s) => !inSide(s));

const db = (v: number) => 10 ** (v / 20);
const V6Music: React.FC = () => (
  <Audio
    src={staticFile(MUSIC.file)}
    trimBefore={Math.round(MUSIC.offset * FPS)}
    volume={(f) =>
      db(MUSIC.bodyDb) * interpolate(f / FPS, [0, MUSIC.fadeIn, V6_TOTAL - MUSIC.fadeOutSec, V6_TOTAL], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
    }
  />
);

export const V6: React.FC = () => {
  const drift = useDrift();
  return (
  <AbsoluteFill style={{ ...dotPaper, ...drift }}>
    <Beat id="open"><Open /></Beat>
    <Beat id="s-who"><SWho /></Beat>
    <Beat id="s-before"><SBefore /></Beat>
    <Beat id="s-now1"><SNow1 /></Beat>
    <Beat id="s-ai"><SAi /></Beat>
    <Beat id="s-rsvp"><SRsvp /></Beat>
    <Beat id="s-compare"><SCompare /></Beat>
    <Beat id="o-who"><OWho /></Beat>
    <Beat id="o-before"><OBefore /></Beat>
    <Beat id="o-box1"><OBox1 /></Beat>
    <Beat id="o-box2"><OBox2 /></Beat>
    <Beat id="o-box3"><OBox3 /></Beat>
    <Beat id="o-compare"><OCompare /></Beat>
    <Beat id="close"><Close /></Beat>
    <Beat id="end"><End /></Beat>
    <Texture />
    <Subtitles subs={bottomSubs} />
    <SideSubs />
    <V6Music />
  </AbsoluteFill>
  );
};
