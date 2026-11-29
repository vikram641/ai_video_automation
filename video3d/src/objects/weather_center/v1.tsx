import React from 'react';
import {Box, Floor, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, Plane, Sphere, Torus, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'weather_center', kind: 'set', description: 'TV weather studio: giant radar map screen with a swirling storm, temperature numbers, headline banner'};

const TEMPS: [string, number, number, string][] = [
  ['72°', -2.2, 0.35, palette.orange],
  ['58°', 2.1, 0.45, palette.sky],
  ['81°', -1.5, -0.95, palette.red],
  ['64°', 2.2, -0.8, palette.yellow],
];

export default function WeatherCenter({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.orange;
  const spin = -t * 0.6;
  const sweep = t * 1.2;
  return (
    <group>
      <color attach="background" args={['#0c1838']} />
      <Lights mood="studio" t={t} />
      <Floor color={'#1a2856'} color2={'#22336a'} pattern="tiles" repeat={14} />
      <Plane size={[30, 14]} position={[0, 6, -6.2]} color={'#14204a'} />
      {/* side light panels */}
      {[-3.6, 3.6].map((x, i) => (
        <Box key={x} size={[0.6, 5.6, 0.1]} position={[x, 3.0, -6.0]} color={palette.blue} emissive={palette.blue} emissiveIntensity={0.6 + 0.2 * wave(t, 0.3, 1, i)} />
      ))}

      {/* big map screen */}
      <group position={[0, 4.0, -5.9]}>
        <Box size={[6.3, 3.6, 0.14]} position={[0, 0, -0.08]} color={palette.dark} radius={0.08} />
        <Plane size={[6.0, 3.3]} color={'#1d5fa8'} flat />
        {/* land masses */}
        <Sphere r={1} position={[-1.6, 0.2, 0.01]} scale={[1.5, 1.1, 0.01]} color={'#4fbf6a'} flat />
        <Sphere r={1} position={[-0.6, -0.7, 0.012]} scale={[1.1, 0.7, 0.01]} color={'#5ccc72'} flat />
        <Sphere r={1} position={[1.9, 0.4, 0.011]} scale={[1.0, 1.3, 0.01]} color={'#4fbf6a'} flat />
        <Sphere r={1} position={[1.4, -1.0, 0.013]} scale={[0.7, 0.5, 0.01]} color={'#d9c36a'} flat />
        {/* rain band */}
        <Sphere r={1} position={[-1.9, -0.2, 0.02]} scale={[0.7, 0.35, 0.01]} rotation={[0, 0, 0.5]} color={'#7ee08a'} opacity={0.8} flat />
        <Sphere r={1} position={[-1.8, -0.15, 0.022]} scale={[0.4, 0.18, 0.01]} rotation={[0, 0, 0.5]} color={palette.yellow} opacity={0.85} flat />
        {/* swirling storm */}
        <group position={[0.3, -0.15, 0.04]} rotation={[0, 0, spin]}>
          <Sphere r={0.95} scale={[1, 1, 0.01]} color={'#ffffff'} opacity={0.25} flat />
          {[0, 1, 2].map((i) => (
            <group key={i} rotation={[0, 0, (i * Math.PI * 2) / 3]}>
              <Torus r={0.55} tube={0.09} arc={Math.PI * 0.9} position={[0.22, 0, 0]} color={palette.white} flat />
              <Torus r={0.3} tube={0.07} arc={Math.PI * 0.8} position={[0.1, 0.05, 0.005]} color={palette.pink} flat />
            </group>
          ))}
          <Sphere r={0.13} scale={[1, 1, 0.01]} position={[0, 0, 0.01]} color={'#1d5fa8'} flat />
        </group>
        <Glow r={0.25} position={[0.3, -0.15, 0.08]} color={palette.pink} intensity={0.35} />
        {/* radar sweep line */}
        <group position={[0.3, -0.15, 0.05]} rotation={[0, 0, -sweep]}>
          <Box size={[1.4, 0.025, 0.01]} position={[0.7, 0, 0]} color={palette.glow} flat radius={0} />
        </group>
        {/* temperatures */}
        {TEMPS.map(([s, x, y, c]) => (
          <group key={s} position={[x, y, 0.06]}>
            <Sphere r={0.32} scale={[1.25, 1, 0.01]} color={palette.ink} opacity={0.6} flat />
            <Label text={s} w={0.75} h={0.42} position={[0, 0, 0.01]} color={c} />
          </group>
        ))}
        {/* headline banner */}
        <Box size={[6.0, 0.6, 0.05]} position={[0, 1.35, 0.06]} color={a} radius={0} flat />
        <Label text={text || 'STORM WARNING'} w={5.4} h={0.5} position={[0, 1.35, 0.1]} color={palette.white} />
      </group>

      {/* weather desk / podium at the back left */}
      <group position={[-2.6, 0, -3.6]}>
        <Box size={[1.4, 1.2, 0.8]} position={[0, 0.6, 0]} color={'#e9edf5'} radius={0.1} />
        <Box size={[1.42, 0.16, 0.02]} position={[0, 0.7, 0.41]} color={a} emissive={a} emissiveIntensity={0.6} radius={0} />
        <Sphere r={0.18} position={[0, 0.35, 0.41]} scale={[1, 1, 0.1]} color={palette.yellow} emissive={palette.yellow} emissiveIntensity={0.5} />
      </group>
      {/* sun + cloud icon panel at back right */}
      <group position={[2.7, 1.2, -4.8]}>
        <Box size={[1.3, 1.3, 0.1]} color={palette.navy} radius={0.15} />
        <Sphere r={0.28} position={[0.18, 0.18, 0.08]} scale={[1, 1, 0.2]} color={palette.yellow} emissive={palette.yellow} emissiveIntensity={0.8} />
        <Sphere r={0.22} position={[-0.15, -0.12, 0.12]} scale={[1, 1, 0.2]} color={palette.white} />
        <Sphere r={0.18} position={[0.12, -0.15, 0.13]} scale={[1, 1, 0.2]} color={palette.white} />
        <Box size={[1.4, 0.06, 0.1]} position={[0, -1.2 / 2 - 0.05, 0]} color={palette.steel} radius={0} />
      </group>
      <Box size={[0.1, 0.6, 0.1]} position={[2.7, 0.3, -4.8]} color={palette.steel} radius={0.02} />
      {/* studio ceiling spots */}
      {[-2.4, 0, 2.4].map((x) => (
        <Glow key={x} r={0.16} position={[x, 7, -3.5]} color={'#fff6dd'} />
      ))}
    </group>
  );
}
