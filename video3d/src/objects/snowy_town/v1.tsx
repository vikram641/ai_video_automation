import React from 'react';
import {Box, Cone, Cyl, Floor, Glow, Lights, ObjectMeta, ObjectProps, palette, Particles, Sky, Sphere} from '../../kit';

export const meta: ObjectMeta = {name: 'snowy_town', kind: 'set', description: 'Winter storm street: snow-covered houses and parked cars, glowing street lamp, snowdrifts and falling snow'};

const SNOW = '#f4f8ff';

const HOUSES = [
  {x: -3.8, z: -5.4, w: 2.4, h: 2.2, c: palette.red},
  {x: -0.9, z: -6.2, w: 2.6, h: 2.8, c: '#3f7fbf'},
  {x: 2.0, z: -5.6, w: 2.3, h: 2.3, c: palette.yellow},
  {x: 4.6, z: -6.4, w: 2.4, h: 2.6, c: palette.teal},
];

const SnowCar = ({c, p, r = 0}: {c: string; p: [number, number, number]; r?: number}) => (
  <group position={p} rotation={[0, r, 0]}>
    <Box size={[1.9, 0.5, 0.95]} position={[0, 0.5, 0]} color={c} radius={0.16} />
    <Box size={[1.05, 0.45, 0.88]} position={[-0.1, 0.95, 0]} color={c} radius={0.16} />
    <Box size={[0.95, 0.34, 0.9]} position={[-0.1, 0.96, 0]} color={palette.sky} radius={0.1} opacity={0.85} />
    <Box size={[1.1, 0.2, 0.92]} position={[-0.1, 1.24, 0]} color={SNOW} radius={0.1} />
    <Box size={[0.6, 0.12, 0.96]} position={[0.62, 0.78, 0]} color={SNOW} radius={0.06} />
    {[-0.6, 0.6].map((x) => (
      <Cyl key={x} r={0.26} h={1.0} position={[x, 0.26, 0]} rotation={[Math.PI / 2, 0, 0]} color={palette.ink} />
    ))}
    <Sphere r={0.5} position={[0, 0.05, 0.4]} scale={[2.2, 0.5, 0.6]} color={SNOW} />
  </group>
);

export default function SnowyTown({t}: ObjectProps) {
  const flick = 0.9 + 0.1 * Math.sin(t * 9) * Math.sin(t * 3.3);
  return (
    <group>
      <Sky top={'#7d8fb0'} bottom={'#dfe7f2'} />
      <Lights mood="day" t={t} />
      <Floor color={SNOW} />
      {/* slushy road with tyre tracks */}
      <Box size={[40, 0.02, 2.4]} position={[0, 0.01, -2.6]} color={'#c9d3e2'} radius={0} />
      {[-3.0, -2.2].map((z) => (
        <Box key={z} size={[40, 0.025, 0.25]} position={[0, 0.012, z]} color={'#9aa6b8'} radius={0} />
      ))}
      {/* houses */}
      {HOUSES.map((h, i) => (
        <group key={i} position={[h.x, 0, h.z]}>
          <Box size={[h.w, h.h, 2]} position={[0, h.h / 2, 0]} color={h.c} radius={0.05} />
          <Cone r={h.w * 0.8} h={1.4} sides={4} position={[0, h.h + 0.7, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1, 1, 0.7]} color={SNOW} />
          <Box size={[h.w + 0.2, 0.18, 2.15]} position={[0, h.h + 0.05, 0]} color={SNOW} radius={0.08} />
          <Box size={[0.55, 1.0, 0.06]} position={[0, 0.5, 1.01]} color={palette.brown} radius={0.03} />
          {[-1, 1].map((s) => (
            <group key={s} position={[s * h.w * 0.3, h.h * 0.6, 1.01]}>
              <Box size={[0.5, 0.5, 0.05]} color={'#ffe2a0'} emissive={palette.yellow} emissiveIntensity={0.55} radius={0.02} />
              <Box size={[0.6, 0.08, 0.14]} position={[0, -0.28, 0.04]} color={SNOW} radius={0.03} />
            </group>
          ))}
          <Box size={[0.35, 0.8, 0.35]} position={[h.w * 0.25, h.h + 1.0, -0.3]} color={'#8a5a3b'} radius={0.03} />
          <Box size={[0.42, 0.14, 0.42]} position={[h.w * 0.25, h.h + 1.45, -0.3]} color={SNOW} radius={0.06} />
        </group>
      ))}
      {/* snowy pine trees */}
      {[[-5.6, -7.2], [3.3, -8.4], [-2.6, -8.8]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]} scale={1.2}>
          <Cyl r={0.1} h={0.6} position={[0, 0.3, 0]} color={palette.brown} />
          <Cone r={0.8} h={1.2} position={[0, 1.1, 0]} color={'#2f6b4a'} />
          <Cone r={0.55} h={0.9} position={[0, 1.8, 0]} color={'#2f6b4a'} />
          <Cone r={0.3} h={0.5} position={[0, 2.35, 0]} color={SNOW} />
        </group>
      ))}
      {/* parked cars buried in snow */}
      <SnowCar c={palette.red} p={[-3.0, 0, -2.6]} r={0.05} />
      <SnowCar c={palette.blue} p={[3.1, 0, -3.0]} r={-0.08} />
      {/* street lamp */}
      <group position={[1.9, 0, -3.6]}>
        <Cyl r={0.07} h={3.6} position={[0, 1.8, 0]} color={palette.dark} />
        <Cyl rTop={0.12} rBottom={0.3} h={0.4} position={[0, 3.75, 0]} color={palette.dark} />
        <Sphere r={0.17} position={[0, 3.5, 0]} color={'#fff2c4'} emissive={'#ffd27a'} emissiveIntensity={1.2 * flick} />
        <Glow r={0.32} position={[0, 3.5, 0]} color={'#ffd27a'} intensity={0.25 * flick} />
        <Cone r={0.32} h={0.18} position={[0, 4.05, 0]} color={SNOW} />
      </group>
      <pointLight position={[1.9, 3.4, -3.4]} intensity={6 * flick} distance={6} color={'#ffd8a0'} />
      {/* snowdrifts */}
      {[[-4.5, -1.2], [4.4, -1.6], [-1.0, -4.2]].map(([x, z], i) => (
        <Sphere key={i} r={0.9} position={[x, 0, z]} scale={[1.6, 0.35, 0.8]} color={SNOW} />
      ))}
      {/* falling snow */}
      <group position={[0, 0, 0]}>
        <Particles t={t} count={260} area={[12, 8, 10]} color={palette.white} size={0.09} fall={0.9} seed={3} />
      </group>
    </group>
  );
}
