import React from 'react';
import {Box, Cyl, Floor, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, Plane, Screen, Sphere, Stick, Torus, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'bank', kind: 'set', description: 'Grand bank lobby: giant round steel vault door, gold BANK sign, teller counters with glass, marble floor and columns'};

const MARBLE = '#f2efe8';
const GOLD = '#e8b923';

function Teller({x, rot, label, t, i}: {x: number; rot: number; label: string; t: number; i: number}) {
  return (
    <group position={[x, 0, -3.6]} rotation={[0, rot, 0]}>
      <Box size={[2.2, 1.3, 0.9]} position={[0, 0.65, 0]} color={'#7a4a2c'} radius={0.05} />
      <Box size={[2.3, 0.1, 1.0]} position={[0, 1.35, 0]} color={MARBLE} radius={0.03} />
      <Box size={[2.2, 0.08, 0.05]} position={[0, 0.3, 0.46]} color={GOLD} metal radius={0} />
      <Box size={[2.2, 1.1, 0.04]} position={[0, 1.95, 0]} color={palette.sky} opacity={0.3} radius={0.02} />
      {[-1.1, 0, 1.1].map((xx) => (
        <Box key={xx} size={[0.06, 1.2, 0.08]} position={[xx, 1.95, 0]} color={GOLD} metal radius={0.02} />
      ))}
      <Box size={[2.3, 0.1, 0.12]} position={[0, 2.55, 0]} color={GOLD} metal radius={0.03} />
      <Box size={[0.8, 0.28, 0.06]} position={[-0.5, 2.82, 0]} color={palette.navy} radius={0.04} />
      <Label text={label} w={0.7} h={0.2} position={[-0.5, 2.82, 0.04]} color={palette.white} />
      <Glow r={0.06} position={[0.6, 2.82, 0.04]} color={palette.green} intensity={0.6 + 0.4 * wave(t, 0.6, 1, i)} />
      {/* cash on counter */}
      <Box size={[0.35, 0.06, 0.18]} position={[0.3, 1.43, 0.2]} color={'#7dc97a'} radius={0.01} />
      <Box size={[0.35, 0.06, 0.18]} position={[0.32, 1.49, 0.2]} rotation={[0, 0.2, 0]} color={'#8fd98a'} radius={0.01} />
    </group>
  );
}

export default function Bank({t, text, accent}: ObjectProps) {
  const a = accent ?? GOLD;
  const spin = t * 0.15;
  return (
    <group>
      <color attach="background" args={['#efe7d6']} />
      <Lights mood="studio" t={t} />
      <Floor color={'#f3efe7'} color2={'#c9bfae'} pattern="checker" repeat={16} />
      <Plane size={[30, 14]} position={[0, 6, -6]} color={'#e9dcc4'} />
      <Box size={[30, 0.4, 0.2]} position={[0, 6.2, -5.9]} color={MARBLE} radius={0.03} />
      {/* columns */}
      {[-2.5, 2.5, -4.6, 4.6].map((x) => (
        <group key={x} position={[x, 0, -5.4]}>
          <Box size={[0.8, 0.35, 0.8]} position={[0, 0.17, 0]} color={MARBLE} radius={0.04} />
          <Cyl r={0.3} h={5.6} position={[0, 3.1, 0]} color={'#ffffff'} sides={18} />
          <Box size={[0.85, 0.3, 0.85]} position={[0, 6.0, 0]} color={MARBLE} radius={0.04} />
        </group>
      ))}
      {/* BANK sign */}
      <Box size={[2.8, 0.75, 0.1]} position={[0, 5.45, -5.85]} color={palette.navy} radius={0.08} />
      <Label text="BANK" w={2.4} h={0.62} position={[0, 5.45, -5.78]} color={a} />
      {/* vault: frame + door */}
      <group position={[0, 2.5, -5.8]}>
        <Box size={[3.6, 3.6, 0.2]} color={'#5c6370'} radius={0.12} />
        <Cyl r={1.6} h={0.3} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.12]} color={'#7d8696'} metal />
        <group position={[0.15, 0, 0.32]} rotation={[0, -0.12, 0]}>
          <Cyl r={1.45} h={0.35} rotation={[Math.PI / 2, 0, 0]} color={palette.steel} metal />
          <Torus r={1.2} tube={0.05} position={[0, 0, 0.19]} color={'#8e97a6'} metal />
          {Array.from({length: 12}).map((_, i) => {
            const ang = (i / 12) * Math.PI * 2;
            return <Sphere key={i} r={0.07} position={[Math.cos(ang) * 1.32, Math.sin(ang) * 1.32, 0.18]} color={a} metal />;
          })}
          {/* wheel handle */}
          <group position={[0, 0, 0.3]} rotation={[0, 0, spin]}>
            <Torus r={0.5} tube={0.05} color={a} metal />
            {[0, 1, 2].map((i) => (
              <Box key={i} size={[1.1, 0.08, 0.08]} rotation={[0, 0, (i * Math.PI) / 3]} color={a} metal radius={0.03} />
            ))}
            <Cyl r={0.14} h={0.15} rotation={[Math.PI / 2, 0, 0]} color={palette.dark} metal />
          </group>
          {/* dial */}
          <Cyl r={0.2} h={0.1} rotation={[Math.PI / 2, 0, 0]} position={[0.75, 0.55, 0.2]} color={palette.dark} />
          <Glow r={0.04} position={[0.75, 0.55, 0.27]} color={palette.red} intensity={0.6 + 0.4 * wave(t, 1, 1)} />
        </group>
        {/* hinges */}
        {[0.9, -0.9].map((y) => (
          <Box key={y} size={[0.3, 0.45, 0.4]} position={[-1.6, y, 0.25]} color={'#5c6370'} metal radius={0.06} />
        ))}
      </group>
      {/* gold bars peeking at vault base */}
      {[-0.4, 0, 0.4].map((x, i) => (
        <Box key={x} size={[0.35, 0.16, 0.2]} position={[x, 0.68 + (i === 1 ? 0.16 : 0), -5.4]} color={GOLD} metal radius={0.03} />
      ))}
      <Box size={[1.5, 0.6, 0.6]} position={[0, 0.3, -5.4]} color={'#5c6370'} radius={0.05} />
      {/* rate tickers */}
      <Screen w={1.3} h={0.6} position={[-3.6, 4.4, -5.75]} text={text || 'RATES 5%'} bg={palette.screen} fg={palette.green} />
      <Screen w={1.3} h={0.6} position={[3.6, 4.4, -5.75]} text="OPEN" bg={palette.screen} fg={palette.yellow} />
      {/* teller counters */}
      <Teller x={-3.1} rot={0.3} label="TELLER 1" t={t} i={0} />
      <Teller x={3.1} rot={-0.3} label="TELLER 2" t={t} i={1} />
      {/* velvet rope stanchions */}
      {[-2.4, 2.4].map((x) => (
        <group key={x}>
          {[-2.0, -1.0].map((z) => (
            <group key={z} position={[x, 0, z]}>
              <Cyl r={0.15} h={0.05} position={[0, 0.03, 0]} color={a} metal />
              <Stick from={[0, 0, 0]} to={[0, 1.0, 0]} r={0.03} color={a} />
              <Sphere r={0.06} position={[0, 1.04, 0]} color={a} metal />
            </group>
          ))}
          <Stick from={[x, 0.95, -2.0]} to={[x, 0.8, -1.5]} r={0.03} color={palette.red} />
          <Stick from={[x, 0.8, -1.5]} to={[x, 0.95, -1.0]} r={0.03} color={palette.red} />
        </group>
      ))}
      {/* chandeliers */}
      {[-2.2, 2.2].map((x) => (
        <group key={x} position={[x, 7.2, -3.6]}>
          <Stick from={[0, 1.2, 0]} to={[0, 0.2, 0]} r={0.02} color={a} />
          <Glow r={0.25} color={'#fff1c4'} intensity={0.9} />
        </group>
      ))}
    </group>
  );
}
