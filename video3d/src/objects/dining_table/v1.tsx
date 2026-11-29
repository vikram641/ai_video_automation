import React from 'react';
import {Box, Capsule, Cone, Cyl, Glow, ObjectMeta, ObjectProps, palette, Shadow, Sphere, Stick, wave} from '../../kit';

export const meta: ObjectMeta = {
  name: 'dining_table',
  kind: 'prop',
  description: 'Family holiday dinner table: red tablecloth, roast turkey on a platter, plates, glasses, candles and four wooden chairs',
};

function Chair({position, rotation}: {position: [number, number, number]; rotation: number}) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <Box size={[0.42, 0.06, 0.42]} position={[0, 0.48, 0]} color={palette.wood} radius={0.03} />
      {[[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]].map(([x, z], i) => (
        <Box key={i} size={[0.05, 0.48, 0.05]} position={[x, 0.24, z]} color={palette.brown} radius={0.015} />
      ))}
      <Box size={[0.42, 0.5, 0.05]} position={[0, 0.78, -0.19]} color={palette.wood} radius={0.03} />
      <Box size={[0.3, 0.06, 0.06]} position={[0, 0.92, -0.17]} color={palette.brown} radius={0.02} />
    </group>
  );
}

export default function DiningTable({t, accent}: ObjectProps) {
  const cloth = accent ?? palette.red;
  const steam = (k: number) => ((t * 0.5 + k * 0.33) % 1);
  return (
    <group rotation={[0, -0.25, 0]}>
      <Shadow r={1.2} />
      {/* chairs */}
      <Chair position={[-0.4, 0, -0.62]} rotation={0} />
      <Chair position={[0.4, 0, -0.62]} rotation={0} />
      <Chair position={[-0.95, 0, 0]} rotation={Math.PI / 2} />
      <Chair position={[0.95, 0, 0]} rotation={-Math.PI / 2} />
      {/* table */}
      {[[-0.6, -0.32], [0.6, -0.32], [-0.6, 0.32], [0.6, 0.32]].map(([x, z], i) => (
        <Box key={i} size={[0.07, 0.72, 0.07]} position={[x, 0.36, z]} color={palette.brown} radius={0.02} />
      ))}
      <Box size={[1.45, 0.06, 0.85]} position={[0, 0.74, 0]} color={palette.wood} radius={0.03} />
      <Box size={[1.5, 0.2, 0.9]} position={[0, 0.69, 0]} color={cloth} radius={0.04} />
      <Box size={[1.2, 0.012, 0.25]} position={[0, 0.795, 0]} color={palette.offWhite} radius={0} />
      {/* platter + turkey */}
      <Cyl r={0.26} h={0.03} position={[0, 0.81, 0]} scale={[1.3, 1, 1]} color={palette.white} />
      <group position={[0, 0.9, 0]}>
        <Sphere r={0.2} scale={[1.25, 0.85, 1]} color={'#c47a35'} />
        <Sphere r={0.12} position={[0.1, 0.07, 0]} scale={[1, 0.8, 1]} color={'#d18a45'} />
        {[-1, 1].map((s) => (
          <group key={s} position={[-0.16, 0.0, s * 0.13]} rotation={[0, 0, 0.7]}>
            <Capsule r={0.065} h={0.1} color={'#b86b2c'} />
            <Sphere r={0.035} position={[0, 0.14, 0]} color={palette.white} />
            <Sphere r={0.035} position={[0.03, 0.15, 0]} color={palette.white} />
          </group>
        ))}
        {[-0.25, 0.25].map((x, i) => (
          <Sphere key={i} r={0.04} position={[x * 1.1, -0.06, 0.15]} color={palette.green} />
        ))}
      </group>
      {/* steam */}
      {[0, 1, 2].map((k) => (
        <Sphere key={k} r={0.04 + steam(k) * 0.03} position={[0.02 + Math.sin(t * 2 + k) * 0.04, 1.1 + steam(k) * 0.35, 0]} color={palette.white} opacity={0.6 * (1 - steam(k))} />
      ))}
      {/* plates */}
      {[[-0.42, -0.25], [0.42, -0.25], [-0.42, 0.25], [0.42, 0.25]].map(([x, z], i) => (
        <group key={i} position={[x, 0.8, z]}>
          <Cyl r={0.13} h={0.02} color={palette.white} />
          <Sphere r={0.05} position={[0.02, 0.025, 0]} scale={[1, 0.5, 1]} color={i % 2 ? palette.orange : palette.green} />
          <Box size={[0.02, 0.01, 0.16]} position={[0.17, 0.0, 0]} color={palette.steel} radius={0} />
          <Cyl rTop={0.04} rBottom={0.03} h={0.12} position={[-0.16, 0.06, -0.08]} color={palette.sky} opacity={0.6} />
        </group>
      ))}
      {/* candles */}
      {[-0.55, 0.55].map((x) => (
        <group key={x} position={[x, 0.8, 0]}>
          <Cyl r={0.04} h={0.03} position={[0, 0.01, 0]} color={palette.yellow} metal />
          <Cyl r={0.022} h={0.22} position={[0, 0.13, 0]} color={palette.offWhite} />
          <Cone r={0.022} h={0.06} position={[0, 0.28 + wave(t, 3, 0.005), 0]} color={palette.yellow} flat />
          <Glow r={0.05} position={[0, 0.28, 0]} color={palette.orange} intensity={0.8 + wave(t, 4, 0.2)} />
        </group>
      ))}
      {/* wine bottle */}
      <Cyl r={0.05} h={0.22} position={[0.18, 0.92, 0.22]} color={'#4a1630'} />
      <Stick from={[0.18, 1.03, 0.22]} to={[0.18, 1.12, 0.22]} r={0.017} color={'#4a1630'} />
    </group>
  );
}
