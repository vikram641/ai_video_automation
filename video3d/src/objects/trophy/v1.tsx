import React from 'react';
import {Box, Cyl, Glow, Label, ObjectMeta, ObjectProps, palette, Shadow, Sphere, Torus, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'trophy', kind: 'prop', description: 'Big golden trophy cup with handles on a wooden pedestal with name plate, twinkling sparkles'};

const GOLD = '#f2b632';

const SPARKS: [number, number, number][] = [[-0.75, 2.3, 0.2], [0.7, 2.0, 0.3], [0.45, 2.75, 0.1], [-0.5, 1.6, 0.4], [0.85, 1.4, 0.1], [-0.2, 2.95, 0.2]];

export default function Trophy({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.red;
  return (
    <group>
      <Shadow r={0.75} />
      {/* pedestal */}
      <Box size={[1.1, 0.18, 1.1]} position={[0, 0.09, 0]} color={palette.dark} radius={0.05} />
      <Box size={[0.9, 0.7, 0.9]} position={[0, 0.53, 0]} color={palette.wood} radius={0.06} />
      <Box size={[1.0, 0.1, 1.0]} position={[0, 0.93, 0]} color={palette.dark} radius={0.04} />
      <Box size={[0.62, 0.26, 0.02]} position={[0, 0.55, 0.455]} color={GOLD} emissive={'#8a5a00'} emissiveIntensity={0.35} radius={0.03} />
      <Label text={text && text.length <= 10 ? text : 'CHAMPION'} w={0.55} h={0.17} position={[0, 0.55, 0.47]} color={palette.ink} glow={false} />
      {/* cup */}
      <group position={[0, 0.98, 0]} rotation={[0, wave(t, 0.08, 0.25), 0]}>
        <Cyl r={0.32} rTop={0.22} h={0.12} position={[0, 0.06, 0]} color={GOLD} emissive={'#8a5a00'} emissiveIntensity={0.35} />
        <Cyl r={0.07} h={0.45} position={[0, 0.34, 0]} color={GOLD} emissive={'#8a5a00'} emissiveIntensity={0.35} />
        <Sphere r={0.12} position={[0, 0.45, 0]} scale={[1, 0.6, 1]} color={GOLD} emissive={'#8a5a00'} emissiveIntensity={0.35} />
        <Cyl rTop={0.52} rBottom={0.12} h={0.75} position={[0, 0.95, 0]} color={GOLD} emissive={'#8a5a00'} emissiveIntensity={0.35} sides={36} />
        <Sphere r={0.18} position={[0, 0.62, 0]} scale={[1, 0.6, 1]} color={GOLD} emissive={'#8a5a00'} emissiveIntensity={0.35} />
        <Torus r={0.52} tube={0.045} position={[0, 1.32, 0]} rotation={[Math.PI / 2, 0, 0]} color={'#ffd25e'} emissive={'#8a5a00'} emissiveIntensity={0.4} />
        <Cyl r={0.48} h={0.02} position={[0, 1.3, 0]} color={'#b8861a'} />
        {/* handles */}
        <Torus r={0.24} tube={0.05} arc={Math.PI * 1.15} position={[-0.5, 1.0, 0]} rotation={[0, 0, Math.PI * 0.43]} color={GOLD} emissive={'#8a5a00'} emissiveIntensity={0.35} />
        <Torus r={0.24} tube={0.05} arc={Math.PI * 1.15} position={[0.5, 1.0, 0]} rotation={[0, 0, -Math.PI * 0.43 - Math.PI * 0.15]} color={GOLD} emissive={'#8a5a00'} emissiveIntensity={0.35} />
        {/* star emblem */}
        <Sphere r={0.14} position={[0, 0.98, 0.33]} scale={[1, 1, 0.3]} color={a} emissive={a} emissiveIntensity={0.3} />
      </group>
      {/* sparkles */}
      {SPARKS.map((p, i) => {
        const k = Math.max(0, Math.sin(t * 2.2 + i * 1.7));
        return (
          <group key={i} position={p}>
            <Glow r={0.03 + 0.07 * k} color={'#fff6c8'} intensity={k} />
            <Box size={[0.22 * k + 0.001, 0.015, 0.015]} color={'#fffbe0'} flat radius={0} />
            <Box size={[0.015, 0.22 * k + 0.001, 0.015]} color={'#fffbe0'} flat radius={0} />
          </group>
        );
      })}
    </group>
  );
}
