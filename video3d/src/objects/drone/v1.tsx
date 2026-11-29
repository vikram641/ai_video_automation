import React from 'react';
import {Box, Cyl, Glow, ObjectMeta, ObjectProps, palette, Shadow, Sphere, Stick, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'drone', kind: 'prop', description: 'White quadcopter hovering and gently tilting, spinning propellers, red/green LEDs, camera gimbal'};

export default function Drone({t, accent}: ObjectProps) {
  const a = accent ?? palette.orange;
  const y = 1.85 + wave(t, 0.35, 0.1);
  const arms: [number, number][] = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
  const R = 0.62;
  return (
    <group>
      <Shadow r={0.75 - (y - 1.85) * 0.4} opacity={0.2} />
      <group position={[0, y, 0]} rotation={[0.38 + wave(t, 0.25, 0.05), -0.6 + wave(t, 0.1, 0.12), wave(t, 0.3, 0.05, 1)]} scale={1.25}>
        {/* body */}
        <Box size={[0.6, 0.22, 0.75]} color={palette.white} radius={0.1} />
        <Box size={[0.42, 0.08, 0.5]} position={[0, 0.14, 0]} color={palette.offWhite} radius={0.04} />
        <Box size={[0.62, 0.05, 0.12]} position={[0, 0, 0.32]} color={a} radius={0.02} />
        <Box size={[0.3, 0.06, 0.02]} position={[0, 0.05, 0.38]} color={palette.ink} radius={0.01} />
        {/* arms + motors + props */}
        {arms.map(([sx, sz], i) => {
          const px = sx * R;
          const pz = sz * R;
          const front = sz > 0;
          return (
            <group key={i}>
              <Stick from={[sx * 0.2, 0, sz * 0.25]} to={[px, 0.02, pz]} r={0.045} color={palette.dark} />
              <Cyl r={0.08} h={0.16} position={[px, 0.08, pz]} color={palette.dark} />
              <Cyl r={0.03} h={0.06} position={[px, 0.19, pz]} color={palette.steel} metal />
              {/* blur disc + two-blade propeller */}
              <Cyl r={0.36} h={0.005} position={[px, 0.2, pz]} color={palette.sky} opacity={0.3} />
              <group position={[px, 0.21, pz]} rotation={[0, t * 9 * (i % 3 === 0 ? 1 : -1) + i, 0]}>
                <Box size={[0.7, 0.015, 0.07]} color={palette.ink} radius={0.007} />
              </group>
              {/* leg */}
              <Stick from={[px * 0.6, -0.05, pz * 0.6]} to={[px * 0.6, -0.3, pz * 0.6]} r={0.02} color={palette.gray} />
              {/* LED under motor */}
              <Glow r={0.07} position={[px, -0.02, pz]} color={front ? palette.green : palette.red} intensity={0.6 + 0.4 * wave(t, 1.5, 1, i)} />
            </group>
          );
        })}
        <Stick from={[-0.25, -0.3, 0.37]} to={[-0.25, -0.3, -0.37]} r={0.02} color={palette.gray} />
        <Stick from={[0.25, -0.3, 0.37]} to={[0.25, -0.3, -0.37]} r={0.02} color={palette.gray} />
        {/* camera gimbal */}
        <Cyl r={0.04} h={0.1} position={[0, -0.15, 0.2]} color={palette.dark} />
        <Sphere r={0.12} position={[0, -0.25, 0.2]} color={palette.ink} />
        <Cyl r={0.06} h={0.05} position={[0, -0.25, 0.32]} rotation={[Math.PI / 2, 0, 0]} color={palette.dark} />
        <Glow r={0.04} position={[0, -0.25, 0.35]} color={palette.glow} intensity={0.8} />
        {/* status light on top */}
        <Glow r={0.04} position={[0, 0.2, -0.2]} color={a} intensity={0.5 + 0.5 * wave(t, 1, 1)} />
      </group>
    </group>
  );
}
