import React from 'react';
import {Box, Capsule, Cone, Cyl, Glow, ObjectMeta, ObjectProps, palette, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'airplane', kind: 'hero', description: 'Passenger jet flying across the frame with a blue stripe and windows (travel, airlines, flights)'};

export default function Airplane({t, accent}: ObjectProps) {
  const a = accent ?? palette.blue;
  return (
    <group position={[-2 + ((t * 0.6) % 4), 3 + wave(t, 0.25, 0.15), 0]} rotation={[0.08, -0.5, wave(t, 0.25, 0.05)]}>
      <Capsule r={0.45} h={3.4} rotation={[0, 0, Math.PI / 2]} color={palette.white} />
      <Box size={[3.6, 0.12, 0.92]} position={[0, -0.05, 0]} color={a} radius={0.05} />
      {Array.from({length: 9}).map((_, i) => (
        <Box key={i} size={[0.14, 0.14, 0.92]} position={[-1.4 + i * 0.32, 0.15, 0]} color={palette.ink} radius={0.05} />
      ))}
      <Box size={[1, 0.08, 4.2]} position={[0.1, -0.15, 0]} color={palette.offWhite} radius={0.04} />
      <Box size={[0.7, 1, 0.08]} position={[-1.85, 0.55, 0]} color={a} radius={0.05} />
      <Box size={[0.5, 0.06, 1.5]} position={[-1.85, 0.1, 0]} color={palette.offWhite} radius={0.03} />
      {[-1.2, 1.2].map((z) => (
        <Cyl key={z} r={0.2} h={0.6} rotation={[0, 0, Math.PI / 2]} position={[0.2, -0.38, z]} color={palette.gray} metal />
      ))}
      <Cone r={0.3} h={0.4} position={[2.35, 0, 0]} rotation={[0, 0, -Math.PI / 2]} color={palette.white} />
      <Glow r={0.05} position={[0.1, -0.15, 2.1]} color={palette.green} />
      <Glow r={0.05} position={[0.1, -0.15, -2.1]} color={palette.red} />
    </group>
  );
}
