import React from 'react';
import {Box, Cyl, Floor, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, Plane, Screen, Sphere, Stick, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'school', kind: 'set', description: 'Bright classroom: big chalkboard with the headline, student desks, sunny windows, clock and globe'};

function Desk({position, rot = 0, color}: {position: [number, number, number]; rot?: number; color: string}) {
  return (
    <group position={position} rotation={[0, rot, 0]}>
      <Box size={[1.0, 0.08, 0.65]} position={[0, 1.0, 0]} color={'#e9c48f'} radius={0.03} />
      {[-0.42, 0.42].map((x) =>
        [-0.25, 0.25].map((z) => <Stick key={`${x}${z}`} from={[x, 0, z]} to={[x, 0.98, z]} r={0.025} color={palette.steel} />),
      )}
      {/* chair */}
      <Box size={[0.6, 0.07, 0.55]} position={[0, 0.62, 0.62]} color={color} radius={0.03} />
      <Box size={[0.6, 0.55, 0.07]} position={[0, 0.98, 0.9]} color={color} radius={0.03} />
      {[-0.25, 0.25].map((x) => (
        <Stick key={x} from={[x, 0, 0.62]} to={[x, 0.6, 0.62]} r={0.02} color={palette.steel} />
      ))}
      <Box size={[0.32, 0.04, 0.24]} position={[0.15, 1.06, 0.05]} rotation={[0, 0.3, 0]} color={palette.white} radius={0.01} />
    </group>
  );
}

export default function SchoolClassroom({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.orange;
  const sec = t * 0.5;
  return (
    <group>
      <color attach="background" args={['#fff3cf']} />
      <Lights mood="day" t={t} />
      <Floor color={'#c9935d'} color2={'#b88250'} pattern="tiles" repeat={18} />
      <Plane size={[30, 14]} position={[0, 6, -6]} color={'#fde9b5'} />
      <Box size={[30, 1.3, 0.08]} position={[0, 0.65, -5.95]} color={'#7fb8a8'} radius={0} />
      {/* chalkboard */}
      <group position={[0, 3.9, -5.85]}>
        <Box size={[4.7, 2.5, 0.12]} color={palette.wood} radius={0.06} />
        <Screen w={4.4} h={2.2} position={[0, 0, 0.08]} text={text || 'A B C  1 2 3'} sub="TODAY'S LESSON" bg={'#2e5d43'} fg={'#f5f5ee'} frame={palette.wood} />
        <Box size={[4.4, 0.08, 0.22]} position={[0, -1.24, 0.14]} color={palette.wood} radius={0.02} />
        <Box size={[0.3, 0.1, 0.12]} position={[1.6, -1.16, 0.16]} color={palette.dark} radius={0.02} />
        <Box size={[0.14, 0.04, 0.04]} position={[1.1, -1.18, 0.16]} color={palette.white} radius={0.015} />
      </group>
      {/* alphabet strip */}
      <Label text="A B C D E F G H I J" w={4.6} h={0.36} position={[0, 5.55, -5.9]} color={a} glow={false} />
      {/* windows (left) */}
      {[-4.4, -3.0].map((x) => (
        <group key={x} position={[x, 3.7, -5.9]}>
          <Box size={[1.2, 2.4, 0.08]} color={palette.white} radius={0.04} />
          <Plane size={[1.0, 2.2]} position={[0, 0, 0.05]} color={'#9fdcff'} emissive={'#bfe8ff'} emissiveIntensity={0.4} />
          <Box size={[1.0, 0.06, 0.04]} position={[0, 0, 0.08]} color={palette.white} radius={0} />
          <Box size={[0.06, 2.2, 0.04]} position={[0, 0, 0.08]} color={palette.white} radius={0} />
          <Sphere r={0.25} position={[0.2, 0.6, 0.06]} scale={[1, 0.5, 0.2]} color={'#ffffff'} />
        </group>
      ))}
      {/* clock (right) */}
      <group position={[3.3, 5.3, -5.9]}>
        <Cyl r={0.42} h={0.08} rotation={[Math.PI / 2, 0, 0]} color={palette.white} />
        <Cyl r={0.46} h={0.06} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.02]} color={palette.red} />
        <Box size={[0.04, 0.3, 0.02]} position={[Math.sin(sec) * 0.14, Math.cos(sec) * 0.14, 0.06]} rotation={[0, 0, -sec]} color={palette.ink} radius={0} />
        <Box size={[0.05, 0.2, 0.02]} position={[0.07, 0.07, 0.07]} rotation={[0, 0, -0.8]} color={palette.ink} radius={0} />
      </group>
      {/* bookshelf + globe (right) */}
      <group position={[3.6, 0, -5.3]}>
        <Box size={[1.6, 2.2, 0.6]} position={[0, 1.1, 0]} color={palette.wood} radius={0.04} />
        {[0.7, 1.5].map((y) =>
          [palette.red, palette.blue, palette.yellow, palette.green, palette.purple].map((c, i) => (
            <Box key={`${y}${i}`} size={[0.2, 0.55, 0.4]} position={[-0.55 + i * 0.24, y, 0.12]} color={c} radius={0.02} />
          )),
        )}
        <Cyl r={0.15} h={0.15} position={[0, 2.28, 0]} color={palette.dark} />
        <Sphere r={0.38} position={[0, 2.72, 0]} rotation={[0.4, t * 0.5, 0]} color={palette.blue} />
        <Sphere r={0.39} position={[0.08, 2.8, 0.05]} scale={[0.6, 0.7, 0.8]} color={palette.green} />
      </group>
      {/* teacher desk at back left */}
      <group position={[-2.6, 0, -4.2]}>
        <Box size={[2.0, 1.1, 0.9]} position={[0, 0.55, 0]} color={'#a7693d'} radius={0.05} />
        <Box size={[2.1, 0.08, 1.0]} position={[0, 1.13, 0]} color={'#8a5532'} radius={0.03} />
        <Sphere r={0.17} position={[0.5, 1.3, 0.1]} color={palette.red} />
        <Stick from={[0.5, 1.45, 0.1]} to={[0.52, 1.55, 0.1]} r={0.02} color={palette.brown} />
        {[0, 1, 2].map((i) => (
          <Box key={i} size={[0.5, 0.1, 0.35]} position={[-0.4, 1.22 + i * 0.1, 0]} rotation={[0, i * 0.2, 0]} color={[palette.blue, palette.yellow, palette.green][i]} radius={0.02} />
        ))}
      </group>
      {/* student desks */}
      <Desk position={[2.7, 0, -2.6]} rot={-0.25} color={palette.blue} />
      <Desk position={[-2.8, 0, -1.8]} rot={0.25} color={palette.red} />
      <Desk position={[2.9, 0, -0.6]} rot={-0.25} color={palette.green} />
      <Desk position={[1.2, 0, -3.6]} color={palette.yellow} />
      {/* ceiling lamps */}
      {[-2, 2].map((x) => (
        <Glow key={x} r={0.2} position={[x, 7.2, -3]} color={'#fff6dd'} intensity={0.8 + 0.1 * wave(t, 0.2, 1)} />
      ))}
    </group>
  );
}
