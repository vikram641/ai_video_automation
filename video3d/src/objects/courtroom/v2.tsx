import React from 'react';
import {Box, Cyl, Floor, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, Plane, Screen, Sphere, Stick, Torus, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'courtroom', kind: 'set', description: 'Modern marble courtroom: white stone bench with glowing seal ring, glass rails, teal jury seats, wall display'};

const MARBLE = '#f1f2f4';
const MARBLE2 = '#dfe3e9';

export default function CourtroomModern({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.teal;
  const pulse = 0.7 + 0.3 * wave(t, 0.4, 1);
  return (
    <group>
      <color attach="background" args={['#dfe6ee']} />
      <Lights mood="studio" t={t} />
      <Floor color={'#e8ebef'} color2={'#c9d0da'} pattern="checker" repeat={14} />
      <Plane size={[30, 14]} position={[0, 6, -6]} color={'#e7eaef'} />
      {/* marble slabs */}
      {[-5.2, -3.9, -2.6, 2.6, 3.9, 5.2].map((x, i) => (
        <Box key={x} size={[1.2, 6.6, 0.1]} position={[x, 3.3, -5.9]} color={i % 2 ? MARBLE : MARBLE2} radius={0.03} />
      ))}
      {/* backlit seal */}
      <group position={[0, 4.6, -5.8]}>
        <Cyl r={1.25} h={0.06} rotation={[Math.PI / 2, 0, 0]} color={a} emissive={a} emissiveIntensity={pulse} />
        <Cyl r={1.1} h={0.12} rotation={[Math.PI / 2, 0, 0]} color={palette.navy} />
        <Torus r={0.95} tube={0.04} position={[0, 0, 0.07]} color={palette.yellow} metal />
        <Label text="COURT" w={1.3} h={0.3} position={[0, 0.2, 0.08]} color={palette.white} />
        <Label text="EST. 1789" w={0.9} h={0.18} position={[0, -0.25, 0.08]} color={palette.yellow} />
      </group>
      {/* wall display */}
      <Screen w={2.0} h={1.1} position={[-3.2, 3.5, -5.6]} rotation={[0, 0.25, 0]} text={text || 'IN SESSION'} sub="CASE 24-117" bg={palette.navy} fg={palette.white} frame={palette.dark} />
      {/* bench */}
      <group position={[0, 0, -4.0]}>
        <Box size={[5, 0.5, 2.2]} position={[0, 0.25, -0.3]} color={MARBLE2} radius={0.05} />
        <Box size={[0.9, 1.7, 0.25]} position={[0, 3.0, -0.95]} color={palette.dark} radius={0.12} />
        <Box size={[4.4, 2.3, 0.9]} position={[0, 1.15, 0.4]} color={MARBLE} radius={0.18} />
        <Box size={[4.42, 0.1, 0.92]} position={[0, 1.8, 0.4]} color={a} emissive={a} emissiveIntensity={0.8} radius={0.03} />
        <Box size={[4.6, 0.1, 1.15]} position={[0, 2.35, 0.35]} color={palette.dark} radius={0.04} />
        {/* glass modesty panel */}
        <Box size={[4.4, 0.45, 0.04]} position={[0, 2.65, 0.85]} color={palette.sky} opacity={0.35} radius={0.02} />
        <Stick from={[0.5, 2.4, 0.5]} to={[0.4, 2.75, 0.3]} r={0.015} color={palette.steel} />
        <Glow r={0.04} position={[0.4, 2.78, 0.3]} color={palette.red} />
        <Box size={[0.7, 0.42, 0.04]} position={[-1.2, 2.62, 0.25]} rotation={[-0.3, 0, 0]} color={palette.ink} radius={0.02} />
        <Plane size={[0.62, 0.34]} position={[-1.2, 2.625, 0.275]} rotation={[-0.3, 0, 0]} color={palette.sky} emissive={palette.sky} emissiveIntensity={0.6} />
      </group>
      {/* flags */}
      {[
        [2.8, [palette.navy, palette.white, palette.red]],
        [-2.0, [palette.blue, palette.white, palette.blue]],
      ].map(([x, cols]) => (
        <group key={x as number} position={[x as number, 0, -5.0]}>
          <Cyl r={0.25} h={0.12} position={[0, 0.06, 0]} color={palette.steel} metal />
          <Cyl r={0.035} h={4.3} position={[0, 2.2, 0]} color={palette.steel} metal />
          <Sphere r={0.09} position={[0, 4.4, 0]} color={palette.steel} metal />
          {(cols as string[]).map((c, i) => (
            <Box key={i} size={[0.1, 0.45, 1.0]} position={[0, 4.05 - i * 0.45, 0.55]} color={c} radius={0.03} />
          ))}
        </group>
      ))}
      {/* witness stand (glass + white) */}
      <group position={[2.5, 0, -2.4]} rotation={[0, -0.4, 0]}>
        <Box size={[1.2, 0.25, 1.1]} position={[0, 0.12, 0]} color={MARBLE2} radius={0.05} />
        <Box size={[1.2, 1.0, 0.06]} position={[0, 0.8, 0.5]} color={palette.sky} opacity={0.4} radius={0.02} />
        <Box size={[1.25, 0.08, 0.2]} position={[0, 1.33, 0.5]} color={palette.steel} metal radius={0.03} />
        <Box size={[0.08, 1.2, 0.08]} position={[-0.6, 0.8, 0.5]} color={palette.steel} metal radius={0.02} />
        <Box size={[0.08, 1.2, 0.08]} position={[0.6, 0.8, 0.5]} color={palette.steel} metal radius={0.02} />
        <Box size={[0.6, 1.0, 0.12]} position={[0, 1.0, -0.4]} color={a} radius={0.1} />
        <Stick from={[0.2, 1.35, 0.5]} to={[0.1, 1.7, 0.3]} r={0.015} color={palette.ink} />
        <Glow r={0.04} position={[0.1, 1.72, 0.3]} color={palette.red} />
      </group>
      {/* jury box */}
      <group position={[-2.9, 0, -2.4]} rotation={[0, 0.5, 0]}>
        <Box size={[1.6, 0.3, 2.6]} position={[0, 0.15, 0]} color={MARBLE2} radius={0.05} />
        {[0, 1].map((row) =>
          [-0.85, 0, 0.85].map((zz) => (
            <group key={`${row}${zz}`} position={[-0.3 - row * 0.6, 0.3 + row * 0.3, zz]}>
              <Box size={[0.5, 0.14, 0.55]} position={[0, 0.5, 0]} color={a} radius={0.06} />
              <Box size={[0.14, 0.75, 0.55]} position={[-0.25, 0.85, 0]} color={a} radius={0.06} />
            </group>
          )),
        )}
        <Box size={[0.1, 1.1, 2.6]} position={[0.75, 0.75, 0]} color={palette.sky} opacity={0.35} radius={0.02} />
        <Box size={[0.2, 0.08, 2.65]} position={[0.75, 1.32, 0]} color={palette.steel} metal radius={0.03} />
      </group>
      {/* light strip ceiling */}
      {[-2, 0, 2].map((x) => (
        <Box key={x} size={[1.6, 0.06, 0.4]} position={[x, 7.3, -3.5]} color={'#ffffff'} emissive={'#ffffff'} emissiveIntensity={1} radius={0.02} />
      ))}
    </group>
  );
}
