import React from 'react';
import {Box, Cyl, Glow, Label, ObjectMeta, ObjectProps, palette, Shadow, Sphere, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'medicine', kind: 'prop', description: 'Giant syringe standing tilted next to an orange pill bottle with spilled two-tone capsules'};

const Pill: React.FC<{position: [number, number, number]; rotation: [number, number, number]; a: string; b: string}> = ({position, rotation, a, b}) => (
  <group position={position} rotation={rotation}>
    <Cyl r={0.085} h={0.13} position={[0, 0.065, 0]} color={a} />
    <Sphere r={0.085} position={[0, 0.13, 0]} color={a} />
    <Cyl r={0.085} h={0.13} position={[0, -0.065, 0]} color={b} />
    <Sphere r={0.085} position={[0, -0.13, 0]} color={b} />
  </group>
);

export default function Medicine({t, text, accent}: ObjectProps) {
  const liq = accent ?? palette.teal;
  const push = 0.06 * (0.5 + 0.5 * wave(t, 0.25, 1));
  return (
    <group>
      {/* syringe: needle up, tilted */}
      <group position={[-0.35, 0, 0]} rotation={[0, 0, -0.22]}>
        <group position={[0, 0.15, 0]}>
          {/* plunger at the bottom (thumb rest on ground side) */}
          <Cyl r={0.26} h={0.06} position={[0, 0.03 + push, 0]} color={palette.white} />
          <Box size={[0.08, 0.5, 0.08]} position={[0, 0.3 + push, 0]} color={palette.white} radius={0.02} />
          <Box size={[0.08, 0.5, 0.08]} position={[0, 0.3 + push, 0]} rotation={[0, Math.PI / 2, 0]} color={palette.white} radius={0.02} />
          {/* finger flange */}
          <Box size={[0.75, 0.06, 0.24]} position={[0, 0.6, 0]} color={palette.white} radius={0.03} />
          {/* barrel */}
          <Cyl r={0.2} h={1.25} position={[0, 1.24, 0]} color={'#e6f6ff'} opacity={0.45} />
          <Cyl r={0.17} h={0.85 - push} position={[0, 1.42 + push / 2, 0]} color={liq} emissive={liq} emissiveIntensity={0.35} />
          <Cyl r={0.18} h={0.06} position={[0, 0.98 + push, 0]} color={palette.ink} />
          {[0, 1, 2, 3, 4].map((i) => (
            <Box key={i} size={[0.1, 0.015, 0.01]} position={[0.1, 1.0 + i * 0.2, 0.19]} color={palette.ink} radius={0} />
          ))}
          {/* hub + needle */}
          <Cyl rTop={0.06} rBottom={0.18} h={0.16} position={[0, 1.95, 0]} color={'#e6f6ff'} opacity={0.7} />
          <Cyl r={0.05} h={0.08} position={[0, 2.06, 0]} color={palette.steel} metal />
          <Cyl rTop={0.006} rBottom={0.016} h={0.5} position={[0, 2.35, 0]} color={palette.steel} metal />
          <Glow r={0.05} position={[0, 2.62 + wave(t, 0.5, 0.02), 0]} color={liq} intensity={0.6} />
        </group>
      </group>
      <Shadow r={0.35} position={[-0.35, 0.01, 0]} />

      {/* pill bottle */}
      <group position={[0.42, 0, 0.1]}>
        <Shadow r={0.42} />
        <Cyl r={0.3} h={0.85} position={[0, 0.43, 0]} color={palette.orange} opacity={0.85} />
        <Cyl r={0.31} h={0.42} position={[0, 0.42, 0]} color={palette.white} />
        <Label text={text && text.length <= 8 ? text : 'Rx'} w={0.45} h={0.22} position={[0, 0.46, 0.315]} color={palette.red} glow={false} />
        <Box size={[0.3, 0.03, 0.01]} position={[0, 0.3, 0.315]} color={palette.gray} radius={0} />
        <Cyl r={0.33} h={0.2} position={[0, 0.95, 0]} color={palette.white} />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <Box key={i} size={[0.03, 0.18, 0.02]} position={[Math.sin((i * Math.PI) / 4) * 0.335, 0.95, Math.cos((i * Math.PI) / 4) * 0.335]} rotation={[0, (i * Math.PI) / 4, 0]} color={palette.offWhite} radius={0} />
        ))}
      </group>

      {/* capsules spilled on the ground */}
      <Pill position={[0.25, 0.09, 0.62]} rotation={[0, 0.4, Math.PI / 2]} a={palette.red} b={palette.white} />
      <Pill position={[0.62, 0.09, 0.55]} rotation={[Math.PI / 2, 0, 0.9]} a={palette.blue} b={palette.yellow} />
      <Pill position={[-0.05, 0.09, 0.45]} rotation={[0, -0.6, Math.PI / 2]} a={palette.green} b={palette.white} />
      <Sphere r={0.1} position={[0.85, 0.05, 0.25]} scale={[1, 0.45, 1]} color={palette.white} />
      <Sphere r={0.1} position={[-0.75, 0.05, 0.5]} scale={[1, 0.45, 1]} color={palette.pink} />
    </group>
  );
}
