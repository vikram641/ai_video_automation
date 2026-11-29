import React from 'react';
import {Box, ObjectMeta, ObjectProps, palette, Screen, Shadow, Stick, wave} from '../../kit';

export const meta: ObjectMeta = {
  name: 'a_frame_sign',
  kind: 'prop',
  description: 'Sidewalk A-frame sandwich board with a wooden frame and a big chalkboard showing the headline in bold letters',
};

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

export default function AFrameSign({t, text, accent}: ObjectProps) {
  const fg = accent ?? palette.yellow;
  const lean = 0.18;
  const H = 1.85;
  const sway = wave(t, 0.25, 0.015);
  return (
    <group rotation={[0, -0.12 + sway, 0]}>
      <Shadow r={0.85} />
      {/* back leaf */}
      <group position={[0, 0, -0.3]} rotation={[lean, 0, 0]}>
        <Box size={[1.2, H, 0.06]} position={[0, H / 2, -0.02]} color={palette.wood} radius={0.04} />
      </group>
      {/* front leaf */}
      <group position={[0, 0, 0.3]} rotation={[-lean, 0, 0]}>
        <Box size={[1.24, H, 0.07]} position={[0, H / 2, 0]} color={palette.wood} radius={0.05} />
        <Screen w={1.04} h={1.38} position={[0, H / 2 + 0.04, 0.06]} text={wrap(text || 'OPEN')} bg={'#1d3a2c'} fg={fg} frame={palette.brown} />
      </group>
      {/* hinge + spreader chains */}
      <Box size={[1.26, 0.08, 0.12]} position={[0, H * Math.cos(lean) + 0.01, 0]} color={palette.brown} radius={0.03} />
      <Stick from={[-0.55, 0.55, 0.19]} to={[-0.55, 0.55, -0.19]} r={0.012} color={palette.steel} />
      <Stick from={[0.55, 0.55, 0.19]} to={[0.55, 0.55, -0.19]} r={0.012} color={palette.steel} />
    </group>
  );
}
