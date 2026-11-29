import React from 'react';
import {Box, Cyl, Glow, ObjectMeta, ObjectProps, palette, Shadow, Sphere, wave} from '../../kit';

export const meta: ObjectMeta = {
  name: 'security_camera',
  kind: 'prop',
  description: 'CCTV camera on a grey pole: white boxy camera with sun hood and dark lens, slowly panning left-right, blinking red record light',
};

export default function SecurityCamera({t, accent}: ObjectProps) {
  const led = accent ?? palette.red;
  const pan = wave(t, 0.12, 0.7);
  const blink = Math.floor(t * 1.5) % 2 === 0 ? 1 : 0.2;
  return (
    <group>
      <Shadow r={0.5} />
      {/* base + pole */}
      <Cyl rTop={0.18} rBottom={0.24} h={0.12} position={[0, 0.06, 0]} color={palette.dark} />
      <Cyl r={0.06} h={1.9} position={[0, 1.05, 0]} color={palette.gray} metal />
      <Box size={[0.24, 0.16, 0.24]} position={[0, 0.5, 0]} color={palette.yellow} radius={0.03} />
      {/* yoke */}
      <Cyl r={0.1} h={0.1} position={[0, 2.03, 0]} color={palette.dark} />
      <group position={[0, 2.1, 0]} rotation={[0, pan, 0]}>
        <Box size={[0.08, 0.14, 0.08]} position={[0, 0.06, 0]} color={palette.dark} radius={0.02} />
        <group position={[0, 0.2, 0.15]} rotation={[0.3, 0, 0]}>
          {/* body */}
          <Box size={[0.32, 0.28, 0.75]} color={palette.white} radius={0.07} />
          {/* sun hood */}
          <Box size={[0.4, 0.05, 0.86]} position={[0, 0.17, 0.05]} color={palette.offWhite} radius={0.02} />
          <Box size={[0.04, 0.12, 0.3]} position={[0.18, 0.1, 0.32]} color={palette.offWhite} radius={0.01} />
          <Box size={[0.04, 0.12, 0.3]} position={[-0.18, 0.1, 0.32]} color={palette.offWhite} radius={0.01} />
          {/* lens */}
          <Cyl r={0.12} h={0.06} position={[0, 0, 0.38]} rotation={[Math.PI / 2, 0, 0]} color={palette.dark} />
          <Cyl r={0.085} h={0.04} position={[0, 0, 0.41]} rotation={[Math.PI / 2, 0, 0]} color={palette.black} />
          <Sphere r={0.05} position={[0, 0, 0.41]} scale={[1, 1, 0.4]} color={'#2a3d7a'} metal />
          <Sphere r={0.015} position={[0.025, 0.025, 0.43]} color={palette.white} />
          {/* stripe + led */}
          <Box size={[0.33, 0.04, 0.4]} position={[0, -0.08, -0.05]} color={palette.blue} radius={0.01} />
          <Sphere r={0.025} position={[0.11, 0.07, 0.38]} color={led} emissive={led} emissiveIntensity={blink * 2} />
          <Glow r={0.06} position={[0.11, 0.07, 0.4]} color={led} intensity={blink} />
          {/* cable */}
          <Cyl r={0.02} h={0.2} position={[0, -0.1, -0.42]} rotation={[0.6, 0, 0]} color={palette.ink} />
        </group>
      </group>
    </group>
  );
}
