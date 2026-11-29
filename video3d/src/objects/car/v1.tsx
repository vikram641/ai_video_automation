import React from 'react';
import {Box, Cyl, Glow, ObjectMeta, ObjectProps, palette} from '../../kit';

export const meta: ObjectMeta = {name: 'car', kind: 'prop', description: 'Chunky toy-style car (side view), rolling slightly, glowing headlights'};

export default function Car({t, accent}: ObjectProps) {
  const c = accent ?? palette.red;
  const spin = t * 6;
  return (
    <group rotation={[0, -0.5, 0]} position={[0, Math.abs(Math.sin(t * 8)) * 0.02, 0]}>
      <Box size={[2.2, 0.55, 1.05]} position={[0, 0.55, 0]} color={c} radius={0.18} />
      <Box size={[1.25, 0.5, 0.95]} position={[-0.1, 1.05, 0]} color={c} radius={0.18} />
      <Box size={[1.1, 0.38, 0.97]} position={[-0.1, 1.06, 0]} color={palette.sky} radius={0.12} opacity={0.85} />
      {[[-0.7, 0.53], [0.7, 0.53], [-0.7, -0.53], [0.7, -0.53]].map(([x, z], i) => (
        <group key={i} position={[x, 0.3, z]} rotation={[Math.PI / 2, 0, 0]}>
          <Cyl r={0.3} h={0.18} color={palette.ink} rotation={[0, spin, 0]} />
          <Cyl r={0.14} h={0.2} color={palette.steel} metal />
        </group>
      ))}
      <Glow r={0.08} position={[1.1, 0.62, 0.3]} color={'#fff6c8'} />
      <Glow r={0.08} position={[1.1, 0.62, -0.3]} color={'#fff6c8'} />
      <Glow r={0.06} position={[-1.1, 0.62, 0.32]} color={palette.red} />
    </group>
  );
}
