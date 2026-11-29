import React from 'react';
import {Glow, ObjectMeta, ObjectProps, palette, Particles, rand, Sphere, wave} from '../../kit';

export const meta: ObjectMeta = {
  name: 'asteroid',
  kind: 'hero',
  description: 'Big lumpy grey-brown cratered space rock tumbling slowly with a glowing blue trail behind it (floats)',
};

const ROCK = '#8a7c6c';
const ROCK_DARK = '#6a5d50';

export default function Asteroid({t, accent}: ObjectProps) {
  const trail = palette.glow;
  void accent;
  // lumps around a core
  const lumps = Array.from({length: 9}).map((_, i) => {
    const th = rand(i + 1) * Math.PI * 2;
    const ph = Math.acos(rand(i + 20) * 2 - 1);
    const d = 0.75 + rand(i + 40) * 0.25;
    return {
      p: [Math.sin(ph) * Math.cos(th) * d, Math.cos(ph) * d, Math.sin(ph) * Math.sin(th) * d] as [number, number, number],
      r: 0.55 + rand(i + 60) * 0.3,
      c: i % 3 === 0 ? ROCK_DARK : ROCK,
    };
  });
  // craters on the surface (spheres sunk into it)
  const craters = Array.from({length: 11}).map((_, i) => {
    const th = rand(i + 101) * Math.PI * 2;
    const ph = Math.acos(rand(i + 120) * 2 - 1);
    const d = 1.18;
    return {
      p: [Math.sin(ph) * Math.cos(th) * d, Math.cos(ph) * d, Math.sin(ph) * Math.sin(th) * d] as [number, number, number],
      r: 0.14 + rand(i + 140) * 0.16,
    };
  });
  return (
    <group position={[0.2, 2.8 + wave(t, 0.15, 0.15), 0]}>
      {/* trail streaming to the upper left */}
      {Array.from({length: 9}).map((_, i) => {
        const k = i + 1;
        return <Glow key={i} r={1.2 - i * 0.1} position={[-k * 0.32, k * 0.22, -k * 0.2]} color={trail} intensity={0.35 - i * 0.035} />;
      })}
      <group position={[-1.4, 0.9, -0.6]}>
        <Particles t={t} count={50} area={[2.4, 1.6, 1.2]} color={'#c8f6ff'} size={0.07} fall={-0.25} seed={7} />
      </group>
      <group rotation={[t * 0.35, t * 0.22, 0.3]}>
        <Sphere r={1.05} color={ROCK} scale={[1.15, 0.92, 1]} />
        {lumps.map((l, i) => (
          <Sphere key={i} r={l.r} position={l.p} color={l.c} />
        ))}
        {craters.map((c, i) => (
          <group key={i} position={c.p}>
            <Sphere r={c.r * 1.25} color={'#9d8f7e'} scale={[1, 1, 1]} />
            <Sphere r={c.r} position={[c.p[0] * 0.08, c.p[1] * 0.08, c.p[2] * 0.08]} color={'#4b4239'} />
          </group>
        ))}
      </group>
      
    </group>
  );
}
