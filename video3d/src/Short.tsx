import {cutProgress} from './motion';
import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame, useVideoConfig, interpolate, spring} from 'remotion';
import {Scene3D} from './Scene3D';
import {FONT} from './kit';
import {useFont} from './font';
import type {ShortProps, Word} from './types';

// One word at a time (reference "The Instinct That Makes You Crash"): bold white, thick black outline, no box, ~70 % height.
type Chunk = {text: string; start: number; end: number};
const clean = (s: string) => s.trim();
const toChunks = (words: Word[]): Chunk[] => words.map((w) => ({text: clean(w.text), start: w.start, end: w.end})).filter((c) => c.text);

const Caption: React.FC<{words: Word[]}> = ({words}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const chunks = useMemo(() => toChunks(words), [words]);
  let idx = -1;
  for (let i = 0; i < chunks.length; i++) {
    if (chunks[i].start <= t + 0.02) idx = i;
    else break;
  }
  if (idx < 0) return null;
  const w = chunks[idx];
  if (t > w.end + 0.15) return null; // long pause → no stale text
  const pop = spring({frame: frame - Math.round(w.start * fps), fps, config: {damping: 12, stiffness: 220, mass: 0.5}});
  const scale = interpolate(pop, [0, 1], [0.75, 1]);
  const text = w.text;
  const size = text.length > 11 ? 92 : text.length > 7 ? 108 : 124;
  return (
    <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', top: '59%', height: '22%', bottom: 'auto'}}>
      <div
        style={{
          fontFamily: FONT,
          fontWeight: 900,
          fontSize: size,
          color: '#ffe36b',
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

// Story photo (Gemini): polaroid-style card at the top, pops in, slow Ken-Burns zoom inside.
const PhotoCard: React.FC<{src: string; seed: number}> = ({src, seed}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const s = spring({frame: frame - 3, fps, config: {damping: 13, stiffness: 160, mass: 0.7}});
  const out = interpolate(frame, [durationInFrames - 6, durationInFrames], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const tilt = (seed % 2 === 0 ? -2.2 : 2.2) * (1 - 0.35 * s);
  const zoom = interpolate(frame, [0, durationInFrames], [1.0, 1.12], {extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{alignItems: 'center', top: '5%', bottom: 'auto'}}>
      <div
        style={{
          width: 700,
          padding: 16,
          background: '#fffdf6',
          borderRadius: 14,
          border: '5px solid #101420',
          boxShadow: '0 14px 0 #101420, 0 24px 40px rgba(0,0,0,0.45)',
          transform: `translateY(${(1 - s) * -120}px) scale(${0.7 + 0.3 * s}) rotate(${tilt}deg)`,
          opacity: s * out,
        }}
      >
        <div style={{width: '100%', height: 510, overflow: 'hidden', borderRadius: 6, background: '#222'}}>
          <Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${zoom})`}} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// Cut transitions so a new shot never "jumps": a zoom-punch with a short flash, and every third cut a whip (slides in
// from the side with motion blur over the dark background). The very first shot has none.
const SceneWrap: React.FC<{index: number; children: React.ReactNode}> = ({index, children}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const e = cutProgress(frame, fps, durationInFrames);
  if (index === 0 || e >= 1) return <AbsoluteFill>{children}</AbsoluteFill>;
  if (index % 3 === 0) {
    const dir = index % 2 === 0 ? 1 : -1;
    return (
      <AbsoluteFill style={{transform: `translateX(${(1 - e) * 12 * dir}%)`, filter: `blur(${(1 - e) * 4}px)`}}>{children}</AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{transform: `scale(${1 + (1 - e) * 0.035})`, filter: `brightness(${1 + (1 - e) * 0.12})`}}>{children}</AbsoluteFill>
  );
};

const StatCard: React.FC<{text: string; accent?: string}> = ({text, accent}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: frame - 6, fps, config: {damping: 14}});
  return (
    <AbsoluteFill style={{alignItems: 'center', top: '7%', bottom: 'auto'}}>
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

export const Short: React.FC<ShortProps> = ({scenes, words, audio, music, musicVolume = 0.1, sfx, sfxVolume = 0.9, flat = false, watermark}) => {
  const {width, height, fps, durationInFrames} = useVideoConfig();
  const duck = (f: number) => {
    const t = f / fps;
    const speech = words.some(w => t >= w.start - 0.12 && t <= w.end + 0.25);
    const fade = Math.max(0, Math.min(1, f / (fps * 0.35), (durationInFrames - f) / (fps * 0.5)));
    return musicVolume * (speech ? 0.45 : 1) * fade;
  };
  const ready = useFont();
  if (!ready) return null;
  return (
    <AbsoluteFill style={{backgroundColor: '#070b1d'}}>
      {scenes.map((s, si) => (
        <Sequence key={s.id} from={s.from} durationInFrames={s.duration} name={`scene ${s.id}`}>
          <SceneWrap index={si}>
          <AbsoluteFill style={{filter: 'contrast(1.07) saturate(1.15)'}}>
            <Scene3D scene={s} width={width} height={height} flat={flat} />
          </AbsoluteFill>
          <AbsoluteFill
            style={{
              background: `radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,${s.mood === 'night' || s.mood === 'alarm' || s.mood === 'space' ? 0.55 : 0.32}) 100%)`,
            }}
          />
          {s.image && <PhotoCard src={s.image} seed={s.id} />}
          {s.stat && !s.image && <StatCard text={s.stat} accent={s.accent} />}
          </SceneWrap>
        </Sequence>
      ))}
      <Caption words={words} />
      {watermark && (
        <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 70}}>
          <div style={{fontFamily: FONT, fontWeight: 800, fontSize: 30, color: 'rgba(255,255,255,0.55)', letterSpacing: 2}}>{watermark}</div>
        </AbsoluteFill>
      )}
      {audio && <Audio src={staticFile(audio)} />}
      {music && <Audio src={staticFile(music)} volume={duck} loop />}
      {sfx && <Audio src={staticFile(sfx)} volume={sfxVolume} />}
    </AbsoluteFill>
  );
};
