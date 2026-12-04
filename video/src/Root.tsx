import React from 'react';
import { Composition, Sequence } from 'remotion';
import { Full, FullPicture, Music } from './Full';
import { ACT } from './timeline';
import { ChannelHop } from './components/ChannelHop';
import { HandoverBox } from './components/HandoverBox';
import { CompareCard } from './components/CompareCard';
import { PersonTag } from './components/PersonTag';
import { EndCard } from './components/EndCard';
import { checkSubtitles } from './subtitle-rules';
import { V6 } from './v6/V6';
import { V6_SUBS, V6_TOTAL } from './v6/copy';
import { V7 } from './v7/V7';
import { V7_SUBS, V7_TOTAL } from './v7/copy';
import { StudentTrial, TRIAL_SEC } from './v8/StudentTrial';
import { V8, V8_TOTAL } from './v8/V8';

checkSubtitles(V6_SUBS);
checkSubtitles(V7_SUBS);

const FPS = 30;
const ITEMS = ['出納盒', '帳本', '一頁說明'];
const ASKS: [string, string, string] = ['發文權限？', '學校流程？', '新生想知道什麼？'];
// 預覽用：HandoverBox 三種狀態接在一起（done=0、done=2、compact）
const HandoverPreview: React.FC = () => (
  <>
    <Sequence durationInFrames={2.5 * FPS}><HandoverBox items={ITEMS} asks={ASKS} done={0} /></Sequence>
    <Sequence from={2.5 * FPS} durationInFrames={2 * FPS}><HandoverBox items={ITEMS} asks={ASKS} done={2} /></Sequence>
    <Sequence from={4.5 * FPS}><HandoverBox items={ITEMS} asks={ASKS} done={1} compact /></Sequence>
  </>
);

const SAMPLE_FROM = 14 * FPS; // 樣片＝Full 的 14.0–24.0 秒

const Sample: React.FC = () => (
  <>
    <Sequence from={-SAMPLE_FROM}>
      <FullPicture />
    </Sequence>
    <Music fromFrame={SAMPLE_FROM} />
  </>
);

export const Root: React.FC = () => (
  <>
    <Composition id="Full" component={Full} durationInFrames={Math.round(ACT.end * FPS)} fps={FPS} width={1920} height={1080} />
    <Composition id="V7" component={V7} durationInFrames={Math.round(V7_TOTAL * FPS)} fps={FPS} width={1920} height={1080} />
    <Composition id="V8" component={V8} durationInFrames={Math.round(V8_TOTAL * FPS)} fps={FPS} width={1920} height={1080} />
    <Composition id="V8-Trial" component={StudentTrial} durationInFrames={TRIAL_SEC * FPS} fps={FPS} width={1920} height={1080} />
    <Composition id="V6" component={V6} durationInFrames={Math.round(V6_TOTAL * FPS)} fps={FPS} width={1920} height={1080} />
    <Composition id="Sample" component={Sample} durationInFrames={10 * FPS} fps={FPS} width={1920} height={1080} />
    <Composition id="Preview-ChannelHop" component={() => <ChannelHop at={0} />} durationInFrames={7 * FPS} fps={FPS} width={1920} height={1080} />
    <Composition id="Preview-HandoverBox" component={HandoverPreview} durationInFrames={6 * FPS} fps={FPS} width={1920} height={1080} />
    <Composition id="Preview-CompareCard" component={() => <CompareCard before="Dcard、IG：不知道哪一社收新手" after="一句話：找到美術社，N 秒報名" at={0} />} durationInFrames={3 * FPS} fps={FPS} width={1920} height={1080} />
    <Composition id="Preview-PersonTag" component={() => <PersonTag name="小安" tag="大一，開學第二週" />} durationInFrames={3 * FPS} fps={FPS} width={1920} height={1080} />
    <Composition id="Preview-EndCard" component={() => <EndCard url="clubar-kappa.vercel.app" qrSrc="brand/qr-v6.png" />} durationInFrames={3 * FPS} fps={FPS} width={1920} height={1080} />
  </>
);
