import React from 'react';
import {Box, Cyl, Floor, Lights, ObjectMeta, ObjectProps, palette, Plane, Screen, Sphere, rand, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'auditorium', kind: 'set', description: 'Big indoor auditorium / annual-meeting hall: stage with a giant screen and podium, rows of seats full of audience heads'};

const SKIN = ['#f5f5f0', '#f0e4d2', '#e8d5bd'];
const SEAT = ['#c0392b', '#a93226'];

export default function Auditorium({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.blue;
  const rows = 4;
  return (
    <group>
      <color attach="background" args={['#1a1f33']} />
      <Lights mood="studio" t={t} />
      <Floor color={'#2b2f45'} color2={'#262a3d'} pattern="plain" />
      <Plane size={[40, 16]} position={[0, 7, -9]} color={'#262b44'} />
      {/* stage */}
      <Box size={[13, 0.5, 4]} position={[0, 0.25, -6.4]} color={palette.wood} radius={0.03} />
      <Box size={[13.4, 0.12, 4.4]} position={[0, 0.54, -6.4]} color={'#7a1f2b'} radius={0.02} />
      {/* curtains */}
      {[-6.3, 6.3].map((x) => (
        <Box key={x} size={[1.6, 9, 0.4]} position={[x, 4.5, -8.4]} color={'#7a1f2b'} radius={0.1} />
      ))}
      {/* giant screen with headline */}
      <Screen w={6.4} h={3.4} position={[0, 4.6, -8.5]} text={text || 'ANNUAL MEETING'} sub="WELCOME" bg={'#14306b'} fg={palette.white} frame={palette.dark} flicker={0.02 * (1 + wave(t, 1.5, 1))} />
      {/* podium */}
      <group position={[2.6, 0.5, -6]}>
        <Box size={[1.1, 1.4, 0.7]} position={[0, 0.7, 0]} color={palette.wood} radius={0.05} />
        <Box size={[1.2, 0.1, 0.8]} position={[0, 1.42, 0]} color={palette.dark} radius={0.03} />
        <Cyl r={0.025} h={0.5} position={[0, 1.7, 0.05]} color={palette.steel} metal />
        <Sphere r={0.06} position={[0, 1.98, 0.05]} color={palette.dark} />
      </group>
      {/* spotlights */}
      {[-3, 0, 3].map((x) => (
        <group key={x} position={[x, 8.2, -5]}>
          <Cyl r={0.25} h={0.3} color={palette.dark} />
          <Cyl r={0.2} h={0.05} position={[0, -0.18, 0]} color={a} emissive={a} emissiveIntensity={1.4} />
        </group>
      ))}
      {/* audience: rows of seat backs with heads (back toward camera is fine for a toy look) */}
      {Array.from({length: rows}).map((_, r) =>
        Array.from({length: 9}).map((__, c) => {
          const x = (c - 4) * 1.35 + (r % 2) * 0.4;
          const z = -3.2 - r * 0.0 + (rows - r) * -0.0;
          const zz = -4.1 + r * 0.9 - 0 * z;
          const k = r * 9 + c;
          const present = rand(k + 3) > 0.18;
          return (
            <group key={k} position={[x, 0, zz]}>
              <Box size={[1, 0.9, 0.2]} position={[0, 0.7, 0]} color={SEAT[k % 2]} radius={0.06} />
              <Box size={[1, 0.18, 0.8]} position={[0, 0.3, 0.3]} color={SEAT[k % 2]} radius={0.05} />
              {present && (
                <>
                  <Sphere r={0.26} position={[0, 1.4 + wave(t, 0.6, 0.03, k), 0.05]} color={SKIN[k % 3]} />
                  <Box size={[0.5, 0.6, 0.3]} position={[0, 0.95, 0.05]} color={['#2f6fe0', '#3fb950', '#ff8a1f', '#7b4fd6', '#e63946'][k % 5]} radius={0.1} />
                </>
              )}
            </group>
          );
        }),
      )}
    </group>
  );
}
