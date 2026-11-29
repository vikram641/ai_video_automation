import React from 'react';
import {Box, Cone, Cyl, Floor, Glow, ObjectMeta, ObjectProps, palette, Sphere} from '../../kit';

export const meta: ObjectMeta = {name: 'house', kind: 'hero', description: 'Suburban American house with porch, red roof, lit windows, little lawn and a "FOR SALE" sign'};

export default function House({text}: ObjectProps) {
  return (
    <group>
      <Floor color={palette.green} size={8} y={0.005} />
      <Box size={[3.4, 2.2, 2.4]} position={[0, 1.1, 0]} color={palette.offWhite} radius={0.06} />
      <Cone r={2.6} h={1.5} sides={4} position={[0, 2.95, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1, 1, 0.75]} color={palette.red} />
      <Box size={[0.7, 1.2, 0.08]} position={[0, 0.6, 1.21]} color={palette.brown} radius={0.04} />
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 1.05, 1.25, 1.21]}>
          <Box size={[0.7, 0.6, 0.06]} color={'#ffe9a8'} emissive={palette.yellow} emissiveIntensity={0.35} radius={0.02} />
          <Box size={[0.04, 0.6, 0.08]} color={palette.white} radius={0} />
        </group>
      ))}
      <Box size={[0.4, 0.8, 0.4]} position={[1, 3.2, -0.3]} color={palette.brown} radius={0.03} />
      {/* sign */}
      <group position={[2.2, 0, 1.8]}>
        <Cyl r={0.04} h={1} position={[0, 0.5, 0]} color={palette.white} />
        <Box size={[0.9, 0.5, 0.05]} position={[0, 0.9, 0.05]} color={palette.white} radius={0.03} />
        <Box size={[0.8, 0.4, 0.06]} position={[0, 0.9, 0.06]} color={text && /sale|price|home|house/i.test(text) ? palette.red : palette.blue} radius={0.02} />
      </group>
      {[-2.2, -2.7].map((x, i) => (
        <group key={x} position={[x, 0, 0.6 - i]}>
          <Cyl r={0.08} h={0.8} position={[0, 0.4, 0]} color={palette.brown} />
          <Sphere r={0.5} position={[0, 1.1, 0]} color={palette.green} />
        </group>
      ))}
      <Glow r={0.06} position={[0, 1.35, 1.3]} color={'#fff2c4'} />
    </group>
  );
}
