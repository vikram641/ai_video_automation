import React from 'react';
import {Box, Cone, Cyl, ObjectMeta, ObjectProps, palette, Particles, rand, Sphere, Torus, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'tornado', kind: 'hero', description: 'Swirling grey tornado funnel of stacked spinning rings with dust at its base and debris (boards, a roof bit, a cow-coloured box) flying around'};

const RINGS = 14;
const TOP = 5.3;

export default function Tornado({t}: ObjectProps) {
  // funnel centre line sways like a snake
  const cx = (f: number) => wave(t, 0.25, 0.35 * f, f * 2.5) + f * f * 0.3;
  return (
    <group>
      {/* dust cloud at the base */}
      {Array.from({length: 7}).map((_, i) => {
        const a = (i / 7) * Math.PI * 2 + t * 1.5;
        return <Sphere key={i} r={0.45 + (i % 3) * 0.1} position={[Math.cos(a) * 0.7, 0.3 + (i % 2) * 0.15, Math.sin(a) * 0.7]} scale={[1.2, 0.6, 1.2]} color={'#b39a7a'} opacity={0.85} />;
      })}
      {/* funnel: stacked rings, wider and faster-spinning toward the top */}
      {Array.from({length: RINGS}).map((_, i) => {
        const f = i / (RINGS - 1);
        const y = 0.35 + f * (TOP - 0.8);
        const r = 0.18 + f * f * 1.45 + f * 0.2;
        const shade = i % 2 ? '#8e96a3' : '#a7aebb';
        return (
          <group key={i} position={[cx(f), y, 0]} rotation={[0.12 * Math.sin(i), t * (3 - f * 1.2) + i * 0.7, 0.08 * Math.cos(i)]}>
            <Torus r={r} tube={0.1 + f * 0.22} color={shade} rotation={[Math.PI / 2, 0, 0]} />
            {/* streak that makes the spin readable */}
            <Box size={[0.12 + f * 0.2, 0.08 + f * 0.1, 0.5 + f * 0.8]} position={[r, 0, 0]} color={'#d3d8e0'} radius={0.03} />
          </group>
        );
      })}
      {/* inner core cone */}
      <group position={[cx(0.5), 0, 0]}>
        <Cone r={1.15} h={TOP - 0.6} position={[0, (TOP - 0.6) / 2 + 0.2, 0]} rotation={[Math.PI, t * 2, 0]} color={'#6f7785'} opacity={0.9} sides={14} />
      </group>
      {/* storm cloud cap */}
      {Array.from({length: 6}).map((_, i) => {
        const a = (i / 6) * Math.PI * 2 + t * 0.4;
        return <Sphere key={i} r={0.8} position={[cx(1) + Math.cos(a) * 1.4, TOP + 0.1, Math.sin(a) * 0.9]} scale={[1.3, 0.55, 1]} color={i % 2 ? '#5d6573' : '#6f7785'} />;
      })}
      {/* debris orbiting */}
      {Array.from({length: 7}).map((_, i) => {
        const f = 0.15 + rand(i + 3) * 0.7;
        const y = 0.6 + f * (TOP - 1.4);
        const rr = 0.5 + f * f * 1.6 + 0.45;
        const a = t * (2.4 - f) + i * 1.9;
        const spin = t * 4 + i;
        return (
          <group key={i} position={[cx(f) + Math.cos(a) * rr, y + wave(t, 0.5, 0.15, i), Math.sin(a) * rr]} rotation={[spin, spin * 0.7, spin * 0.4]}>
            {i % 4 === 0 && <Box size={[0.7, 0.08, 0.14]} color={palette.wood} radius={0.02} />}
            {i % 4 === 1 && <Box size={[0.4, 0.3, 0.3]} color={palette.white} radius={0.04}><Box size={[0.2, 0.31, 0.15]} position={[0.05, 0, 0.08]} color={palette.ink} radius={0.03} /></Box>}
            {i % 4 === 2 && <Box size={[0.5, 0.05, 0.4]} color={palette.red} radius={0.02} />}
            {i % 4 === 3 && <Cyl r={0.1} h={0.35} color={palette.teal} />}
          </group>
        );
      })}
      {/* grit swirling */}
      <group position={[0, 0, 0]} rotation={[0, t * 1.5, 0]}>
        <Particles t={t} count={70} area={[3.2, 5.5, 3.2]} color={'#c9b89a'} size={0.08} fall={-0.8} seed={9} />
      </group>
    </group>
  );
}
