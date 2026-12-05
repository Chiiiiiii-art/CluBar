import React from 'react';
import { Composition } from 'remotion';
import { StudentTrial, TRIAL_SEC } from './v8/StudentTrial';
import { V8, V8_TOTAL } from './v8/V8';

const FPS = 30;

export const Root: React.FC = () => (
  <>
    <Composition id="V8" component={V8} durationInFrames={Math.round(V8_TOTAL * FPS)} fps={FPS} width={1920} height={1080} />
    <Composition id="V8-Trial" component={StudentTrial} durationInFrames={TRIAL_SEC * FPS} fps={FPS} width={1920} height={1080} />
  </>
);
