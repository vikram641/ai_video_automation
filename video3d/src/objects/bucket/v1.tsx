import React from 'react';
import {Cyl, Glow, ObjectMeta, ObjectProps, palette, rand, Shadow, Sphere, Torus, wave} from '../../kit';

export const meta: ObjectMeta = {
  name: 'bucket',
  kind: 'prop',
  description: 'Bright plastic bucket overflowing with shiny silver balls and gold coins, a few spilled on the floor, sparkles',
};

export default function Bucket({t, accent}: ObjectProps) {
  const col = accent ?? palette.blue;
  const balls = Array.from({length: 22}).map((_, i) => {
    const a = rand(i + 3) * Math.PI * 2;
    const rr = Math.sqrt(rand(i + 40)) * 0.34;
    const y = 0.86 + Math.sqrt(Math.max(0, 1 - (rr / 0.42) ** 2)) * 0.15 + rand(i + 70) * 0.04;
    return [Math.cos(a) * rr, y, Math.sin(a) * rr] as [number, number, number];
  });
  return (
    <group rotation={[0.08, 0, 0]} scale={1.3}>
      <Shadow r={0.75} />
      {/* bucket */}
      <Cyl rTop={0.46} rBottom={0.36} h={0.82} position={[0, 0.41, 0]} color={col} />
      <Torus r={0.46} tube={0.035} position={[0, 0.82, 0]} rotation={[Math.PI / 2, 0, 0]} color={col} />
      <Torus r={0.42} tube={0.02} position={[0, 0.6, 0]} rotation={[Math.PI / 2, 0, 0]} color={palette.white} />
      <Torus r={0.39} tube={0.02} position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]} color={palette.white} />
      {/* handle */}
      <Torus r={0.46} tube={0.018} arc={Math.PI} position={[0, 0.8, 0]} rotation={[0, 0, 0.25]} color={palette.steel} metal />
      {/* heap of balls */}
      <Sphere r={0.42} position={[0, 0.82, 0]} scale={[1, 0.35, 1]} color={palette.steel} metal />
      {balls.map((p, i) => (
        <Sphere key={i} r={0.085} position={p} color={i % 5 === 0 ? palette.yellow : palette.steel} metal />
      ))}
      {/* gold coins on top */}
      {Array.from({length: 5}).map((_, i) => (
        <Cyl key={`c${i}`} r={0.09} h={0.02} position={[-0.2 + i * 0.1, 1.02 + (i % 2) * 0.03, 0.05 - (i % 3) * 0.08]} rotation={[0.4 + i * 0.2, i, 0.3]} color={palette.yellow} metal />
      ))}
      {/* spilled */}
      {[[0.6, 0.18], [0.5, 0.42], [-0.55, 0.35], [0.7, -0.1]].map(([x, z], i) => (
        <Sphere key={`s${i}`} r={0.07} position={[x, 0.07, z]} color={palette.steel} metal />
      ))}
      <Cyl r={0.09} h={0.02} position={[-0.4, 0.015, 0.55]} color={palette.yellow} metal />
      {/* sparkles */}
      {[0, 1, 2].map((i) => (
        <Glow key={`g${i}`} r={0.06} position={[-0.2 + i * 0.2, 1.15 + i * 0.05, 0.15]} color={palette.white} intensity={Math.max(0, wave(t, 0.8, 1, i * 2))} />
      ))}
    </group>
  );
}
