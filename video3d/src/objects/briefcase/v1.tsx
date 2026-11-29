import React from 'react';
import {Box, Glow, Label, ObjectMeta, ObjectProps, palette, Shadow, Torus, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'briefcase', kind: 'prop', description: 'Brown leather briefcase standing upright, slightly open at the top with papers and a folder sticking out, gold clasps'};

const LEATHER = '#7b4a2a';
const LEATHER_D = '#5e3720';
const GOLD = '#e8b923';

export default function Briefcase({t, text}: ObjectProps) {
  const open = 0.16 + wave(t, 0.25, 0.02);
  return (
    <group rotation={[0, -0.3, 0]} scale={1.15}>
      <Shadow r={0.9} />
      {/* back shell */}
      <Box size={[1.4, 0.95, 0.2]} position={[0, 0.5, -0.12]} color={LEATHER} radius={0.08} />
      {/* papers inside the gap */}
      <group position={[0, 0.5, 0.0]}>
        <Box size={[1.1, 0.95, 0.02]} position={[-0.05, 0.12, -0.01]} rotation={[0, 0, 0.04]} color={palette.white} radius={0.005} />
        <Box size={[1.05, 0.9, 0.02]} position={[0.08, 0.16 + wave(t, 0.4, 0.015), 0.03]} rotation={[0.08, 0, -0.07]} color={'#fffbe8'} radius={0.005} />
        <Box size={[1.15, 0.8, 0.03]} position={[0.02, 0.1, 0.07]} rotation={[0.12, 0, 0.02]} color={palette.sky} radius={0.01} />
        <Box size={[0.8, 0.03, 0.005]} position={[-0.05, 0.48, 0.0]} rotation={[0, 0, 0.04]} color={palette.gray} radius={0} />
        <Box size={[0.6, 0.03, 0.005]} position={[-0.15, 0.4, 0.0]} rotation={[0, 0, 0.04]} color={palette.gray} radius={0} />
        <Box size={[0.28, 0.12, 0.005]} position={[0.36, 0.56, 0.045]} rotation={[0.08, 0, -0.07]} color={palette.red} radius={0} />
        <Label text={text && text.length <= 10 ? text : 'TOP SECRET'} w={0.6} h={0.1} position={[0.05, 0.47, 0.05]} rotation={[0.08, 0, -0.07]} color={palette.red} glow={false} />
      </group>
      {/* front shell hinged at the bottom, tilted forward */}
      <group position={[0, 0.04, 0.0]} rotation={[open, 0, 0]}>
        <Box size={[1.4, 0.95, 0.2]} position={[0, 0.47, 0.12]} color={LEATHER} radius={0.08} />
        <Box size={[1.3, 0.04, 0.02]} position={[0, 0.75, 0.225]} color={LEATHER_D} radius={0} />
        <Box size={[1.3, 0.04, 0.02]} position={[0, 0.15, 0.225]} color={LEATHER_D} radius={0} />
        {[-0.45, 0.45].map((x) => (
          <group key={x} position={[x, 0.86, 0.23]}>
            <Box size={[0.16, 0.12, 0.04]} color={GOLD} metal radius={0.02} />
            <Glow r={0.03} position={[0.03, 0.03, 0.03]} color={'#fff4c0'} intensity={0.5 + 0.5 * wave(t, 0.5, 1, x)} />
          </group>
        ))}
      </group>
      {/* bottom spine + feet */}
      <Box size={[1.42, 0.1, 0.5]} position={[0, 0.06, 0]} color={LEATHER_D} radius={0.04} />
      {[-0.55, 0.55].map((x) => (
        <Box key={x} size={[0.1, 0.03, 0.1]} position={[x, 0.015, 0]} color={GOLD} metal radius={0.01} />
      ))}
      {/* handle on the back shell top */}
      <group position={[0, 0.98, -0.12]}>
        <Torus r={0.22} tube={0.045} arc={Math.PI} color={LEATHER_D} />
        {[-0.22, 0.22].map((x) => (
          <Box key={x} size={[0.1, 0.06, 0.1]} position={[x, 0, 0]} color={GOLD} metal radius={0.02} />
        ))}
      </group>
    </group>
  );
}
