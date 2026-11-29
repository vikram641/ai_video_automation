import React from 'react';
import {Box, Cyl, Floor, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, Sky, Sphere, Stick, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'school', kind: 'set', description: 'Red-brick school exterior with bell tower, sign and flag, yellow school bus parked in front, sunny lawn'};

const BRICK = '#c0573f';
const BRICK2 = '#a94a35';
const TRIM = '#f6efe2';
const BUS = '#ffc21a';

function Wheel({position}: {position: [number, number, number]}) {
  return (
    <group position={position}>
      <Cyl r={0.36} h={0.3} rotation={[Math.PI / 2, 0, 0]} color={palette.ink} />
      <Cyl r={0.16} h={0.32} rotation={[Math.PI / 2, 0, 0]} color={palette.steel} metal />
    </group>
  );
}

export default function SchoolExterior({t, text, accent}: ObjectProps) {
  const blink = wave(t, 1, 1) > 0;
  return (
    <group>
      <color attach="background" args={['#a6dbff']} />
      <Sky top={'#4aa3f5'} bottom={'#dff3ff'} />
      <Lights mood="day" t={t} />
      <Floor color={'#6cc04a'} color2={'#62b343'} pattern="checker" repeat={20} />
      {/* path + road */}
      <Box size={[30, 0.04, 2.0]} position={[0, 0.02, -2.6]} color={'#6b7280'} radius={0} />
      {[-4, -2, 0, 2, 4].map((x) => (
        <Box key={x} size={[0.9, 0.05, 0.1]} position={[x, 0.03, -2.6]} color={palette.white} radius={0} />
      ))}
      <Box size={[30, 0.08, 1.4]} position={[0, 0.04, -4.3]} color={'#d9d4c7'} radius={0} />
      <Box size={[1.6, 0.06, 8]} position={[0, 0.03, 1.5]} color={'#d9d4c7'} radius={0} />
      {/* building */}
      <group position={[0, 0, -7.4]} scale={0.85}>
        <Box size={[11, 3.8, 2.4]} position={[0, 1.9, 0]} color={BRICK} radius={0.04} />
        <Box size={[11.2, 0.25, 2.6]} position={[0, 3.9, 0]} color={TRIM} radius={0.03} />
        {/* centre block */}
        <Box size={[3.4, 4.8, 2.6]} position={[0, 2.4, 0.3]} color={BRICK2} radius={0.04} />
        <Box size={[3.6, 0.25, 2.8]} position={[0, 4.9, 0.3]} color={TRIM} radius={0.03} />
        {/* tower */}
        <Box size={[1.4, 1.4, 1.4]} position={[0, 5.7, 0.3]} color={TRIM} radius={0.05} />
        <Box size={[0.8, 0.9, 0.05]} position={[0, 5.7, 1.0]} color={palette.dark} radius={0.04} />
        <Sphere r={0.22} position={[0, 5.6 + wave(t, 0.5, 0.03), 1.0]} scale={[1, 1.1, 0.6]} color={palette.yellow} metal />
        <Cyl r={1.1} rTop={0} h={1.2} sides={4} rotation={[0, Math.PI / 4, 0]} position={[0, 7.0, 0.3]} color={'#2f4f86'} />
        {/* sign */}
        <Box size={[2.8, 0.6, 0.08]} position={[0, 3.95, 1.65]} color={palette.white} radius={0.05} />
        <Label text={text || 'SCHOOL'} w={2.5} h={0.48} position={[0, 3.95, 1.7]} color={palette.navy} glow={false} />
        {/* door */}
        <Box size={[1.5, 2.0, 0.1]} position={[0, 1.0, 1.6]} color={TRIM} radius={0.05} />
        <Box size={[0.65, 1.8, 0.05]} position={[-0.35, 0.95, 1.66]} color={'#3b6db3'} radius={0.03} />
        <Box size={[0.65, 1.8, 0.05]} position={[0.35, 0.95, 1.66]} color={'#3b6db3'} radius={0.03} />
        <Box size={[2.0, 0.2, 0.8]} position={[0, 0.1, 1.9]} color={TRIM} radius={0.03} />
        {/* windows */}
        {[-1, 1].map((s) =>
          [0, 1, 2].map((i) =>
            [1.2, 2.8].map((y) => (
              <group key={`${s}${i}${y}`} position={[s * (2.4 + i * 1.15), y, 1.22]}>
                <Box size={[0.85, 1.0, 0.06]} color={TRIM} radius={0.03} />
                <Box size={[0.7, 0.85, 0.05]} position={[0, 0, 0.02]} color={'#8fd0ff'} emissive={'#bfe8ff'} emissiveIntensity={0.25} radius={0.02} />
                <Box size={[0.04, 0.85, 0.04]} position={[0, 0, 0.05]} color={TRIM} radius={0} />
              </group>
            )),
          ),
        )}
      </group>
      {/* flag pole */}
      <group position={[3.6, 0, -5]}>
        <Cyl r={0.04} h={5.2} position={[0, 2.6, 0]} color={palette.steel} metal />
        <Sphere r={0.09} position={[0, 5.25, 0]} color={palette.yellow} metal />
        <group position={[0, 4.6, 0]} rotation={[0, wave(t, 0.5, 0.15), 0]}>
          {[palette.red, palette.white, palette.red, palette.white].map((c, i) => (
            <Box key={i} size={[1.1, 0.16, 0.03]} position={[0.58, 0.24 - i * 0.16, 0]} color={c} radius={0} />
          ))}
          <Box size={[0.45, 0.32, 0.04]} position={[0.27, 0.16, 0.005]} color={palette.navy} radius={0} />
        </group>
      </group>
      {/* yellow school bus */}
      <group position={[-1.0, 0, -2.8]}>
        <Box size={[4.4, 1.5, 1.5]} position={[0, 1.1, 0]} color={BUS} radius={0.2} />
        <Box size={[0.9, 0.9, 1.4]} position={[2.5, 0.75, 0]} color={BUS} radius={0.15} />
        <Box size={[4.42, 0.08, 1.52]} position={[0, 0.85, 0]} color={palette.ink} radius={0} />
        <Box size={[4.42, 0.06, 1.52]} position={[0, 1.15, 0]} color={palette.ink} radius={0} />
        {[0, 1, 2, 3, 4].map((i) => (
          <Box key={i} size={[0.62, 0.45, 0.04]} position={[-1.7 + i * 0.75, 1.5, 0.76]} color={'#9fd8ff'} emissive={'#cfeeff'} emissiveIntensity={0.2} radius={0.05} />
        ))}
        <Box size={[0.5, 0.9, 0.04]} position={[1.85, 1.15, 0.76]} color={'#6b4f2a'} radius={0.04} />
        <Box size={[0.04, 0.55, 1.2]} position={[2.22, 1.5, 0]} color={'#9fd8ff'} radius={0.03} />
        <Box size={[2.2, 0.26, 0.03]} position={[-0.5, 0.98, 0.765]} color={BUS} radius={0} />
        <Label text="SCHOOL BUS" w={2.2} h={0.24} position={[-0.5, 0.99, 0.79]} color={palette.ink} glow={false} />
        <Box size={[0.3, 0.3, 0.04]} position={[1.4, 1.0, 0.78]} color={palette.red} radius={0.04} />
        <Box size={[0.2, 0.05, 1.5]} position={[2.95, 0.4, 0]} color={palette.ink} radius={0.02} />
        <Wheel position={[-1.3, 0.36, 0.7]} />
        <Wheel position={[1.9, 0.36, 0.7]} />
        <Glow r={0.08} position={[2.96, 0.95, 0.5]} color={palette.white} />
        <Glow r={0.08} position={[-2.2, 1.85, 0.6]} color={blink ? palette.red : palette.orange} intensity={blink ? 1 : 0.4} />
        <Glow r={0.08} position={[-2.2, 1.85, -0.6]} color={blink ? palette.red : palette.orange} intensity={blink ? 1 : 0.4} />
      </group>
      {/* trees + bushes */}
      {[
        [-5.2, -5.2],
        [5.4, -4.8],
        [-4.0, -0.6],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <Cyl r={0.14} h={1.3} position={[0, 0.65, 0]} color={palette.brown} />
          <Sphere r={0.9} position={[0, 1.9, 0]} color={i % 2 ? '#3aa64a' : palette.green} />
          <Sphere r={0.6} position={[0.4, 2.5, 0.2]} color={'#55cc63'} />
        </group>
      ))}
      {[-3.2, -2.2, 2.2, 3.0].map((x) => (
        <Sphere key={x} r={0.4} position={[x, 0.3, -5.6]} scale={[1.2, 0.8, 1]} color={'#3aa64a'} />
      ))}
      {/* clouds */}
      {[
        [-3.5, 9, -14],
        [4, 10, -16],
      ].map(([x, y, z], i) => (
        <group key={i} position={[x + wave(t, 0.03, 0.3, i), y, z]}>
          <Sphere r={0.9} color={'#ffffff'} />
          <Sphere r={0.7} position={[1.0, -0.2, 0]} color={'#ffffff'} />
          <Sphere r={0.6} position={[-0.9, -0.2, 0]} color={'#ffffff'} />
        </group>
      ))}
      {/* tiny stick for the bus stop sign */}
      <Stick from={[2.8, 0, -1.6]} to={[2.8, 2.0, -1.6]} r={0.03} color={palette.steel} />
      <Box size={[0.5, 0.5, 0.04]} position={[2.8, 2.1, -1.6]} color={palette.yellow} radius={0.04} />
    </group>
  );
}
