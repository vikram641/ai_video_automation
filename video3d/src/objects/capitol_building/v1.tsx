import React from 'react';
import {Box, Cyl, Floor, Glow, Lights, ObjectMeta, ObjectProps, palette, Sky, Sphere, Stick, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'capitol_building', kind: 'set', description: 'Sunny plaza in front of a big white domed capitol with columns, wide steps, flags and trees'};

const STONE = '#f4f1ea';
const STONE2 = '#e2ddd1';

function Pediment({w, h, position}: {w: number; h: number; position: [number, number, number]}) {
  // triangular prism (3-sided cylinder) pointing up; position = centre of its base
  return <Cyl r={1} h={0.5} sides={3} rotation={[-Math.PI / 2, 0, 0]} scale={[w / 1.732, 1, h / 1.5]} position={[position[0], position[1] + h / 3, position[2]]} color={STONE} />;
}

function FlagPole({x, z, h, t, phase}: {x: number; z: number; h: number; t: number; phase: number}) {
  const stripes = [palette.red, palette.white, palette.red, palette.white, palette.red];
  return (
    <group position={[x, 0, z]}>
      <Cyl r={0.3} rTop={0.22} h={0.3} position={[0, 0.15, 0]} color={STONE2} />
      <Cyl r={0.045} h={h} position={[0, h / 2, 0]} color={palette.steel} metal />
      <Sphere r={0.1} position={[0, h + 0.05, 0]} color={palette.yellow} metal />
      <group position={[0, h - 0.6, 0]} rotation={[0, wave(t, 0.5, 0.12, phase), 0]}>
        {stripes.map((c, i) => (
          <Box key={i} size={[1.3, 0.16, 0.04]} position={[0.7, 0.32 - i * 0.16, 0]} color={c} radius={0} />
        ))}
        <Box size={[0.55, 0.48, 0.05]} position={[0.33, 0.16, 0.005]} color={palette.navy} radius={0} />
      </group>
    </group>
  );
}

export default function CapitolBuilding({t}: ObjectProps) {
  return (
    <group>
      <color attach="background" args={['#9fd4ff']} />
      <Sky top={'#3f97f0'} bottom={'#d8efff'} />
      <Lights mood="day" t={t} />
      <Floor color={'#e9e2d3'} color2={'#d6cdb9'} pattern="tiles" repeat={12} />
      {/* lawns */}
      {[-6.5, 6.5].map((x) => (
        <Box key={x} size={[7, 0.06, 14]} position={[x, 0.03, -6]} color={palette.green} radius={0} />
      ))}
      {/* clouds */}
      {[
        [-4.5, 9.5, -16],
        [4, 10.5, -18],
        [7, 7.5, -16],
      ].map(([x, y, z], i) => (
        <group key={i} position={[x + wave(t, 0.02, 0.3, i), y, z]}>
          <Sphere r={1.0} color={'#ffffff'} />
          <Sphere r={0.8} position={[1.1, -0.2, 0]} color={'#ffffff'} />
          <Sphere r={0.7} position={[-1.0, -0.25, 0]} color={'#ffffff'} />
        </group>
      ))}
      {/* the capitol */}
      <group position={[0, 0, -8.6]} scale={0.72}>
        <Box size={[12, 0.9, 4]} position={[0, 0.45, -0.6]} color={STONE2} radius={0.04} />
        {/* wings */}
        <Box size={[12, 2.4, 2.8]} position={[0, 2.1, -1.0]} color={STONE} radius={0.04} />
        <Box size={[12.2, 0.25, 3.0]} position={[0, 3.35, -1.0]} color={STONE2} radius={0.03} />
        {[-1, 1].map((s) =>
          [0, 1, 2, 3].map((i) => (
            <group key={`${s}${i}`}>
              <Box size={[0.4, 0.75, 0.05]} position={[s * (3.4 + i * 0.75), 2.4, 0.42]} color={'#7fa6d6'} radius={0.03} />
              <Box size={[0.4, 0.55, 0.05]} position={[s * (3.4 + i * 0.75), 1.4, 0.42]} color={'#7fa6d6'} radius={0.03} />
            </group>
          )),
        )}
        {/* central block + portico */}
        <Box size={[5.8, 3.0, 2.4]} position={[0, 2.4, -0.4]} color={STONE} radius={0.04} />
        {Array.from({length: 8}).map((_, i) => (
          <group key={i} position={[-2.45 + i * 0.7, 0, 1.2]}>
            <Cyl r={0.15} h={2.4} position={[0, 2.1, 0]} color={'#ffffff'} sides={16} />
            <Box size={[0.38, 0.12, 0.38]} position={[0, 3.34, 0]} color={STONE2} radius={0.02} />
            <Box size={[0.38, 0.12, 0.38]} position={[0, 0.96, 0]} color={STONE2} radius={0.02} />
          </group>
        ))}
        <Box size={[5.9, 0.4, 1.9]} position={[0, 3.6, 0.5]} color={STONE} radius={0.03} />
        <Pediment w={5.9} h={1.05} position={[0, 3.8, 1.2]} />
        <Box size={[1.0, 1.7, 0.05]} position={[0, 1.75, 0.82]} color={'#5a4636'} radius={0.05} />
        {/* steps */}
        {Array.from({length: 6}).map((_, i) => (
          <Box key={i} size={[5.6 + i * 0.25, 0.9 - i * 0.15, 0.4]} position={[0, (0.9 - i * 0.15) / 2, 1.6 + i * 0.38]} color={i % 2 ? STONE : STONE2} radius={0.02} />
        ))}
        {/* drum + dome */}
        <group position={[0, 0, -0.6]}>
          <Cyl r={2.1} h={0.5} position={[0, 4.15, 0]} color={STONE2} />
          <Cyl r={1.75} h={1.4} position={[0, 5.1, 0]} color={STONE} />
          {Array.from({length: 14}).map((_, i) => {
            const a = (i / 14) * Math.PI * 2;
            return <Cyl key={i} r={0.08} h={1.4} sides={10} position={[Math.sin(a) * 1.92, 5.1, Math.cos(a) * 1.92]} color={'#ffffff'} />;
          })}
          <Cyl r={2.02} h={0.2} position={[0, 5.9, 0]} color={STONE2} />
          <Cyl r={1.6} h={0.4} position={[0, 6.15, 0]} color={STONE} />
          <Sphere r={1.55} scale={[1, 1.05, 1]} position={[0, 6.3, 0]} color={'#ffffff'} />
          <Cyl r={0.28} h={0.7} position={[0, 8.0, 0]} color={STONE} />
          <Cone2 />
          <Glow r={0.12} position={[0, 8.75, 0]} color={palette.yellow} intensity={0.5 + 0.4 * wave(t, 0.5, 1)} />
        </group>
      </group>
      {/* flags and lamps on the plaza */}
      <FlagPole x={-2.6} z={-3.4} h={3.6} t={t} phase={0} />
      <FlagPole x={2.5} z={-3.4} h={3.6} t={t} phase={1.3} />
      {[-3.4, 3.4].map((x) => (
        <group key={x} position={[x, 0, -1.8]}>
          <Stick from={[0, 0, 0]} to={[0, 2.6, 0]} r={0.05} color={palette.ink} />
          <Sphere r={0.2} position={[0, 2.75, 0]} color={'#fff6d6'} emissive={'#fff1b8'} emissiveIntensity={0.5} />
        </group>
      ))}
      {/* trees */}
      {[
        [-4.6, -5.5],
        [4.6, -5.5],
        [-5.4, -3],
        [5.4, -3],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <Cyl r={0.14} h={1.2} position={[0, 0.6, 0]} color={palette.brown} />
          <Sphere r={0.85} position={[0, 1.8, 0]} color={i % 2 ? '#38a845' : palette.green} />
          <Sphere r={0.6} position={[0.35, 2.4, 0.1]} color={'#4cc95a'} />
        </group>
      ))}
    </group>
  );
}

function Cone2() {
  return (
    <group position={[0, 8.35, 0]}>
      <Sphere r={0.32} scale={[1, 0.8, 1]} color={'#ffffff'} />
      <Cyl r={0.06} h={0.4} position={[0, 0.3, 0]} color={palette.steel} />
    </group>
  );
}
