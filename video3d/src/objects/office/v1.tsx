import React from 'react';
import {Box, Cyl, Floor, Lights, ObjectMeta, ObjectProps, palette, Plane, rand, Screen, Sphere} from '../../kit';

export const meta: ObjectMeta = {name: 'office', kind: 'set', description: 'Corporate office: big window with city skyline, desk with monitor, plant, wall chart'};

export default function Office({t, text}: ObjectProps) {
  return (
    <group>
      <color attach="background" args={['#cfe6ff']} />
      <Lights mood="day" t={t} />
      <Floor color={'#c9b49a'} color2={'#bda78c'} pattern="tiles" repeat={16} />
      <Plane size={[30, 14]} position={[0, 6, -6]} color={'#eef0f3'} />
      {/* window with skyline */}
      <group position={[-2.6, 4, -5.9]}>
        <Box size={[5.4, 3.6, 0.1]} color={palette.dark} radius={0.04} />
        <Plane size={[5.1, 3.3]} position={[0, 0, 0.06]} color={'#9fd2ff'} />
        {Array.from({length: 8}).map((_, i) => {
          const h = 0.8 + rand(i + 7) * 2;
          return <Box key={i} size={[0.5, h, 0.02]} position={[-2.2 + i * 0.62, -1.65 + h / 2, 0.08]} color={'#6a86b8'} radius={0} />;
        })}
        <Box size={[0.08, 3.4, 0.05]} position={[0, 0, 0.1]} color={palette.dark} radius={0} />
      </group>
      {/* wall chart */}
      <Screen w={2.4} h={1.6} position={[3.6, 4.2, -5.85]} text={text || 'Q3 +12%'} bg={palette.white} fg={palette.blue} frame={palette.gray} />
      {/* desk behind */}
      <group position={[2.6, 0, -3.2]}>
        <Box size={[3, 0.12, 1.4]} position={[0, 1.2, 0]} color={palette.wood} radius={0.04} />
        {[-1.35, 1.35].map((x) => (
          <Box key={x} size={[0.1, 1.2, 1.3]} position={[x, 0.6, 0]} color={palette.dark} radius={0.02} />
        ))}
        <Screen w={1.2} h={0.7} position={[0, 1.75, -0.3]} text="EMAIL" bg={palette.screen} />
      </group>
      {/* plant */}
      <group position={[-4.6, 0, -3.5]}>
        <Cyl r={0.35} rBottom={0.28} h={0.7} position={[0, 0.35, 0]} color={palette.orange} />
        {[0, 1, 2, 3, 4].map((i) => (
          <Sphere key={i} r={0.35} position={[Math.cos(i * 1.3) * 0.25, 1.0 + (i % 2) * 0.3, Math.sin(i * 1.3) * 0.25]} color={palette.green} />
        ))}
      </group>
    </group>
  );
}
