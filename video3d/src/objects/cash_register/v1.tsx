import React from 'react';
import {Box, ease, Glow, ObjectMeta, ObjectProps, palette, Screen, Shadow, wave} from '../../kit';

export const meta: ObjectMeta = {
  name: 'cash_register',
  kind: 'prop',
  description: 'Chunky shop cash register on a counter block: key pad, customer screen showing the headline, drawer pops open full of cash',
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

export default function CashRegister({t, text, accent}: ObjectProps) {
  const body = accent ?? palette.teal;
  const cyc = t % 4;
  const open = ease(cyc, 0.6, 0.9) * (1 - ease(cyc, 3.2, 3.6));
  const ding = Math.max(0, 1 - Math.abs(cyc - 0.8) * 3);
  return (
    <group rotation={[0, -0.2, 0]}>
      <Shadow r={0.9} />
      {/* counter block */}
      <Box size={[1.4, 0.7, 1.0]} position={[0, 0.35, 0]} color={palette.wood} radius={0.05} />
      <Box size={[1.46, 0.06, 1.06]} position={[0, 0.72, 0]} color={palette.offWhite} radius={0.02} />
      {/* register base */}
      <Box size={[1.0, 0.28, 0.8]} position={[0, 0.89, 0]} color={body} radius={0.06} />
      {/* drawer */}
      <group position={[0, 0.84, 0.05 + open * 0.42]}>
        <Box size={[0.9, 0.16, 0.72]} color={palette.dark} radius={0.03} />
        <Box size={[0.86, 0.02, 0.66]} position={[0, 0.07, 0]} color={palette.black} radius={0} />
        {[palette.green, '#4caf50', palette.green, '#66bb6a'].map((c, i) => (
          <Box key={i} size={[0.18, 0.05, 0.3]} position={[-0.3 + i * 0.2, 0.08, -0.1]} color={c} radius={0.01} />
        ))}
        {Array.from({length: 4}).map((_, i) => (
          <Box key={`c${i}`} size={[0.16, 0.03, 0.14]} position={[-0.3 + i * 0.2, 0.08, 0.2]} color={i % 2 ? palette.steel : palette.yellow} radius={0.01} metal />
        ))}
        <Box size={[0.3, 0.06, 0.03]} position={[0, -0.01, 0.37]} color={palette.steel} radius={0.015} metal />
      </group>
      {/* sloped keypad */}
      <group position={[0, 1.07, 0.12]} rotation={[0.45, 0, 0]}>
        <Box size={[0.9, 0.14, 0.5]} color={body} radius={0.05} />
        {Array.from({length: 12}).map((_, i) => (
          <Box
            key={i}
            size={[0.11, 0.05, 0.09]}
            position={[-0.33 + (i % 4) * 0.13, 0.08, -0.15 + Math.floor(i / 4) * 0.12]}
            color={i === 3 ? palette.red : i === 7 ? palette.green : palette.white}
            radius={0.02}
          />
        ))}
        <Box size={[0.24, 0.05, 0.33]} position={[0.32, 0.08, -0.03]} color={palette.yellow} radius={0.03} />
      </group>
      {/* screen tower */}
      <Box size={[0.12, 0.35, 0.12]} position={[0, 1.33, -0.25]} color={palette.dark} radius={0.04} />
      <group position={[0, 1.72, -0.25]} rotation={[-0.1, 0, 0]}>
        <Box size={[1.1, 0.6, 0.14]} color={palette.dark} radius={0.06} />
        <Screen w={0.98} h={0.5} position={[0, 0, 0.075]} text={wrap(text || '$19.99')} bg={palette.black} fg={palette.green} frame={palette.dark} />
      </group>
      {/* ding light + receipt */}
      <Glow r={0.06 + ding * 0.06} position={[0.48, 2.06, -0.2]} color={palette.yellow} intensity={0.3 + ding} />
      <Box size={[0.2, 0.2 + wave(t, 0.2, 0.02), 0.01]} position={[-0.32, 1.12, -0.32]} rotation={[-0.2, 0, 0]} color={palette.white} radius={0} />
    </group>
  );
}
