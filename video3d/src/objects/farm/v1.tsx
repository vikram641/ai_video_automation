import React from 'react';
import {Box, Cone, Cyl, Floor, Lights, ObjectMeta, ObjectProps, palette, Sky, Sphere, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'farm', kind: 'set', description: 'Sunny farm: big red barn, wooden fence, striped green fields, hay bales and a little green tractor'};

const Cloud = ({p, s = 1}: {p: [number, number, number]; s?: number}) => (
  <group position={p} scale={s}>
    <Sphere r={0.7} color={palette.white} />
    <Sphere r={0.55} position={[0.75, -0.1, 0]} color={palette.white} />
    <Sphere r={0.5} position={[-0.75, -0.15, 0]} color={palette.white} />
  </group>
);

export default function Farm({t, accent}: ObjectProps) {
  const barn = accent && accent !== palette.orange ? accent : palette.red;
  return (
    <group>
      <Sky top={'#4fa8ff'} bottom={'#d8f0ff'} />
      <Lights mood="day" t={t} />
      <Floor color={'#7ccf5a'} />
      {/* crop field rows behind the fence */}
      {Array.from({length: 7}).map((_, i) => (
        <Box key={i} size={[30, 0.08, 0.45]} position={[0, 0.04, -7.5 - i * 0.9]} color={i % 2 ? '#5cb043' : '#a7d86a'} radius={0} />
      ))}
      {/* hills */}
      <Sphere r={9} position={[-9, -6.5, -22]} color={'#5cb043'} />
      <Sphere r={11} position={[8, -8, -24]} color={'#4ea43a'} />
      {/* sun + clouds */}
      <Sphere r={1.1} position={[4.5, 9, -20]} color={palette.yellow} emissive={palette.yellow} emissiveIntensity={0.9} />
      <Cloud p={[-3.5 + wave(t, 0.03, 0.4), 8.2, -16]} s={1.2} />
      <Cloud p={[2 + wave(t, 0.03, 0.4, 2), 9.8, -18]} />

      {/* barn */}
      <group position={[0.6, 0, -5.4]}>
        <Box size={[3.2, 2.6, 2.6]} position={[0, 1.3, 0]} color={barn} radius={0.05} />
        <Cone r={2.35} h={1.6} sides={4} position={[0, 3.4, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1, 1, 0.82]} color={'#7a2a2e'} />
        <Box size={[3.35, 0.12, 2.75]} position={[0, 2.6, 0]} color={palette.white} radius={0.03} />
        {/* doors with white X trim */}
        <Box size={[1.5, 1.7, 0.06]} position={[0, 0.85, 1.31]} color={'#a8252f'} radius={0.03} />
        <Box size={[1.6, 0.1, 0.08]} position={[0, 1.7, 1.33]} color={palette.white} radius={0.02} />
        <Box size={[0.1, 1.7, 0.08]} position={[0, 0.85, 1.34]} color={palette.white} radius={0.02} />
        {[-1, 1].map((s) => (
          <Box key={s} size={[0.1, 2.1, 0.06]} position={[s * 0.37, 0.85, 1.35]} rotation={[0, 0, s * 0.6]} color={palette.white} radius={0.02} />
        ))}
        {/* hay loft window */}
        <Box size={[0.7, 0.55, 0.06]} position={[0, 3.15, 1.0]} color={palette.white} radius={0.03} />
        <Box size={[0.55, 0.42, 0.08]} position={[0, 3.15, 1.02]} color={palette.yellow} radius={0.02} />
        {/* silo */}
        <Cyl r={0.7} h={3.8} position={[2.3, 1.9, -0.4]} color={palette.steel} metal />
        <Sphere r={0.72} position={[2.3, 3.8, -0.4]} color={palette.gray} metal />
      </group>

      {/* wooden fence */}
      {Array.from({length: 13}).map((_, i) => (
        <Box key={i} size={[0.14, 0.9, 0.14]} position={[-6 + i, 0.45, -2.8]} color={palette.wood} radius={0.03} />
      ))}
      {[0.35, 0.7].map((y) => (
        <Box key={y} size={[12.2, 0.1, 0.06]} position={[0, y, -2.74]} color={'#c48b5a'} radius={0.02} />
      ))}

      {/* hay bales */}
      {[[-2.6, -1.9], [-3.3, -2.0], [2.7, -1.6]].map(([x, z], i) => (
        <group key={i} position={[x, 0.4, z]} rotation={[0, 0, Math.PI / 2]}>
          <Cyl r={0.4} h={0.6} color={'#f0c75a'} />
          <Cyl r={0.25} h={0.62} color={'#d9a93c'} />
        </group>
      ))}
      <Cyl r={0.4} h={0.6} position={[-2.95, 1.1, -2.0]} rotation={[0, 0, Math.PI / 2]} color={'#f0c75a'} />

      {/* tractor */}
      <group position={[-3.1, 0, -4.2]} rotation={[0, 0.5, 0]}>
        <Box size={[1.4, 0.6, 0.8]} position={[0.2, 0.75, 0]} color={palette.green} radius={0.1} />
        <Box size={[0.7, 0.8, 0.8]} position={[-0.3, 1.45, 0]} color={palette.green} radius={0.08} />
        <Box size={[0.6, 0.5, 0.82]} position={[-0.3, 1.5, 0]} color={palette.sky} opacity={0.8} radius={0.06} />
        <Cyl r={0.06} h={0.6} position={[0.6, 1.3, 0.2]} color={palette.dark} />
        {[-1, 1].map((s) => (
          <group key={s}>
            <Cyl r={0.5} h={0.25} position={[-0.4, 0.5, s * 0.5]} rotation={[Math.PI / 2, 0, 0]} color={palette.ink} />
            <Cyl r={0.22} h={0.27} position={[-0.4, 0.5, s * 0.5]} rotation={[Math.PI / 2, 0, 0]} color={palette.yellow} />
            <Cyl r={0.28} h={0.2} position={[0.65, 0.28, s * 0.45]} rotation={[Math.PI / 2, 0, 0]} color={palette.ink} />
          </group>
        ))}
      </group>

      {/* trees */}
      {[[4.2, -6.5], [-5, -7]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <Cyl r={0.15} h={1.4} position={[0, 0.7, 0]} color={palette.brown} />
          <Sphere r={0.9} position={[0, 1.9, 0]} color={'#3a9a3e'} />
        </group>
      ))}
    </group>
  );
}
