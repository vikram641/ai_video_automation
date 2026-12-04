import React from 'react';
import {Box, Cyl, Floor, Glow, Lights, ObjectMeta, ObjectProps, palette, Plane, Screen, Sphere} from '../../kit';

export const meta: ObjectMeta = {name: 'living_room', kind: 'set', description: 'Cozy home living room: sofa, TV showing the headline, lamp, rug, window at night'};

export default function LivingRoom({t, text}: ObjectProps) {
  return (
    <group>
      <color attach="background" args={['#2b2440']} />
      <Lights mood="night" t={t} />
      <Floor color={'#8a6346'} color2={'#7a5639'} pattern="tiles" repeat={12} />
      <Plane size={[30, 14]} position={[0, 6, -6]} color={'#e9d9c4'} />
      <Cyl r={3} h={0.03} position={[0, 0.02, 0]} color={palette.teal} />
      {/* TV on wall */}
      <Screen w={3.4} h={1.9} position={[0, 3.6, -5.9]} text={text || 'HOME'} sub={text ? undefined : 'SWEET HOME'} fg={palette.white} bg={'#14306b'} />
      <Box size={[4.2, 0.6, 0.8]} position={[0, 0.3, -5.5]} color={palette.wood} radius={0.06} />
      {/* sofa behind */}
      <group position={[0, 0, -3.6]} rotation={[0, Math.PI, 0]}>
        <Box size={[3.6, 0.55, 1.2]} position={[0, 0.45, 0]} color={palette.red} radius={0.18} />
        <Box size={[3.6, 1, 0.35]} position={[0, 0.95, 0.45]} color={palette.red} radius={0.15} />
        {[-1.85, 1.85].map((x) => (
          <Box key={x} size={[0.35, 0.8, 1.2]} position={[x, 0.6, 0]} color={palette.red} radius={0.15} />
        ))}
      </group>
      {/* lamp */}
      <group position={[4.5, 0, -4]}>
        <Cyl r={0.05} h={2.4} position={[0, 1.2, 0]} color={palette.dark} />
        <Cyl rTop={0.3} rBottom={0.5} h={0.55} position={[0, 2.55, 0]} color={palette.yellow} open />
        <Glow r={0.16} position={[0, 2.45, 0]} color={'#fff1c2'} />
      </group>
      {/* window */}
      <group position={[-4.5, 4.2, -5.9]}>
        <Box size={[2.4, 2.2, 0.1]} color={palette.white} radius={0.04} />
        <Plane size={[2.1, 1.9]} position={[0, 0, 0.06]} color={'#101a3a'} />
        <Sphere r={0.22} position={[0.5, 0.45, 0.08]} color={'#f3f0e0'} />
      </group>
    </group>
  );
}
