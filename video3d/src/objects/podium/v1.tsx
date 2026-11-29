import React from 'react';
import {Box, Cyl, Glow, Label, ObjectMeta, ObjectProps, palette, Sphere} from '../../kit';

export const meta: ObjectMeta = {name: 'podium', kind: 'prop', description: 'Press-conference lectern with microphones and a seal/label on the front'};

export default function Podium({text}: ObjectProps) {
  return (
    <group>
      <Box size={[1.1, 1.35, 0.7]} position={[0, 0.68, 0]} color={palette.wood} radius={0.06} />
      <Box size={[1.25, 0.08, 0.8]} position={[0, 1.38, -0.02]} rotation={[0.2, 0, 0]} color={'#8d5f3a'} radius={0.03} />
      <Cyl r={0.26} h={0.03} position={[0, 0.85, 0.36]} rotation={[Math.PI / 2, 0, 0]} color={palette.navy} />
      <Label text={text && text.length < 8 ? text : 'PRESS'} w={0.42} h={0.14} position={[0, 0.85, 0.38]} color={palette.yellow} />
      {[-0.15, 0.15].map((x) => (
        <group key={x}>
          <Cyl r={0.015} h={0.5} position={[x, 1.6, 0.15]} rotation={[0.3, 0, x]} color={palette.ink} />
          <Sphere r={0.06} position={[x * 1.3, 1.85, 0.23]} color={palette.ink} />
        </group>
      ))}
      <Glow r={0.03} position={[0.2, 1.85, 0.3]} color={palette.red} />
    </group>
  );
}
