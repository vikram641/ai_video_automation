import React from 'react';
import {Box, Capsule, Cyl, Glow, ObjectMeta, ObjectProps, palette, Sphere, Stick, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'robot', kind: 'prop', description: 'Friendly AI robot: boxy head with glowing eyes and antenna, waving arm (AI / tech news)'};

export default function Robot({t, accent}: ObjectProps) {
  const eye = accent ?? palette.glow;
  const w = wave(t, 1.6, 0.25);
  return (
    <group position={[0, wave(t, 0.6, 0.04), 0]}>
      <Cyl r={0.35} rTop={0.25} h={0.5} position={[0, 0.25, 0]} color={palette.steel} metal />
      <Capsule r={0.4} h={0.5} position={[0, 1.05, 0]} color={palette.white} />
      <Box size={[0.4, 0.3, 0.05]} position={[0, 1.1, 0.4]} color={palette.screen} radius={0.04} />
      <Glow r={0.05} position={[-0.1, 1.12, 0.44]} color={palette.green} />
      <Glow r={0.05} position={[0.1, 1.12, 0.44]} color={palette.yellow} intensity={(t % 1) < 0.5 ? 1 : 0.3} />
      <group position={[0, 2.0, 0]} rotation={[0, wave(t, 0.3, 0.3), wave(t, 0.4, 0.06)]}>
        <Box size={[0.95, 0.75, 0.75]} color={palette.white} radius={0.18} />
        <Box size={[0.75, 0.42, 0.05]} position={[0, 0, 0.36]} color={palette.screen} radius={0.08} />
        <Glow r={0.08} position={[-0.17, 0.02, 0.4]} color={eye} />
        <Glow r={0.08} position={[0.17, 0.02, 0.4]} color={eye} />
        <Stick from={[0, 0.37, 0]} to={[0, 0.7, 0]} r={0.025} color={palette.steel} />
        <Glow r={0.07} position={[0, 0.72, 0]} color={palette.red} intensity={0.5 + 0.5 * wave(t, 1.2, 1)} />
      </group>
      <Stick from={[-0.42, 1.3, 0]} to={[-0.6, 0.75, 0.1]} r={0.05} color={palette.steel} />
      <Stick from={[0.42, 1.3, 0]} to={[0.8, 1.9 + w, 0.1]} r={0.05} color={palette.steel} />
      <Sphere r={0.1} position={[-0.6, 0.75, 0.1]} color={palette.steel} metal />
      <Sphere r={0.1} position={[0.8, 1.9 + w, 0.1]} color={palette.steel} metal />
    </group>
  );
}
