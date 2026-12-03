import React from 'react';
import { Audio, staticFile } from 'remotion';

/** 整支 v6 的唯一音軌：配樂＋合成音效，已母帶到 −14 LUFS／≤ −1.5 dBTP。重產：cd video && node scripts/export-sfx-cues.mjs && python -m sfx */
export const V6Audio: React.FC = () => <Audio src={staticFile('audio/v6-mix.wav')} />;
