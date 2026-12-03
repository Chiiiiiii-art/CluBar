import React from 'react';
import { AbsoluteFill, Audio, interpolate, staticFile } from 'remotion';
import { MUSIC } from '../timeline';
import { color, dotPaper } from '../tokens';
import { fontFamily } from '../font';
import { useT } from '../time';
import { Subtitles } from '../components/Subtitle';
import { ChannelHop } from '../components/ChannelHop';
import { HandoverBox } from '../components/HandoverBox';
import { CompareCard } from '../components/CompareCard';
import { PersonTag } from '../components/PersonTag';
import { Texture, useDrift } from '../components/Texture';
import { EndCard } from '../components/EndCard';
import { V6_SUBS, V6_TOTAL, beatStart } from './copy';
import { FPS, N_SECONDS, Beat, Stash, beat, hl } from './shared';
import { SNow1, SAi, SRsvp } from './beats-student';
import { OBox1, OBox2, OBox3 } from './beats-officer';
import { Open, Close } from './beats-bookends';

export { N_SECONDS };

/** 學生錄影拍的字幕放右側（大字）；其他拍用下方字幕膠囊 */
const inSide = (s: { start: number }) => s.start >= beatStart('s-now1') && s.start < beatStart('s-compare');
const sideSubs = V6_SUBS.filter(inSide);
const bottomSubs = V6_SUBS.filter((s) => !inSide(s));

const SideSubs: React.FC = () => {
  const t = useT();
  const s = sideSubs.find((x) => t >= x.start && t < x.end);
  if (!s) return null;
  const o = interpolate(t, [s.start, s.start + 0.15, s.end - 0.15, s.end], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div style={{ position: 'absolute', left: 860, width: 960, top: 0, bottom: 0, display: 'flex', alignItems: 'center', opacity: o }}>
      <div
        style={{
          fontFamily, fontWeight: 700, fontSize: 76, lineHeight: 1.4, textWrap: 'balance', color: color.fg, background: color.surface, border: `3px solid ${color.borderInk}`,
          boxShadow: `6px 6px 0 ${color.fg}`, borderRadius: 40, padding: '36px 56px 40px',
        }}
      >
        {hl(s.text)}
      </div>
    </div>
  );
};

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
    <Beat id="s-who"><PersonTag name="小安" tag={beat('s-who').labels![0]} /></Beat>
    <Beat id="s-before"><ChannelHop at={0} /></Beat>
    <Beat id="s-now1"><SNow1 /></Beat>
    <Beat id="s-ai"><SAi /></Beat>
    <Beat id="s-rsvp"><SRsvp /></Beat>
    <Beat id="s-compare"><CompareCard before="Dcard、IG：不知道哪一社收新手" after={`一句話：找到美術社，${N_SECONDS} 秒報名`} at={0} /></Beat>
    <Beat id="o-who"><PersonTag name="阿哲" tag={beat('o-who').labels![0]} /></Beat>
    <Beat id="o-before">
      <HandoverBox items={beat('o-before').labels![0].split('／')} asks={beat('o-before').labels![1].split('／') as [string, string, string]} done={0} />
    </Beat>
    <Beat id="o-box1"><OBox1 /></Beat>
    <Beat id="o-box2"><OBox2 /></Beat>
    <Beat id="o-box3"><OBox3 /></Beat>
    <Beat id="o-compare">
      <div style={{ position: 'absolute', inset: 0, transform: 'translateY(120px)' }}><CompareCard before="以前：一直問前社長" after="現在：社團自己記得" at={0} /></div>
      <Stash start={0} end={99} done={3} settled />
    </Beat>
    <Beat id="close"><Close /></Beat>
    <Beat id="end"><EndCard url="clubar-kappa.vercel.app" qrSrc="brand/qr-v6.png" /></Beat>
    <Texture />
    <Subtitles subs={bottomSubs} />
    <SideSubs />
    <V6Music />
  </AbsoluteFill>
  );
};
