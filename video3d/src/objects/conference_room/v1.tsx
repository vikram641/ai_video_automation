import React from 'react';
import {Box, Cyl, Floor, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, Plane, Screen, Sphere, Stick, Torus, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'conference_room', kind: 'set', description: 'International summit room: big oval table with mini country flags, wall screen with headline, row of flags'};

const FLAGS: string[][] = [
  [palette.red, palette.white, palette.blue],
  [palette.green, palette.white, palette.orange],
  [palette.yellow, palette.red, palette.yellow],
  [palette.blue, palette.yellow, palette.blue],
  [palette.white, palette.red, palette.white],
  [palette.navy, palette.white, palette.red],
  [palette.teal, palette.yellow, palette.green],
];

function TableFlag({colors, position}: {colors: string[]; position: [number, number, number]}) {
  return (
    <group position={position}>
      <Cyl r={0.06} h={0.03} color={palette.steel} metal />
      <Stick from={[0, 0, 0]} to={[0, 0.42, 0]} r={0.01} color={palette.steel} />
      {colors.map((c, i) => (
        <Box key={i} size={[0.1, 0.07, 0.01]} position={[0.06 + i * 0.1, 0.36, 0]} color={c} radius={0} />
      ))}
    </group>
  );
}

export default function ConferenceRoom({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.blue;
  return (
    <group>
      <color attach="background" args={['#cdd9ea']} />
      <Lights mood="studio" t={t} />
      <Floor color={'#3d5c9c'} color2={'#365391'} pattern="grid" repeat={20} />
      <Plane size={[30, 14]} position={[0, 6, -6.5]} color={'#e8edf4'} />
      {/* wood wall band */}
      <Box size={[30, 1.6, 0.1]} position={[0, 0.8, -6.4]} color={palette.wood} radius={0} />
      {/* summit emblem + screen */}
      <Screen w={3.6} h={2.0} position={[0, 4.0, -6.3]} text={text || 'WORLD SUMMIT'} sub="GLOBAL LEADERS MEET" bg={'#123a7a'} fg={palette.white} frame={palette.dark} />
      <group position={[0, 5.55, -6.3]}>
        <Cyl r={0.45} h={0.05} rotation={[Math.PI / 2, 0, 0]} color={a} />
        <Torus r={0.32} tube={0.025} position={[0, 0, 0.04]} color={palette.white} />
        <Torus r={0.32} tube={0.02} position={[0, 0, 0.04]} rotation={[0, Math.PI / 2.5, 0]} color={palette.white} />
        <Stick from={[-0.32, 0, 0.04]} to={[0.32, 0, 0.04]} r={0.015} color={palette.white} />
      </group>
      {/* row of national flags along the wall */}
      {[-4.4, -3.6, -2.8, 2.8, 3.6, 4.4].map((x, i) => (
        <group key={x} position={[x, 0, -6.0]}>
          <Cyl r={0.2} h={0.1} position={[0, 0.05, 0]} color={palette.steel} metal />
          <Cyl r={0.03} h={4.4} position={[0, 2.2, 0]} color={palette.steel} metal />
          <Sphere r={0.07} position={[0, 4.45, 0]} color={palette.yellow} metal />
          {FLAGS[i].map((c, k) => (
            <Box key={k} size={[0.62, 0.42, 0.04]} position={[0, 4.0 - k * 0.42, 0.06]} rotation={[0, 0, wave(t, 0.3, 0.02, i + k)]} color={c} radius={0} />
          ))}
        </group>
      ))}
      {/* big oval table at the back */}
      <group position={[0, 0, -4.1]}>
        <Cyl r={1} h={0.12} position={[0, 1.15, 0]} scale={[2.9, 1, 1.15]} color={'#8a5532'} sides={48} />
        <Cyl r={1} h={0.13} position={[0, 1.15, 0]} scale={[2.0, 1, 0.55]} color={'#f2ead8'} sides={48} />
        <Cyl r={0.94} h={1.1} position={[0, 0.55, 0]} scale={[2.6, 1, 0.9]} color={'#6e4024'} sides={48} />
        {/* chairs on the far side */}
        {[-2.2, -1.1, 0, 1.1, 2.2].map((x) => {
          const zz = -Math.sqrt(Math.max(0, 1 - (x / 3.0) ** 2)) * 1.25 - 0.35;
          return (
            <group key={x} position={[x, 0, zz]} rotation={[0, x * 0.12, 0]}>
              <Box size={[0.6, 0.12, 0.6]} position={[0, 0.85, 0]} color={palette.navy} radius={0.05} />
              <Box size={[0.62, 1.1, 0.14]} position={[0, 1.5, -0.28]} color={palette.navy} radius={0.08} />
            </group>
          );
        })}
        {/* flags, mics, water on the table */}
        {[-2.2, -1.1, 0, 1.1, 2.2].map((x, i) => {
          const zz = -Math.sqrt(Math.max(0, 1 - (x / 2.9) ** 2)) * 0.9;
          return (
            <group key={x} position={[x, 1.21, zz]}>
              <TableFlag colors={FLAGS[(i + 2) % FLAGS.length]} position={[0.25, 0, 0.05]} />
              <Stick from={[-0.15, 0, 0]} to={[-0.15, 0.35, 0.18]} r={0.012} color={palette.ink} />
              <Glow r={0.03} position={[-0.15, 0.37, 0.19]} color={palette.red} intensity={0.6 + 0.4 * wave(t, 0.7, 1, i)} />
              <Cyl r={0.05} h={0.16} position={[0.05, 0.08, 0.15]} color={'#dff3ff'} opacity={0.6} />
            </group>
          );
        })}
        {[-2.6, 2.6].map((x, i) => (
          <TableFlag key={x} colors={FLAGS[i]} position={[x, 1.21, 0.2]} />
        ))}
        <Sphere r={0.25} position={[0, 1.42, 0]} color={palette.green} />
        <Cyl r={0.18} h={0.18} position={[0, 1.3, 0]} color={palette.white} />
      </group>
      <Label text="SUMMIT 2026" w={1.6} h={0.24} position={[0, 0.85, -2.92]} color={palette.white} />
      {/* ceiling light panels */}
      {[-2.2, 0, 2.2].map((x) => (
        <Box key={x} size={[1.4, 0.05, 0.6]} position={[x, 7.3, -3.8]} color={'#ffffff'} emissive={'#ffffff'} emissiveIntensity={1} radius={0.02} />
      ))}
    </group>
  );
}
