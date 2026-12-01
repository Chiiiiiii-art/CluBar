import React from 'react';
import { Composition, Sequence } from 'remotion';
import { Full, FullPicture, Music } from './Full';
import { ACT } from './timeline';

const FPS = 30;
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
    <Composition id="Sample" component={Sample} durationInFrames={10 * FPS} fps={FPS} width={1920} height={1080} />
  </>
);
