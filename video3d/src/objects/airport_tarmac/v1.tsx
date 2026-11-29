import React from 'react';
import {Box, Capsule, Cone, Cyl, Floor, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, Sky} from '../../kit';

export const meta: ObjectMeta = {
  name: 'airport_tarmac',
  kind: 'set',
  description: 'Sunny airport apron: runway with stripes and edge lights, glass terminal with control tower behind, a parked jet at the side',
};

function ParkedJet({accent}: {accent: string}) {
  return (
    <group>
      <Capsule r={0.42} h={3.0} rotation={[0, 0, Math.PI / 2]} position={[0, 0.85, 0]} color={palette.white} />
      <Box size={[3.2, 0.1, 0.86]} position={[0, 0.78, 0]} color={accent} radius={0.04} />
      {Array.from({length: 8}).map((_, i) => (
        <Box key={i} size={[0.12, 0.13, 0.86]} position={[-1.15 + i * 0.3, 0.98, 0]} color={palette.ink} radius={0.04} />
      ))}
      <Box size={[0.9, 0.08, 3.8]} position={[0.1, 0.65, 0]} color={palette.offWhite} radius={0.04} />
      <Box size={[0.65, 0.95, 0.08]} position={[-1.65, 1.4, 0]} color={accent} radius={0.04} />
      <Box size={[0.45, 0.06, 1.4]} position={[-1.65, 0.95, 0]} color={palette.offWhite} radius={0.03} />
      {[-1.05, 1.05].map((z) => (
        <Cyl key={z} r={0.19} h={0.55} rotation={[0, 0, Math.PI / 2]} position={[0.25, 0.42, z]} color={palette.gray} metal />
      ))}
      <Cone r={0.28} h={0.35} position={[2.05, 0.85, 0]} rotation={[0, 0, -Math.PI / 2]} color={palette.white} />
      {[[1.4, 0], [-0.1, 0.3], [-0.1, -0.3]].map(([x, z], i) => (
        <group key={i}>
          <Cyl r={0.03} h={0.3} position={[x, 0.3, z]} color={palette.steel} />
          <Cyl r={0.11} h={0.08} rotation={[Math.PI / 2, 0, 0]} position={[x, 0.11, z]} color={palette.ink} />
        </group>
      ))}
    </group>
  );
}

export default function AirportTarmac({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.blue;
  const beacon = (t * 0.8) % 1 < 0.5;
  return (
    <group>
      <Sky top={'#4fa8ff'} bottom={'#e4f3ff'} />
      <Lights mood="day" t={t} />
      <Floor color={'#7cc56a'} />
      {/* apron + runway */}
      <Box size={[40, 0.04, 12]} position={[0, 0.02, 0]} color={'#6b7180'} radius={0} />
      <Box size={[40, 0.05, 3.2]} position={[0, 0.03, -2.9]} color={'#3d424e'} radius={0} />
      {Array.from({length: 12}).map((_, i) => (
        <Box key={i} size={[1.1, 0.02, 0.16]} position={[-13 + i * 2.4, 0.06, -2.9]} color={palette.white} radius={0} />
      ))}
      {[-1.42, -4.38].map((z) => (
        <Box key={z} size={[40, 0.02, 0.07]} position={[0, 0.06, z]} color={palette.white} radius={0} />
      ))}
      {/* taxi line on apron */}
      <Box size={[40, 0.02, 0.1]} position={[0, 0.05, 1.4]} color={palette.yellow} radius={0} />
      {/* edge lights (chasing) */}
      {Array.from({length: 14}).map((_, i) =>
        [-1.25, -4.55].map((z, k) => {
          const on = Math.floor(t * 6) % 14 === i;
          return <Glow key={`${i}-${k}`} r={on ? 0.11 : 0.06} position={[-9.1 + i * 1.4, 0.1, z]} color={k ? palette.blue : palette.yellow} intensity={on ? 1 : 0.7} />;
        }),
      )}
      {/* terminal */}
      <group position={[-0.6, 0, -8]}>
        <Box size={[10, 2.6, 2.2]} position={[0, 1.3, 0]} color={palette.offWhite} radius={0.08} />
        <Box size={[9.6, 1.5, 0.05]} position={[0, 1.35, 1.11]} color={'#8fd0ff'} emissive={palette.sky} emissiveIntensity={0.25} radius={0.02} />
        {Array.from({length: 13}).map((_, i) => (
          <Box key={i} size={[0.06, 1.55, 0.08]} position={[-4.8 + i * 0.8, 1.35, 1.13]} color={palette.steel} radius={0} />
        ))}
        <Box size={[10.4, 0.25, 2.6]} position={[0, 2.72, 0.1]} color={a} radius={0.06} />
        <group position={[-1.2, 3.25, 0.9]}>
          <Box size={[3.2, 0.8, 0.12]} color={palette.white} radius={0.05} />
          <Label text={text || 'AIRPORT'} w={3} h={0.65} position={[0, 0, 0.07]} color={palette.navy} glow={false} />
        </group>
        {/* jet bridge */}
        <Box size={[0.6, 0.55, 2.2]} position={[-3.2, 1.6, 2.1]} color={palette.steel} radius={0.06} />
        <Cyl r={0.08} h={1.3} position={[-3.2, 0.65, 2.9]} color={palette.gray} />
      </group>
      {/* control tower */}
      <group position={[2.6, 0, -6.4]}>
        <Cyl rTop={0.32} rBottom={0.5} h={4.6} position={[0, 2.3, 0]} color={palette.offWhite} />
        {[1.2, 2.4, 3.6].map((y) => (
          <Cyl key={y} r={0.46 - y * 0.03} h={0.1} position={[0, y, 0]} color={a} />
        ))}
        <Cyl rTop={1.05} rBottom={0.7} h={0.35} position={[0, 4.75, 0]} color={palette.white} sides={8} />
        <Cyl rTop={1.0} rBottom={1.05} h={0.9} position={[0, 5.35, 0]} color={'#5fb8ff'} emissive={palette.sky} emissiveIntensity={0.35} sides={8} />
        <Cyl rTop={0.6} rBottom={1.12} h={0.35} position={[0, 5.98, 0]} color={palette.dark} sides={8} />
        <Cyl r={0.03} h={0.7} position={[0, 6.5, 0]} color={palette.steel} />
        <Glow r={beacon ? 0.16 : 0.08} position={[0, 6.88, 0]} color={palette.red} />
        <Box size={[0.8, 0.18, 0.18]} position={[0, 6.32, 0]} rotation={[0, t * 2, 0]} color={palette.steel} radius={0.03} />
      </group>
      {/* parked jet on the side */}
      <group position={[-3.3, 0, -3.6]} rotation={[0, -0.75, 0]} scale={0.85}>
        <ParkedJet accent={a} />
      </group>
      {/* little baggage cart + cones on the right */}
      <group position={[3.4, 0, -1.9]} rotation={[0, -0.4, 0]}>
        <Box size={[0.9, 0.5, 0.6]} position={[0, 0.4, 0]} color={palette.yellow} radius={0.08} />
        <Box size={[0.4, 0.35, 0.55]} position={[0.1, 0.8, 0]} color={palette.dark} radius={0.06} />
        {[[-0.3, 0.3], [0.3, 0.3], [-0.3, -0.3], [0.3, -0.3]].map(([x, z], i) => (
          <Cyl key={i} r={0.13} h={0.08} rotation={[Math.PI / 2, 0, 0]} position={[x, 0.13, z]} color={palette.ink} />
        ))}
        <Glow r={0.06} position={[0.1, 1.03, 0]} color={palette.orange} intensity={beacon ? 1 : 0.3} />
      </group>
      {[-3.6, 3.2].map((x, i) => (
        <group key={x} position={[x, 0, 0.6 + i * 0.4]}>
          <Cone r={0.13} h={0.38} position={[0, 0.21, 0]} color={palette.orange} />
          <Cyl r={0.09} h={0.06} position={[0, 0.24, 0]} color={palette.white} />
          <Box size={[0.28, 0.03, 0.28]} position={[0, 0.03, 0]} color={palette.orange} radius={0.01} />
        </group>
      ))}
    </group>
  );
}
