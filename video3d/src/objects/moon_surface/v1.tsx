import React from 'react';
import {Box, Cone, Cyl, Floor, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, rand, Sphere, Stars, Stick, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'moon_surface', kind: 'set', description: 'Grey cratered moon surface under a black starry sky with Earth hanging overhead, a gold lunar lander and a planted flag'};

const Crater = ({p, r}: {p: [number, number, number]; r: number}) => (
  <group position={p}>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
      <circleGeometry args={[r, 24]} />
      <meshStandardMaterial color={'#7e7f86'} roughness={0.9} />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} scale={[1, 1, 1]}>
      <torusGeometry args={[r, r * 0.12, 6, 28]} />
      <meshStandardMaterial color={'#b4b5bb'} roughness={0.9} />
    </mesh>
  </group>
);

export default function MoonSurface({t, text, accent}: ObjectProps) {
  const flag = accent ?? palette.red;
  return (
    <group>
      <color attach="background" args={['#02030a']} />
      <Stars t={t} count={1200} />
      <Lights mood="space" t={t} />
      <Floor color={'#a3a4aa'} />
      {/* craters scattered outside the character zone */}
      <Crater p={[-3.2, 0, -2.4]} r={0.9} />
      <Crater p={[2.9, 0, -4.4]} r={1.3} />
      <Crater p={[-0.8, 0, -6.5]} r={1.6} />
      <Crater p={[3.4, 0, -0.6]} r={0.5} />
      <Crater p={[-4.4, 0, -6]} r={0.8} />
      <Crater p={[1.4, 0, -9]} r={1.2} />
      {/* rocks */}
      {Array.from({length: 9}).map((_, i) => {
        const x = (rand(i + 20) - 0.5) * 11;
        const z = -2.6 - rand(i + 40) * 7;
        const s = 0.12 + rand(i + 60) * 0.25;
        return <Sphere key={i} r={s} position={[x, s * 0.4, z]} scale={[1.3, 0.7, 1]} rotation={[0, i, 0]} color={i % 2 ? '#8c8d93' : '#6f7076'} />;
      })}
      {/* distant ridges */}
      <Sphere r={8} position={[-9, -6, -24]} scale={[1.5, 1, 1]} color={'#8a8b92'} />
      <Sphere r={9} position={[10, -7.2, -26]} scale={[1.5, 1, 1]} color={'#7d7e85'} />
      {/* Earth in the sky */}
      <group position={[-1.6, 5.6, -12]} rotation={[0.3, t * 0.05, 0.2]}>
        <Sphere r={1.6} color={'#2a6fd6'} />
        {[0, 1, 2, 3].map((i) => (
          <Sphere key={i} r={0.55 + (i % 2) * 0.2} position={[Math.cos(i * 1.6) * 1.25, Math.sin(i * 2.1) * 0.8, Math.sin(i * 1.6) * 1.25]} scale={[1, 0.6, 0.5]} color={palette.green} />
        ))}
        <Sphere r={1.66} color={'#ffffff'} opacity={0.18} />
      </group>
      <Glow r={2.0} position={[-1.6, 5.6, -12.5]} color={'#5fa8ff'} intensity={0.18} />
      {/* lunar lander */}
      <group position={[-2.9, 0, -4.2]} rotation={[0, 0.5, 0]}>
        <Box size={[1.2, 0.7, 1.2]} position={[0, 1.15, 0]} color={'#e0b23a'} metal radius={0.05} />
        <Box size={[0.9, 0.6, 0.9]} position={[0, 1.8, 0]} color={palette.steel} metal radius={0.08} />
        <Box size={[0.3, 0.25, 0.05]} position={[0, 1.85, 0.46]} color={palette.screen} radius={0.03} />
        <Cone r={0.3} h={0.35} position={[0, 0.7, 0]} rotation={[Math.PI, 0, 0]} color={palette.gray} metal />
        <Cyl r={0.02} h={0.6} position={[0.25, 2.4, 0]} color={palette.steel} />
        <Glow r={0.06} position={[0.25, 2.72, 0]} color={palette.red} intensity={0.5 + 0.5 * wave(t, 1, 1)} />
        {[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz], i) => (
          <group key={i}>
            <Stick from={[sx * 0.5, 1.0, sz * 0.5]} to={[sx * 0.95, 0.06, sz * 0.95]} r={0.04} color={palette.steel} />
            <Cyl r={0.15} h={0.05} position={[sx * 0.95, 0.03, sz * 0.95]} color={palette.steel} />
          </group>
        ))}
      </group>
      {/* flag */}
      <group position={[2.5, 0, -2.8]}>
        <Cyl r={0.03} h={2.2} position={[0, 1.1, 0]} color={palette.white} />
        <Cyl r={0.02} h={1.0} position={[0.5, 2.15, 0]} rotation={[0, 0, Math.PI / 2]} color={palette.white} />
        <Box size={[1.0, 0.62, 0.02]} position={[0.5, 1.82, 0]} rotation={[0, wave(t, 0.15, 0.05), 0]} color={flag} radius={0.01} />
        {text && text.length <= 6 ? (
          <Label text={text} w={0.8} h={0.3} position={[0.5, 1.82, 0.02]} color={palette.white} glow={false} />
        ) : (
          <Box size={[0.36, 0.28, 0.03]} position={[0.3, 1.97, 0.005]} color={palette.navy} radius={0.01} />
        )}
      </group>
      {/* footprints */}
      {Array.from({length: 6}).map((_, i) => (
        <Box key={i} size={[0.14, 0.01, 0.26]} position={[1.2 + i * 0.25 + (i % 2) * 0.1, 0.01, -1.4 - i * 0.25]} rotation={[0, -0.7, 0]} color={'#7f8086'} radius={0} />
      ))}
    </group>
  );
}
