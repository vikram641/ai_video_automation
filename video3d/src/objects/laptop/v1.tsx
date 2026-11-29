import React from 'react';
import {Box, ObjectMeta, ObjectProps, palette, Screen} from '../../kit';

export const meta: ObjectMeta = {name: 'laptop', kind: 'prop', description: 'Laptop on a small table, screen shows the headline (internet, hacking, software, apps)'};

export default function Laptop({text}: ObjectProps) {
  return (
    <group>
      <Box size={[1.5, 0.08, 1]} position={[0, 1.0, 0]} color={palette.wood} radius={0.03} />
      {[[-0.65, -0.4], [0.65, -0.4], [-0.65, 0.4], [0.65, 0.4]].map(([x, z], i) => (
        <Box key={i} size={[0.07, 1, 0.07]} position={[x, 0.5, z]} color={palette.dark} radius={0.02} />
      ))}
      <Box size={[1.05, 0.05, 0.7]} position={[0, 1.07, 0.1]} color={palette.steel} metal radius={0.02} />
      <group position={[0, 1.08, -0.25]} rotation={[-0.25, 0, 0]}>
        <Screen w={0.95} h={0.6} position={[0, 0.33, 0]} text={text || 'ONLINE'} bg={palette.screen} fg={palette.glow} frame={palette.steel} />
      </group>
    </group>
  );
}
