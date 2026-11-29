import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig, interpolate, spring} from 'remotion';
import {Scene3D} from './Scene3D';
import {FONT} from './kit';
import {useFont} from './font';
import type {ShortProps, Word} from './types';

const Caption: React.FC<{words: Word[]}> = ({words}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  let idx = -1;
  for (let i = 0; i < words.length; i++) {
    if (words[i].start <= t + 0.02) idx = i;
    else break;
  }
  if (idx < 0) return null;
  const w = words[idx];
  if (t > w.end + 0.6) return null; // long pause → no stale word
  const pop = spring({frame: frame - Math.round(w.start * fps), fps, config: {damping: 12, stiffness: 220, mass: 0.5}});
  const scale = interpolate(pop, [0, 1], [0.75, 1]);
  const text = w.text.replace(/^[^\w$£€#%]+|[^\w%!?.,'’$]+$/g, '');
  const long = text.length > 9;
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', top: '22%'}}>
      <div
        style={{
          fontFamily: FONT,
          fontWeight: 900,
          fontSize: long ? 92 : 112,
          color: 'white',
          transform: `scale(${scale})`,
          WebkitTextStroke: '14px #0b0b12',
          paintOrder: 'stroke fill',
          textShadow: '0 8px 18px rgba(0,0,0,0.55)',
          letterSpacing: 1,
          textAlign: 'center',
          maxWidth: '92%',
          lineHeight: 1,
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
};

const StatCard: React.FC<{text: string; accent?: string}> = ({text, accent}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: frame - 6, fps, config: {damping: 14}});
  return (
    <AbsoluteFill style={{alignItems: 'center', top: '9%'}}>
      <div
        style={{
          fontFamily: FONT,
          fontWeight: 900,
          fontSize: 78,
          color: '#101420',
          background: accent ?? '#ffd23f',
          padding: '18px 38px',
          borderRadius: 28,
          border: '6px solid #101420',
          boxShadow: '0 12px 0 #101420',
          transform: `translateY(${(1 - s) * -60}px) scale(${0.6 + 0.4 * s}) rotate(-2deg)`,
          opacity: s,
          textAlign: 'center',
          maxWidth: '86%',
          lineHeight: 1.05,
        }}
      >
        {text.toUpperCase()}
      </div>
    </AbsoluteFill>
  );
};

export const Short: React.FC<ShortProps> = ({scenes, words, audio, music, musicVolume = 0.1, watermark}) => {
  const {width, height} = useVideoConfig();
  const ready = useFont();
  if (!ready) return null;
  return (
    <AbsoluteFill style={{backgroundColor: '#070b1d'}}>
      {scenes.map((s) => (
        <Sequence key={s.id} from={s.from} durationInFrames={s.duration} name={`scene ${s.id}`}>
          <AbsoluteFill style={{filter: 'contrast(1.07) saturate(1.15)'}}>
            <Scene3D scene={s} width={width} height={height} />
          </AbsoluteFill>
          <AbsoluteFill
            style={{
              background: `radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,${s.mood === 'night' || s.mood === 'alarm' || s.mood === 'space' ? 0.55 : 0.32}) 100%)`,
            }}
          />
          {s.stat && <StatCard text={s.stat} accent={s.accent} />}
        </Sequence>
      ))}
      <Caption words={words} />
      {watermark && (
        <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 70}}>
          <div style={{fontFamily: FONT, fontWeight: 800, fontSize: 30, color: 'rgba(255,255,255,0.55)', letterSpacing: 2}}>{watermark}</div>
        </AbsoluteFill>
      )}
      {audio && <Audio src={staticFile(audio)} />}
      {music && <Audio src={staticFile(music)} volume={musicVolume} loop />}
    </AbsoluteFill>
  );
};
