import React from 'react';
import {Box, Label, ObjectMeta, ObjectProps, palette, rand, Shadow, wave} from '../../kit';

export const meta: ObjectMeta = {
  name: 'stack_documents',
  kind: 'prop',
  description: 'Tall wobbly stacks of paper and manila folders, a big red stamped label (TOP SECRET) on the front folder',
};

const PAPER = [palette.white, palette.offWhite, '#f1d48a', palette.white, '#e9c46a'];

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

export default function StackDocuments({t, text, accent}: ObjectProps) {
  const stamp = accent ?? palette.red;
  const stacks: [number, number, number][] = [
    [-0.42, -0.1, 14],
    [0.32, -0.2, 18],
    [0.0, 0.3, 7],
  ];
  return (
    <group rotation={[0, -0.12, 0]}>
      <Shadow r={0.95} />
      {stacks.map(([x, z, n], s) => (
        <group key={s} position={[x, 0, z]} rotation={[0, (rand(s + 7) - 0.5) * 0.3, wave(t, 0.3, 0.008, s)]}>
          {Array.from({length: n}).map((_, i) => {
            const thick = i % 3 === 2 ? 0.06 : 0.09;
            return (
              <Box
                key={i}
                size={[0.62, thick, 0.46]}
                position={[(rand(s * 31 + i) - 0.5) * 0.06, i * 0.095 + 0.045, (rand(s * 17 + i) - 0.5) * 0.04]}
                rotation={[0, (rand(s * 13 + i) - 0.5) * 0.25, 0]}
                color={PAPER[(i + s) % PAPER.length]}
                radius={0.015}
              />
            );
          })}
        </group>
      ))}
      {/* front folder with stamp, leaning on the low stack */}
      <group position={[0.0, 0.5, 0.62]} rotation={[-0.3, 0, -0.04]}>
        <Box size={[1.05, 0.78, 0.04]} color={'#e9b85a'} radius={0.02} />
        <Box size={[0.3, 0.08, 0.04]} position={[-0.3, 0.41, 0]} color={'#e9b85a'} radius={0.02} />
        <group rotation={[0, 0, 0.12]} position={[0, 0, 0.025]}>
          <Box size={[0.92, 0.46, 0.01]} color={stamp} radius={0.02} />
          <Box size={[0.86, 0.4, 0.012]} color={palette.white} radius={0.015} />
          <Label text={wrap(text || 'TOP SECRET')} w={0.8} h={0.36} position={[0, 0, 0.01]} color={stamp} glow={false} />
        </group>
      </group>
      {/* binder clip on tall stack */}
      <Box size={[0.12, 0.1, 0.04]} position={[0.32, 1.65, 0.05]} color={palette.ink} radius={0.02} />
    </group>
  );
}
