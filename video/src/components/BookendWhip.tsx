import React from 'react';
import { Easing } from 'remotion';
import { outSoft, prog, useT } from '../time';
import { BookendBlur } from './BookendBlur';

const easeIn = Easing.bezier(0.5, 0, 0.9, 0.6);

/** 橫向甩鏡：鏡頭開頭從右甩入（enter）、結尾向左甩出（exit），各 half 秒，帶水平動態模糊。放在 Sequence 內，len＝此段秒數。 */
export const BookendWhip: React.FC<{ id: string; len: number; enter?: boolean; exit?: boolean; half?: number; children: React.ReactNode }> = ({ id, len, enter = true, exit = true, half = 0.125, children }) => {
  const t = useT();
  const pi = enter ? prog(t, 0, half, outSoft) : 1;
  const po = exit ? prog(t, len - half, len, easeIn) : 0;
  const x = (1 - pi) * 1920 - po * 1920;
  const blur = 70 * (1 - pi) + 70 * po;
  return (
    <BookendBlur id={id} sx={blur} style={{ transform: `translateX(${x}px)` }}>
      {children}
    </BookendBlur>
  );
};
