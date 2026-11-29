import React from 'react';
import {Box, Capsule, Cyl, Glow, Label, ObjectMeta, ObjectProps, palette, Shadow, Sphere, Stick, Torus, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'microphone', kind: 'prop', description: 'Broadcast mic in a shock mount on a floor stand with boom arm, pop filter and glowing red ON AIR light'};

export default function Microphone({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.red;
  const on = 0.75 + 0.25 * wave(t, 0.8, 1);
  const top: [number, number, number] = [0, 1.35, 0];
  const end: [number, number, number] = [0.15, 2.05, 0.55];
  return (
    <group rotation={[0, -0.35, 0]} scale={1.2}>
      <Shadow r={0.7} />
      {/* tripod base */}
      {[0, 1, 2].map((i) => {
        const ang = (i / 3) * Math.PI * 2 + 0.5;
        return <Stick key={i} from={[0, 0.35, 0]} to={[Math.cos(ang) * 0.55, 0.02, Math.sin(ang) * 0.55]} r={0.03} color={palette.ink} />;
      })}
      <Stick from={[0, 0.3, 0]} to={top} r={0.04} color={palette.dark} />
      <Cyl r={0.07} h={0.12} position={top} color={palette.steel} metal />
      {/* boom arm with counterweight */}
      <Stick from={[-0.05, 1.12, -0.35]} to={end} r={0.03} color={palette.dark} />
      <Cyl r={0.09} h={0.18} position={[-0.05, 1.1, -0.36]} rotation={[0.9, 0, 0]} color={palette.gray} metal />
      {/* cable */}
      <Stick from={[0.12, 1.95, 0.48]} to={[0.05, 1.3, 0.1]} r={0.012} color={palette.black} />
      <Stick from={[0.05, 1.3, 0.1]} to={[0.1, 0.02, 0.2]} r={0.012} color={palette.black} />
      {/* shock mount + mic */}
      <group position={end}>
        <Torus r={0.17} tube={0.015} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.06, 0]} color={palette.steel} metal />
        <Torus r={0.17} tube={0.015} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.28, 0]} color={palette.steel} metal />
        <Capsule r={0.11} h={0.32} position={[0, 0.22, 0]} color={palette.dark} metal />
        <Sphere r={0.115} position={[0, 0.38, 0]} scale={[1, 0.9, 1]} color={palette.gray} metal />
        <Torus r={0.115} tube={0.012} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.33, 0]} color={palette.steel} metal />
        <Box size={[0.09, 0.03, 0.02]} position={[0, 0.17, 0.11]} color={a} emissive={a} emissiveIntensity={on} radius={0.01} />
        {/* pop filter */}
        <Stick from={[0, 0.05, 0]} to={[0.0, 0.25, 0.32]} r={0.008} color={palette.steel} />
        <Torus r={0.17} tube={0.015} position={[0, 0.3, 0.32]} color={palette.ink} />
        <mesh position={[0, 0.3, 0.32]}>
          <circleGeometry args={[0.17, 24]} />
          <meshStandardMaterial color={palette.ink} transparent opacity={0.35} side={2} />
        </mesh>
      </group>
      {/* ON AIR light on the stand */}
      <group position={[0, 0.85, 0.08]} rotation={[0, 0.35, 0]} scale={1.3}>
        <Box size={[0.62, 0.26, 0.12]} color={palette.ink} radius={0.05} />
        <Box size={[0.54, 0.19, 0.04]} position={[0, 0, 0.05]} color={a} emissive={a} emissiveIntensity={on * 1.4} radius={0.03} />
        <Label text={text && text.length <= 8 ? text : 'ON AIR'} w={0.5} h={0.16} position={[0, 0, 0.075]} color={palette.white} />
        <Glow r={0.28} position={[0, 0, 0.1]} color={a} intensity={0.35 * on} />
      </group>
    </group>
  );
}
