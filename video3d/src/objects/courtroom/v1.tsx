import React from 'react';
import {Box, Cyl, Floor, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, Plane, Sphere, Stick, Torus, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'courtroom', kind: 'set', description: 'Classic wood-paneled courtroom: high judge bench with gold seal, flags, witness stand and jury box'};

const WOOD = '#9a6338';
const WOOD_DARK = '#6e4223';
const LEATHER = '#7a2430';

function Flag({x, z, colors}: {x: number; z: number; colors: string[]}) {
  return (
    <group position={[x, 0, z]}>
      <Cyl r={0.28} rTop={0.2} h={0.25} position={[0, 0.12, 0]} color={palette.yellow} metal />
      <Cyl r={0.04} h={4.2} position={[0, 2.2, 0]} color={palette.yellow} metal />
      <Sphere r={0.1} position={[0, 4.35, 0]} color={palette.yellow} metal />
      {colors.map((c, i) => (
        <Box key={i} size={[0.12, 0.5, 1.1]} position={[0.02, 3.95 - i * 0.5, 0.6]} rotation={[0, 0, 0.04 * Math.sin(i)]} color={c} radius={0.04} />
      ))}
    </group>
  );
}

export default function Courtroom({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.yellow;
  return (
    <group>
      <color attach="background" args={['#4a2e1c']} />
      <Lights mood="studio" t={t} />
      <Floor color={'#a87148'} color2={'#93603b'} pattern="tiles" repeat={16} />
      {/* back wall: cream plaster over wood wainscot */}
      <Plane size={[30, 14]} position={[0, 6, -6]} color={'#efe1c4'} />
      <Box size={[30, 3, 0.15]} position={[0, 1.5, -5.92]} color={WOOD} radius={0.02} />
      {[-5, -3.6, -2.2, 2.2, 3.6, 5].map((x) => (
        <Box key={x} size={[1.1, 2.2, 0.06]} position={[x, 1.5, -5.82]} color={WOOD_DARK} radius={0.03} />
      ))}
      {[-3.4, 3.4].map((x) => (
        <Box key={x} size={[0.5, 7, 0.4]} position={[x, 3.5, -5.8]} color={WOOD} radius={0.05} />
      ))}
      <Box size={[30, 0.3, 0.3]} position={[0, 6.4, -5.85]} color={WOOD} radius={0.03} />
      {/* seal */}
      <group position={[0, 4.75, -5.8]}>
        <Cyl r={1.05} h={0.08} rotation={[Math.PI / 2, 0, 0]} color={palette.navy} />
        <Torus r={1.0} tube={0.07} color={a} metal />
        <Torus r={0.78} tube={0.03} color={a} metal />
        <Label text="JUSTICE" w={1.0} h={0.22} position={[0, -0.38, 0.06]} color={a} />
        {/* scales of justice */}
        <Stick from={[0, -0.2, 0.06]} to={[0, 0.5, 0.06]} r={0.03} color={a} />
        <Stick from={[-0.4, 0.38, 0.06]} to={[0.4, 0.38, 0.06]} r={0.025} color={a} />
        {[-0.4, 0.4].map((x) => (
          <Cyl key={x} r={0.16} rBottom={0.08} h={0.08} position={[x, 0.12 + wave(t, 0.3, 0.02, x), 0.08]} color={a} metal />
        ))}
      </group>
      {/* judge bench (raised, at the back) */}
      <group position={[0, 0, -4.1]}>
        <Box size={[4.8, 0.4, 2.2]} position={[0, 0.2, -0.2]} color={WOOD_DARK} radius={0.04} />
        <Box size={[1.1, 1.9, 0.3]} position={[0, 3.0, -0.75]} color={LEATHER} radius={0.14} />
        <Box size={[4.2, 2.5, 1.0]} position={[0, 1.25, 0.4]} color={WOOD} radius={0.06} />
        <Box size={[4.4, 0.12, 1.2]} position={[0, 2.55, 0.4]} color={WOOD_DARK} radius={0.03} />
        {[-1.4, 0, 1.4].map((x) => (
          <Box key={x} size={[1.15, 1.6, 0.06]} position={[x, 1.1, 0.92]} color={'#b07444'} radius={0.05} />
        ))}
        <Box size={[1.2, 0.3, 0.05]} position={[0, 2.15, 0.94]} color={a} metal radius={0.03} />
        <Label text="JUDGE" w={1.0} h={0.22} position={[0, 2.15, 0.975]} color={palette.ink} glow={false} />
        {/* gavel */}
        <group position={[0.9, 2.68, 0.5]} rotation={[0, 0.5, 0]}>
          <Cyl r={0.09} h={0.36} rotation={[0, 0, Math.PI / 2]} position={[0, 0.06, 0]} color={WOOD_DARK} />
          <Stick from={[0, 0.06, 0]} to={[0, 0.06, 0.45]} r={0.025} color={WOOD_DARK} />
        </group>
        <Cyl r={0.2} h={0.05} position={[0.9, 2.63, 0.5]} color={WOOD_DARK} />
        {/* green banker lamp */}
        <group position={[-1.3, 2.61, 0.3]}>
          <Cyl r={0.12} h={0.05} color={a} metal />
          <Stick from={[0, 0, 0]} to={[0, 0.35, 0]} r={0.02} color={a} />
          <Cyl r={0.08} h={0.5} rotation={[0, 0, Math.PI / 2]} position={[0, 0.4, 0.05]} color={palette.green} />
          <Glow r={0.2} position={[0, 0.32, 0.08]} color={'#fff1b8'} intensity={0.7} />
        </group>
      </group>
      <Flag x={-2.7} z={-4.6} colors={[palette.blue, palette.white, palette.red]} />
      <Flag x={2.7} z={-4.6} colors={[palette.navy, palette.yellow, palette.navy]} />
      {/* witness stand */}
      <group position={[2.55, 0, -2.4]} rotation={[0, -0.35, 0]}>
        <Box size={[1.2, 0.3, 1.2]} position={[0, 0.15, 0]} color={WOOD_DARK} radius={0.04} />
        <Box size={[1.2, 1.05, 0.12]} position={[0, 0.82, 0.55]} color={WOOD} radius={0.04} />
        <Box size={[0.12, 1.05, 1.1]} position={[-0.55, 0.82, 0]} color={WOOD} radius={0.04} />
        <Box size={[1.3, 0.08, 0.24]} position={[0, 1.38, 0.55]} color={WOOD_DARK} radius={0.03} />
        <Box size={[0.6, 1.1, 0.12]} position={[0.1, 1.05, -0.45]} color={LEATHER} radius={0.08} />
        <Stick from={[0.2, 1.4, 0.55]} to={[0.1, 1.75, 0.3]} r={0.015} color={palette.ink} />
        <Sphere r={0.05} position={[0.1, 1.78, 0.28]} color={palette.ink} />
      </group>
      {/* jury box */}
      <group position={[-2.9, 0, -2.2]} rotation={[0, 0.5, 0]}>
        <Box size={[1.6, 0.25, 2.6]} position={[0, 0.12, 0]} color={WOOD_DARK} radius={0.04} />
        {[0, 1].map((row) =>
          [-0.85, 0, 0.85].map((zz) => (
            <group key={`${row}${zz}`} position={[-0.3 - row * 0.6, 0.25 + row * 0.3, zz]}>
              <Box size={[0.5, 0.12, 0.6]} position={[0, 0.5 + row * 0.0, 0]} color={LEATHER} radius={0.05} />
              <Box size={[0.12, 0.8, 0.6]} position={[-0.25, 0.9, 0]} color={LEATHER} radius={0.05} />
            </group>
          )),
        )}
        <Box size={[0.12, 1.15, 2.6]} position={[0.75, 0.6, 0]} color={WOOD} radius={0.04} />
        <Box size={[0.25, 0.08, 2.7]} position={[0.75, 1.2, 0]} color={WOOD_DARK} radius={0.03} />
      </group>
      {/* ceiling lamps */}
      {[-2.4, 0, 2.4].map((x) => (
        <group key={x} position={[x, 7.4, -3.4]}>
          <Stick from={[0, 1, 0]} to={[0, 0.2, 0]} r={0.02} color={palette.ink} />
          <Glow r={0.22} color={'#ffe9b0'} intensity={0.9} />
        </group>
      ))}
      {text ? <Label text={text} w={3.2} h={0.4} position={[0, 6.4, -5.65]} color={palette.white} /> : null}
    </group>
  );
}
