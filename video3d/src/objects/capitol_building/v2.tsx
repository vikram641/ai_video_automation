import React from 'react';
import {Box, Cyl, Floor, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, Plane, Sphere, Stick, Torus, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'capitol_building', kind: 'set', description: 'Congressional hearing room: marble columns, raised wooden dais with name plates and mics, seal and flags'};

const WOOD = '#8f5a34';
const WOOD2 = '#a96c40';
const MARBLE = '#f3efe6';

export default function CapitolHearing({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.yellow;
  const names = ['SEN. LEE', 'SEN. DIAZ', 'CHAIR', 'SEN. KANE', 'SEN. PARK'];
  return (
    <group>
      <color attach="background" args={['#2a3560']} />
      <Lights mood="studio" t={t} />
      <Floor color={'#2c3f7a'} color2={'#334a8c'} pattern="grid" repeat={18} />
      {/* back wall */}
      <Plane size={[30, 14]} position={[0, 6, -6.5]} color={'#e9dfcc'} />
      <Box size={[30, 0.4, 0.3]} position={[0, 6.6, -6.3]} color={MARBLE} radius={0.04} />
      {/* columns */}
      {[-3.6, -2.0, 2.0, 3.6].map((x) => (
        <group key={x} position={[x, 0, -6.0]}>
          <Box size={[0.8, 0.4, 0.8]} position={[0, 0.2, 0]} color={MARBLE} radius={0.04} />
          <Cyl r={0.3} h={6.0} position={[0, 3.4, 0]} color={'#ffffff'} sides={18} />
          <Box size={[0.85, 0.35, 0.85]} position={[0, 6.45, 0]} color={MARBLE} radius={0.04} />
        </group>
      ))}
      {/* blue drape + seal */}
      <Box size={[3.2, 4.6, 0.08]} position={[0, 4.3, -6.35]} color={palette.navy} radius={0.04} />
      <group position={[0, 4.9, -6.25]}>
        <Cyl r={0.95} h={0.06} rotation={[Math.PI / 2, 0, 0]} color={'#f1e2b8'} />
        <Torus r={0.95} tube={0.06} color={a} metal />
        <Sphere r={0.32} position={[0, 0.1, 0.03]} scale={[1, 1, 0.3]} color={palette.navy} />
        <Label text="CONGRESS" w={1.2} h={0.22} position={[0, -0.48, 0.05]} color={palette.navy} glow={false} />
      </group>
      {/* flags */}
      {[-1.25, 1.25].map((x, k) => (
        <group key={x} position={[x, 0, -5.8]}>
          <Cyl r={0.04} h={4.6} position={[0, 2.3, 0]} color={a} metal />
          <Sphere r={0.1} position={[0, 4.65, 0]} color={a} metal />
          {[palette.red, palette.white, palette.red, palette.white].map((c, i) => (
            <Box key={i} size={[0.1, 0.3, 0.9]} position={[0, 4.2 - i * 0.3, 0.5]} color={k ? (i % 2 ? palette.yellow : palette.blue) : c} radius={0.02} />
          ))}
        </group>
      ))}
      {/* two-tier dais */}
      <group position={[0, 0, -3.9]}>
        <Box size={[6.4, 0.5, 2.6]} position={[0, 0.25, -0.6]} color={WOOD} radius={0.04} />
        {/* chairs */}
        {names.map((_, i) => (
          <Box key={i} size={[0.7, 1.4, 0.2]} position={[-2.4 + i * 1.2, 2.6, -1.2]} color={i === 2 ? '#7a2430' : '#2f3f6b'} radius={0.12} />
        ))}
        <Box size={[6.2, 1.9, 0.9]} position={[0, 0.95, 0.3]} color={WOOD2} radius={0.06} />
        <Box size={[6.4, 0.12, 1.1]} position={[0, 1.95, 0.25]} color={WOOD} radius={0.03} />
        {[-2.4, -1.2, 0, 1.2, 2.4].map((x) => (
          <Box key={x} size={[1.0, 1.3, 0.05]} position={[x, 0.9, 0.77]} color={WOOD} radius={0.04} />
        ))}
        <Box size={[2.6, 0.32, 0.04]} position={[0, 1.55, 0.81]} color={palette.navy} radius={0.03} />
        <Label text={text || 'HEARING'} w={2.4} h={0.26} position={[0, 1.55, 0.835]} color={a} />
        {names.map((n, i) => (
          <group key={n} position={[-2.4 + i * 1.2, 2.01, 0.55]}>
            <Box size={[0.85, 0.22, 0.12]} position={[0, 0.11, 0.1]} rotation={[-0.25, 0, 0]} color={'#f6f0de'} radius={0.02} />
            <Label text={n} w={0.75} h={0.13} position={[0, 0.12, 0.17]} rotation={[-0.25, 0, 0]} color={palette.ink} glow={false} />
            <Cyl r={0.08} h={0.04} position={[0.25, 0.02, -0.15]} color={palette.ink} />
            <Stick from={[0.25, 0.02, -0.15]} to={[0.18, 0.45, 0.05]} r={0.012} color={palette.ink} />
            <Sphere r={0.035} position={[0.18, 0.47, 0.06]} color={palette.ink} />
            <Glow r={0.03} position={[0.25, 0.06, -0.06]} color={palette.red} intensity={0.6 + 0.4 * wave(t, 0.5, 1, i)} />
            <Cyl r={0.05} h={0.18} position={[-0.25, 0.09, -0.2]} color={'#dff3ff'} opacity={0.6} />
          </group>
        ))}
      </group>
      {/* side mic stands in front of dais edges */}
      {[-2.7, 2.7].map((x) => (
        <group key={x} position={[x, 0, -1.8]}>
          <Cyl r={0.22} h={0.04} position={[0, 0.02, 0]} color={palette.ink} />
          <Stick from={[0, 0, 0]} to={[0, 1.7, 0]} r={0.025} color={palette.ink} />
          <Stick from={[0, 1.7, 0]} to={[0, 1.95, 0.2]} r={0.015} color={palette.ink} />
          <Sphere r={0.06} position={[0, 1.98, 0.22]} color={palette.dark} />
        </group>
      ))}
      {/* chandeliers */}
      {[-2.4, 2.4].map((x) => (
        <group key={x} position={[x, 7.2, -3.6]}>
          <Stick from={[0, 1.2, 0]} to={[0, 0.2, 0]} r={0.02} color={a} />
          <Torus r={0.4} tube={0.04} rotation={[Math.PI / 2, 0, 0]} color={a} metal />
          <Glow r={0.25} color={'#fff1c4'} intensity={0.9} />
        </group>
      ))}
    </group>
  );
}
