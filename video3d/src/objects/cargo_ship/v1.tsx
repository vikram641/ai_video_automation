import React from 'react';
import {Box, Cyl, Glow, Label, ObjectMeta, ObjectProps, palette, rand, wave} from '../../kit';

export const meta: ObjectMeta = {
  name: 'cargo_ship',
  kind: 'hero',
  description: 'Big container ship on blue water, deck stacked with colourful shipping containers, white bridge tower and funnel, gently rocking',
};

const CONT = [palette.red, palette.blue, palette.orange, palette.green, palette.yellow, palette.teal, palette.purple, '#c0392b'];

export default function CargoShip({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.orange;
  const rock = wave(t, 0.25, 0.035);
  const heave = wave(t, 0.25, 0.06, 1);
  // container stack grid: columns along x, rows across z, height layers
  const stacks: React.ReactNode[] = [];
  for (let cx = 0; cx < 5; cx++) {
    for (let cz = 0; cz < 2; cz++) {
      const hgt = 2 + Math.floor(rand(cx * 7 + cz * 3 + 1) * 2);
      for (let cy = 0; cy < hgt; cy++) {
        const k = cx * 13 + cz * 5 + cy * 3;
        stacks.push(
          <Box
            key={`${cx}-${cz}-${cy}`}
            size={[0.5, 0.3, 0.4]}
            position={[-1.35 + cx * 0.54, 1.12 + cy * 0.31, -0.21 + cz * 0.42]}
            color={CONT[Math.floor(rand(k + 4) * CONT.length)]}
            radius={0.03}
          />,
        );
      }
    }
  }
  return (
    <group>
      {/* water */}
      <Cyl r={2.8} h={0.3} position={[0, 0.15, 0]} color={'#2a7fd4'} sides={40} />
      {Array.from({length: 7}).map((_, i) => {
        const ang = (i / 7) * Math.PI * 2 + 0.3;
        return (
          <Box key={i} size={[0.5, 0.04, 0.07]} position={[Math.cos(ang) * (2.1 + rand(i) * 0.5), 0.31 + Math.max(0, wave(t, 0.5, 0.02, i)), Math.sin(ang) * (2.1 + rand(i) * 0.5)]} rotation={[0, -ang, 0]} color={palette.white} opacity={0.8} radius={0.02} />
        );
      })}
      <group rotation={[0, -0.42, rock]} position={[0, heave, 0]}>
        {/* hull */}
        <Box size={[3.7, 0.55, 1.0]} position={[0, 0.6, 0]} color={palette.navy} radius={0.12} />
        <Box size={[3.6, 0.22, 0.98]} position={[0, 0.3, 0]} color={palette.red} radius={0.1} />
        {/* bow (pointy front) */}
        <group position={[1.85, 0.6, 0]} rotation={[0, Math.PI / 4, 0]}>
          <Box size={[0.68, 0.55, 0.68]} color={palette.navy} radius={0.1} />
        </group>
        <group position={[1.82, 0.3, 0]} rotation={[0, Math.PI / 4, 0]}>
          <Box size={[0.62, 0.22, 0.62]} color={palette.red} radius={0.08} />
        </group>
        <Box size={[4.1, 0.06, 1.02]} position={[0.15, 0.9, 0]} color={palette.white} radius={0.02} />
        <Label text={text && text.length < 14 ? text : 'OCEAN STAR'} w={1.3} h={0.26} position={[1.0, 0.62, 0.51]} color={palette.white} glow={false} />
        {/* deck */}
        <Box size={[3.5, 0.08, 0.9]} position={[0, 0.95, 0]} color={palette.gray} radius={0.02} />
        {stacks}
        {/* bridge tower at stern */}
        <group position={[-1.6, 0, 0]}>
          <Box size={[0.55, 1.1, 0.85]} position={[0, 1.5, 0]} color={palette.white} radius={0.06} />
          <Box size={[0.7, 0.3, 1.1]} position={[0.05, 2.15, 0]} color={palette.white} radius={0.05} />
          <Box size={[0.72, 0.12, 1.12]} position={[0.05, 2.18, 0]} color={palette.sky} emissive={palette.sky} emissiveIntensity={0.3} radius={0.03} />
          {[1.25, 1.55, 1.85].map((y) => (
            <Box key={y} size={[0.57, 0.08, 0.87]} position={[0, y, 0]} color={palette.ink} radius={0.02} opacity={0.75} />
          ))}
          <Box size={[0.32, 0.45, 0.36]} position={[-0.12, 2.5, 0]} color={a} radius={0.06} />
          <Box size={[0.34, 0.08, 0.38]} position={[-0.12, 2.74, 0]} color={palette.ink} radius={0.02} />
          <Cyl r={0.02} h={0.5} position={[0.15, 2.55, 0]} color={palette.steel} />
          <Glow r={0.05} position={[0.15, 2.82, 0]} color={palette.red} intensity={(t * 0.8) % 1 < 0.5 ? 1 : 0.3} />
        </group>
        {/* bow mast */}
        <Cyl r={0.025} h={0.6} position={[1.9, 1.25, 0]} color={palette.steel} />
        <Glow r={0.05} position={[1.9, 1.57, 0]} color={palette.white} />
      </group>
      {/* foam at bow */}
      <Box size={[0.6, 0.05, 1.2]} position={[1.6, 0.31, 0.7]} rotation={[0, -0.42, 0]} color={palette.white} opacity={0.7} radius={0.02} />
    </group>
  );
}
