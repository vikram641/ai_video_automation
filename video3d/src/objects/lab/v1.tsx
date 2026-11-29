import React from 'react';
import {Box, Cone, Cyl, Floor, Glow, Lights, ObjectMeta, ObjectProps, palette, Plane, Screen, Sphere, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'lab', kind: 'set', description: 'Science lab: white benches, glowing flasks and beakers, DNA/data screen, shelves'};

export default function Lab({t, text, accent}: ObjectProps) {
  const liquid = [accent ?? palette.teal, palette.pink, palette.yellow, palette.green, palette.purple];
  return (
    <group>
      <color attach="background" args={['#e8f4f6']} />
      <Lights mood="studio" t={t} />
      <Floor color={'#dfe7ea'} color2={'#cfd9dd'} pattern="checker" repeat={18} />
      <Plane size={[30, 14]} position={[0, 6, -6]} color={'#f4f8f9'} />
      <Screen w={3.6} h={2.1} position={[0, 4.4, -5.9]} text={text || 'DISCOVERY'} sub="RESULTS 99.7% MATCH" bg={'#0b2830'} fg={palette.glow} />
      {/* shelves */}
      {[-4, 4].map((x) => (
        <group key={x} position={[x, 0, -5.6]}>
          {[2.4, 3.6, 4.8].map((y) => (
            <Box key={y} size={[2.4, 0.08, 0.6]} position={[0, y, 0]} color={palette.steel} radius={0.02} />
          ))}
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Cyl key={i} r={0.13} h={0.45} position={[-0.9 + (i % 3) * 0.9, 2.67 + Math.floor(i / 3) * 1.2, 0]} color={liquid[i % 5]} opacity={0.75} />
          ))}
        </group>
      ))}
      {/* bench behind characters */}
      <group position={[0, 0, -2.8]}>
        <Box size={[6, 1.15, 1.1]} position={[0, 0.58, 0]} color={palette.white} radius={0.06} />
        <Box size={[6.1, 0.08, 1.2]} position={[0, 1.18, 0]} color={palette.ink} radius={0.02} />
        {[-2.2, -1, 0.4, 1.8].map((x, i) => (
          <group key={x} position={[x, 1.22, 0]}>
            <Cone r={0.28} h={0.55} position={[0, 0.27, 0]} color={'#dff6ff'} opacity={0.45} />
            <Sphere r={0.18} position={[0, 0.16, 0]} color={liquid[i]} emissive={liquid[i]} emissiveIntensity={0.4} />
            <Glow r={0.04} position={[0, 0.65 + ((t * 0.6 + i * 0.3) % 1) * 0.6, 0]} color={liquid[i]} intensity={1 - ((t * 0.6 + i * 0.3) % 1)} />
          </group>
        ))}
        <Glow r={0.06} position={[2.6, 1.4 + wave(t, 1, 0.05), 0.3]} color={palette.red} />
      </group>
    </group>
  );
}
