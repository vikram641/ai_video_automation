import React from 'react';
import {Box, Cyl, Glow, Label, ObjectMeta, ObjectProps, palette, Shadow, wave} from '../../kit';

export const meta: ObjectMeta = {
  name: 'vending_machine',
  kind: 'prop',
  description: 'Glowing red drink vending machine: lit window with rows of colourful bottles, button column, coin slot, pickup flap',
};

const ROWS = [
  [palette.red, palette.orange, palette.yellow, palette.green],
  [palette.blue, palette.teal, palette.pink, palette.purple],
  [palette.green, palette.yellow, palette.red, palette.sky],
];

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

export default function VendingMachine({t, text, accent}: ObjectProps) {
  const body = accent ?? palette.red;
  const pulse = 0.75 + 0.25 * wave(t, 0.7, 1);
  const lit = Math.floor(t * 2) % 4;
  return (
    <group rotation={[0, -0.18, 0]}>
      <Shadow r={0.95} />
      {/* cabinet */}
      <Box size={[1.3, 2.4, 0.85]} position={[0, 1.24, 0]} color={body} radius={0.1} />
      <Box size={[1.34, 0.08, 0.88]} position={[0, 0.04, 0]} color={palette.dark} radius={0.03} />
      {/* header sign */}
      <Box size={[1.16, 0.32, 0.04]} position={[0, 2.22, 0.43]} color={palette.white} radius={0.05} emissive={palette.white} emissiveIntensity={0.25} />
      <Label text={wrap(text || 'DRINKS')} w={1.08} h={0.3} position={[0, 2.22, 0.46]} color={body} glow={false} />
      {/* lit window */}
      <Box size={[0.84, 1.42, 0.04]} position={[-0.17, 1.33, 0.42]} color={'#dff6ff'} emissive={'#bfeaff'} emissiveIntensity={0.6 * pulse} radius={0.04} />
      {ROWS.map((row, r) => (
        <group key={r} position={[-0.17, 1.82 - r * 0.46, 0.44]}>
          <Box size={[0.8, 0.03, 0.08]} position={[0, -0.2, 0]} color={palette.steel} radius={0.01} metal />
          {row.map((c, i) => (
            <group key={i} position={[-0.3 + i * 0.2, 0, 0]}>
              <Cyl r={0.065} h={0.26} position={[0, -0.05, 0]} color={c} />
              <Cyl r={0.03} h={0.08} position={[0, 0.12, 0]} color={c} />
              <Box size={[0.13, 0.07, 0.01]} position={[0, -0.05, 0.065]} color={palette.white} radius={0} />
            </group>
          ))}
        </group>
      ))}
      {/* right control column */}
      <Box size={[0.32, 1.42, 0.04]} position={[0.46, 1.33, 0.42]} color={palette.dark} radius={0.04} />
      <Box size={[0.24, 0.12, 0.02]} position={[0.46, 1.9, 0.45]} color={'#0a2a16'} radius={0.01} flat />
      <Label text="$1.50" w={0.22} h={0.1} position={[0.46, 1.9, 0.462]} color={palette.green} />
      {Array.from({length: 6}).map((_, i) => (
        <Box
          key={i}
          size={[0.1, 0.08, 0.03]}
          position={[0.41 + (i % 2) * 0.11, 1.68 - Math.floor(i / 2) * 0.13, 0.45]}
          color={i === lit ? palette.yellow : palette.white}
          emissive={i === lit ? palette.yellow : undefined}
          emissiveIntensity={0.8}
          radius={0.02}
        />
      ))}
      {/* coin slot + note slot */}
      <Box size={[0.14, 0.18, 0.03]} position={[0.46, 1.18, 0.45]} color={palette.steel} radius={0.02} metal />
      <Box size={[0.025, 0.11, 0.01]} position={[0.46, 1.18, 0.468]} color={palette.black} radius={0} />
      <Box size={[0.2, 0.05, 0.03]} position={[0.46, 0.96, 0.45]} color={palette.black} radius={0.01} />
      <Glow r={0.03} position={[0.53, 1.27, 0.47]} color={palette.green} intensity={0.5 + 0.5 * wave(t, 1.2, 1)} />
      {/* pickup flap */}
      <Box size={[0.9, 0.3, 0.06]} position={[-0.1, 0.38, 0.42]} color={palette.dark} radius={0.04} />
      <Box size={[0.8, 0.2, 0.03]} position={[-0.1, 0.38, 0.45]} color={palette.black} radius={0.02} />
      {/* glow spill */}
      <Glow r={0.5} position={[-0.17, 1.33, 0.6]} color={'#9fdcff'} intensity={0.12 * pulse} />
    </group>
  );
}
