import React from 'react';
import {Box, Cyl, Glow, Label, ObjectMeta, ObjectProps, palette, Shadow, wave} from '../../kit';

export const meta: ObjectMeta = {
  name: 'semi_truck',
  kind: 'hero',
  description: 'Big red 18-wheeler: chunky cab with chrome stacks pulling a long white trailer with a headline on its side',
};

function Wheel({x, z, spin}: {x: number; z: number; spin: number}) {
  return (
    <group position={[x, 0.32, z]} rotation={[Math.PI / 2, 0, 0]}>
      <Cyl r={0.32} h={0.22} color={palette.ink} rotation={[0, spin, 0]} sides={20} />
      <Cyl r={0.15} h={0.24} color={palette.steel} metal sides={12} />
    </group>
  );
}

export default function SemiTruck({t, text, accent}: ObjectProps) {
  const c = accent ?? palette.red;
  const spin = t * 5;
  const bump = Math.abs(wave(t, 3, 0.012));
  const wheelsX = [2.0, 1.25, 0.82, -1.45, -1.9];
  return (
    <group rotation={[0, -0.38, 0]} scale={0.88} position={[0, 0, 0]}>
      <Shadow r={2.6} position={[0, 0.01, 0]} opacity={0.3} />
      {wheelsX.map((x) => [0.5, -0.5].map((z) => <Wheel key={`${x}${z}`} x={x} z={z} spin={spin} />))}
      {/* chassis */}
      <Box size={[1.9, 0.18, 0.7]} position={[1.4, 0.55, 0]} color={palette.dark} radius={0.04} />
      <group position={[0, bump, 0]}>
        {/* trailer */}
        <Box size={[3.3, 1.5, 1.12]} position={[-0.75, 1.55, 0]} color={palette.white} radius={0.08} />
        <Box size={[3.32, 0.14, 1.14]} position={[-0.75, 0.86, 0]} color={c} radius={0.04} />
        <Box size={[3.32, 0.06, 1.14]} position={[-0.75, 2.26, 0]} color={palette.steel} radius={0.02} />
        <Box size={[3.1, 0.16, 0.2]} position={[-0.75, 0.68, 0]} color={palette.dark} radius={0.03} />
        <Label text={text || 'FRESH GOODS'} w={2.9} h={0.8} position={[-0.75, 1.6, 0.57]} color={palette.navy} glow={false} />
        <Label text={text || 'FRESH GOODS'} w={2.9} h={0.8} position={[-0.75, 1.6, -0.57]} rotation={[0, Math.PI, 0]} color={palette.navy} glow={false} />
        {/* landing gear */}
        {[0.4, -0.4].map((z) => (
          <Box key={z} size={[0.08, 0.5, 0.08]} position={[0.3, 0.38, z]} color={palette.gray} radius={0.02} />
        ))}
        {/* rear doors line + tail lights */}
        <Box size={[0.03, 1.4, 0.03]} position={[-2.41, 1.55, 0]} color={palette.gray} radius={0} />
        <Glow r={0.06} position={[-2.42, 0.95, 0.45]} color={palette.red} />
        <Glow r={0.06} position={[-2.42, 0.95, -0.45]} color={palette.red} />
        {/* cab */}
        <Box size={[0.85, 1.45, 1.1]} position={[1.45, 1.38, 0]} color={c} radius={0.14} />
        <Box size={[0.6, 0.5, 0.98]} position={[1.42, 2.28, 0]} color={c} radius={0.14} />
        <Box size={[0.6, 0.72, 1.06]} position={[2.12, 0.98, 0]} color={c} radius={0.14} />
        {/* windows */}
        <Box size={[0.05, 0.55, 0.92]} position={[1.89, 1.72, 0]} color={palette.sky} emissive={palette.sky} emissiveIntensity={0.2} radius={0.03} />
        <Box size={[0.42, 0.45, 1.12]} position={[1.6, 1.74, 0]} color={palette.sky} emissive={palette.sky} emissiveIntensity={0.2} radius={0.06} />
        {/* door line + handle */}
        <Box size={[0.02, 0.7, 1.12]} position={[1.3, 1.25, 0]} color={palette.ink} radius={0} opacity={0.4} />
        {/* grille + bumper + headlights */}
        <Box size={[0.06, 0.5, 0.7]} position={[2.43, 0.98, 0]} color={palette.steel} metal radius={0.03} />
        {[-0.15, 0, 0.15].map((z) => (
          <Box key={z} size={[0.07, 0.42, 0.03]} position={[2.45, 0.98, z]} color={palette.gray} radius={0} />
        ))}
        <Box size={[0.16, 0.18, 1.14]} position={[2.45, 0.56, 0]} color={palette.steel} metal radius={0.06} />
        <Glow r={0.08} position={[2.46, 1.0, 0.44]} color={'#fff6c8'} />
        <Glow r={0.08} position={[2.46, 1.0, -0.44]} color={'#fff6c8'} />
        {/* exhaust stacks + air horn */}
        {[0.6, -0.6].map((z) => (
          <group key={z}>
            <Cyl r={0.06} h={1.6} position={[1.0, 1.75, z]} color={palette.steel} metal />
            <Cyl r={0.075} h={0.12} position={[1.0, 2.6, z]} color={palette.gray} metal />
          </group>
        ))}
        {/* fuel tank + step */}
        <Cyl r={0.17} h={0.55} rotation={[0, 0, Math.PI / 2]} position={[1.45, 0.48, 0.5]} color={palette.steel} metal />
        {/* side mirror */}
        <Box size={[0.08, 0.3, 0.1]} position={[1.95, 1.65, 0.68]} color={palette.dark} radius={0.03} />
        <Glow r={0.04} position={[1.75, 2.55, 0.35]} color={palette.orange} />
        <Glow r={0.04} position={[1.75, 2.55, -0.35]} color={palette.orange} />
      </group>
    </group>
  );
}
