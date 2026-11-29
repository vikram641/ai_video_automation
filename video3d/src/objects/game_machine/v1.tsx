import React from 'react';
import {Box, Cyl, Glow, Label, ObjectMeta, ObjectProps, palette, rand, Screen, Shadow, Sphere, wave} from '../../kit';

export const meta: ObjectMeta = {
  name: 'game_machine',
  kind: 'prop',
  description: 'Tall glowing pachinko/arcade cabinet: flashing 777 screen, chasing marquee lights, pin board with balls, ball tray at the front',
};

const BULB = [palette.red, palette.yellow, palette.green, palette.sky, palette.pink];

/** Break a one-line multi-word headline into 2 balanced lines so it renders bigger. */
const wrap = (s: string) => {
  if (s.includes('\n')) return s;
  const w = s.trim().split(/\s+/);
  if (w.length < 2) return s;
  let best = 1;
  let bestD = 1e9;
  for (let i = 1; i < w.length; i++) {
    const d = Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return w.slice(0, best).join(' ') + '\n' + w.slice(best).join(' ');
};

export default function GameMachine({t, text, accent}: ObjectProps) {
  const body = accent ?? palette.purple;
  const flash = Math.floor(t * 3) % 2;
  const chase = Math.floor(t * 8);
  return (
    <group rotation={[0, -0.15, 0]}>
      <Shadow r={0.9} />
      {/* cabinet */}
      <Box size={[1.2, 2.5, 0.7]} position={[0, 1.25, -0.05]} color={body} radius={0.1} />
      <Box size={[1.24, 0.1, 0.74]} position={[0, 0.05, -0.05]} color={palette.dark} radius={0.03} />
      {/* marquee */}
      <Box size={[1.1, 0.3, 0.1]} position={[0, 2.32, 0.31]} color={palette.yellow} emissive={palette.yellow} emissiveIntensity={0.4} radius={0.06} />
      <Label text={wrap(text || 'JACKPOT')} w={1.0} h={0.28} position={[0, 2.32, 0.37]} color={palette.red} glow={false} />
      {/* chasing bulbs around the face */}
      {Array.from({length: 14}).map((_, i) => {
        const side = i < 7 ? -1 : 1;
        const k = i % 7;
        const on = (chase + i) % 3 === 0;
        return <Glow key={i} r={0.045} position={[side * 0.54, 0.75 + k * 0.22, 0.31]} color={BULB[i % 5]} intensity={on ? 1 : 0.25} />;
      })}
      {/* pin board (glass window) */}
      <Box size={[0.94, 1.3, 0.04]} position={[0, 1.47, 0.29]} color={'#e8f6ff'} emissive={'#cdeeff'} emissiveIntensity={0.35} radius={0.06} />
      {Array.from({length: 18}).map((_, i) => (
        <Cyl key={`p${i}`} r={0.012} h={0.05} position={[-0.36 + (i % 6) * 0.144 + (Math.floor(i / 6) % 2) * 0.07, 1.98 - Math.floor(i / 6) * 0.14, 0.32]} rotation={[Math.PI / 2, 0, 0]} color={palette.steel} metal />
      ))}
      {/* falling balls */}
      {Array.from({length: 4}).map((_, i) => {
        const ph = (t * 0.5 + i * 0.25) % 1;
        return <Sphere key={`b${i}`} r={0.035} position={[-0.3 + rand(i + 3) * 0.6 + Math.sin(ph * 12 + i) * 0.06, 2.05 - ph * 1.1, 0.33]} color={palette.steel} metal />;
      })}
      {/* centre slot screen */}
      <group position={[0, 1.33, 0.32]}>
        <Screen w={0.66} h={0.36} text={'777'} bg={flash ? palette.red : palette.screen} fg={flash ? palette.yellow : palette.red} frame={palette.yellow} />
      </group>
      {/* control ledge + ball tray */}
      <Box size={[1.14, 0.12, 0.42]} position={[0, 0.72, 0.42]} color={palette.dark} radius={0.04} />
      <Box size={[0.66, 0.1, 0.32]} position={[-0.16, 0.82, 0.44]} color={palette.steel} radius={0.04} metal />
      {Array.from({length: 9}).map((_, i) => (
        <Sphere key={`t${i}`} r={0.045} position={[-0.42 + (i % 5) * 0.11 + Math.floor(i / 5) * 0.05, 0.89 + Math.floor(i / 5) * 0.04, 0.4 + (i % 2) * 0.08]} color={palette.steel} metal />
      ))}
      {/* launch knob */}
      <Cyl r={0.09} h={0.08} position={[0.38, 0.85, 0.5]} rotation={[Math.PI / 2 - 0.4, 0, wave(t, 0.5, 0.4)]} color={palette.red} />
      <Box size={[0.03, 0.02, 0.1]} position={[0.38, 0.89, 0.52]} rotation={[0, wave(t, 0.5, 0.4), 0]} color={palette.white} radius={0} />
      {/* lower panel */}
      <Box size={[1.0, 0.45, 0.04]} position={[0, 0.38, 0.3]} color={palette.dark} radius={0.04} />
      <Glow r={0.5} position={[0, 1.4, 0.6]} color={flash ? '#ff7070' : '#a080ff'} intensity={0.12} />
    </group>
  );
}
