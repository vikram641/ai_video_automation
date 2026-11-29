import React from 'react';
import {Box, Cyl, Glow, ObjectMeta, ObjectProps, palette, Shadow, wave} from '../../kit';

export const meta: ObjectMeta = {
  name: 'crates_bottles',
  kind: 'prop',
  description: 'Stack of chunky plastic bottle crates (yellow, red, green) filled with brown and green glass bottles — alley/street dressing',
};

const Crate: React.FC<{color: string; position: [number, number, number]; rotY?: number; bottle: string; full?: boolean}> = ({color, position, rotY = 0, bottle, full = true}) => (
  <group position={position} rotation={[0, rotY, 0]}>
    {/* crate walls (open top) */}
    <Box size={[0.72, 0.06, 0.52]} position={[0, 0.03, 0]} color={color} radius={0.02} />
    <Box size={[0.72, 0.4, 0.05]} position={[0, 0.2, 0.235]} color={color} radius={0.02} />
    <Box size={[0.72, 0.4, 0.05]} position={[0, 0.2, -0.235]} color={color} radius={0.02} />
    <Box size={[0.05, 0.4, 0.52]} position={[0.335, 0.2, 0]} color={color} radius={0.02} />
    <Box size={[0.05, 0.4, 0.52]} position={[-0.335, 0.2, 0]} color={color} radius={0.02} />
    {/* hand hole */}
    <Box size={[0.22, 0.06, 0.01]} position={[0, 0.3, 0.262]} color={palette.ink} radius={0.02} />
    {full &&
      Array.from({length: 6}).map((_, i) => {
        const x = -0.2 + (i % 3) * 0.2;
        const z = -0.1 + Math.floor(i / 3) * 0.2;
        return (
          <group key={i} position={[x, 0, z]}>
            <Cyl r={0.06} h={0.34} position={[0, 0.2, 0]} color={bottle} opacity={0.9} />
            <Cyl rTop={0.022} rBottom={0.05} h={0.1} position={[0, 0.42, 0]} color={bottle} opacity={0.9} />
            <Cyl r={0.026} h={0.03} position={[0, 0.48, 0]} color={palette.yellow} metal />
          </group>
        );
      })}
  </group>
);

export default function CratesBottles({t, accent}: ObjectProps) {
  return (
    <group rotation={[0, -0.25, 0]} scale={1.05}>
      <Shadow r={0.95} />
      <Crate color={accent ?? palette.yellow} position={[-0.38, 0, 0.1]} rotY={-0.04} bottle={'#7a4a1c'} />
      <Crate color={palette.red} position={[0.38, 0, 0.05]} rotY={0.06} bottle={'#2f8a3c'} />
      <Crate color={palette.green} position={[-0.05, 0.42, 0.02]} rotY={-0.1} bottle={'#7a4a1c'} />
      <Crate color={palette.blue} position={[0.05, 0.84, 0.0]} rotY={0.14} bottle={'#2f8a3c'} />
      {/* a couple of loose bottles */}
      <Cyl r={0.06} h={0.34} position={[0.55, 0.06, 0.55]} rotation={[0, 0.3, Math.PI / 2]} color={'#2f8a3c'} opacity={0.9} />
      <group position={[-0.62, 0, 0.55]}>
        <Cyl r={0.06} h={0.34} position={[0, 0.17, 0]} color={'#7a4a1c'} opacity={0.9} />
        <Cyl rTop={0.022} rBottom={0.05} h={0.1} position={[0, 0.39, 0]} color={'#7a4a1c'} opacity={0.9} />
      </group>
      <Glow r={0.04} position={[-0.6, 0.3, 0.62]} color={palette.white} intensity={0.3 + 0.3 * wave(t, 0.5, 1)} />
    </group>
  );
}
