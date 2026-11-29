import React from 'react';
import {Box, Cyl, Glow, Label, ObjectMeta, ObjectProps, palette, Shadow} from '../../kit';

export const meta: ObjectMeta = {
  name: 'police_car',
  kind: 'prop',
  description: 'Chunky toy-style black-and-white police car with a flashing red/blue light bar and POLICE on the door',
};

export default function PoliceCar({t, text}: ObjectProps) {
  const spin = t * 6;
  const phase = Math.floor(t * 4) % 2 === 0;
  const word = text && text.length <= 8 ? text : 'POLICE';
  return (
    <group rotation={[0, -0.5, 0]}>
      <Shadow r={1.2} />
      {/* body: dark lower, white doors band */}
      <Box size={[2.2, 0.55, 1.05]} position={[0, 0.55, 0]} color={palette.navy} radius={0.18} />
      <Box size={[1.25, 0.42, 1.07]} position={[-0.05, 0.6, 0]} color={palette.white} radius={0.12} />
      <Box size={[1.25, 0.5, 0.95]} position={[-0.1, 1.05, 0]} color={palette.white} radius={0.18} />
      <Box size={[1.1, 0.38, 0.97]} position={[-0.1, 1.06, 0]} color={palette.sky} radius={0.12} opacity={0.85} />
      <Box size={[0.06, 0.4, 0.99]} position={[-0.1, 1.06, 0]} color={palette.white} radius={0.02} />
      <Label text={word} w={0.95} h={0.24} position={[-0.05, 0.6, 0.54]} color={palette.navy} glow={false} />
      <Label text={word} w={0.95} h={0.24} position={[-0.05, 0.6, -0.54]} rotation={[0, Math.PI, 0]} color={palette.navy} glow={false} />
      {/* star badge */}
      <Cyl r={0.08} h={0.02} sides={5} rotation={[Math.PI / 2, 0, 0]} position={[-0.75, 0.62, 0.535]} color={palette.yellow} metal />
      {/* light bar */}
      <Box size={[0.25, 0.08, 0.85]} position={[-0.1, 1.34, 0]} color={palette.dark} radius={0.03} />
      <Box size={[0.22, 0.14, 0.38]} position={[-0.1, 1.44, 0.2]} color={palette.red} emissive={palette.red} emissiveIntensity={phase ? 1.6 : 0.2} radius={0.05} />
      <Box size={[0.22, 0.14, 0.38]} position={[-0.1, 1.44, -0.2]} color={palette.blue} emissive={palette.blue} emissiveIntensity={phase ? 0.2 : 1.6} radius={0.05} />
      <Glow r={phase ? 0.32 : 0.12} position={[-0.1, 1.46, 0.2]} color={palette.red} intensity={phase ? 0.8 : 0.3} />
      <Glow r={phase ? 0.12 : 0.32} position={[-0.1, 1.46, -0.2]} color={palette.blue} intensity={phase ? 0.3 : 0.8} />
      {/* bumpers + push bar */}
      <Box size={[0.12, 0.2, 1.0]} position={[1.12, 0.42, 0]} color={palette.ink} radius={0.05} />
      <Box size={[0.1, 0.3, 0.6]} position={[1.2, 0.55, 0]} color={palette.ink} radius={0.04} />
      <Box size={[0.12, 0.2, 1.0]} position={[-1.12, 0.42, 0]} color={palette.ink} radius={0.05} />
      {/* wheels */}
      {[[-0.7, 0.53], [0.7, 0.53], [-0.7, -0.53], [0.7, -0.53]].map(([x, z], i) => (
        <group key={i} position={[x, 0.3, z]} rotation={[Math.PI / 2, 0, 0]}>
          <Cyl r={0.3} h={0.18} color={palette.ink} rotation={[0, spin, 0]} />
          <Cyl r={0.14} h={0.2} color={palette.steel} metal />
        </group>
      ))}
      <Glow r={0.08} position={[1.1, 0.68, 0.33]} color={'#fff6c8'} />
      <Glow r={0.08} position={[1.1, 0.68, -0.33]} color={'#fff6c8'} />
      <Glow r={0.06} position={[-1.1, 0.68, 0.36]} color={palette.red} />
      <Glow r={0.06} position={[-1.1, 0.68, -0.36]} color={palette.red} />
    </group>
  );
}
