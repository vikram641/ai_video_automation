import React from 'react';
import {Box, Cyl, Floor, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, Plane, Screen, Sphere, Stick, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'hospital', kind: 'set', description: 'ER corridor and reception: glowing red-cross EMERGENCY sign, reception desk, gurney, hanging direction signs'};

export default function HospitalEr({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.blue;
  const pulse = 0.75 + 0.25 * wave(t, 0.5, 1);
  return (
    <group>
      <color attach="background" args={['#eaf3fb']} />
      <Lights mood="studio" t={t} />
      <Floor color={'#dfe6ee'} color2={'#c9d3de'} pattern="tiles" repeat={14} />
      {/* back wall + coloured guide line */}
      <Plane size={[30, 14]} position={[0, 6, -6.2]} color={'#f2f6fa'} />
      <Box size={[30, 0.18, 0.04]} position={[0, 1.6, -6.15]} color={a} radius={0} />
      <Box size={[30, 0.18, 0.04]} position={[0, 1.3, -6.15]} color={palette.green} radius={0} />
      {/* side walls receding (corridor) */}
      <Plane size={[10, 14]} position={[-4.2, 6, -1.2]} rotation={[0, Math.PI / 2, 0]} color={'#e3edf5'} />
      <Plane size={[10, 14]} position={[4.2, 6, -1.2]} rotation={[0, -Math.PI / 2, 0]} color={'#e3edf5'} />

      {/* big glowing EMERGENCY sign with red cross */}
      <group position={[0, 5.4, -6.0]}>
        <Box size={[4.6, 1.1, 0.16]} color={palette.white} radius={0.12} />
        <group position={[-1.75, 0, 0.1]}>
          <Box size={[0.75, 0.24, 0.06]} color={palette.red} emissive={palette.red} emissiveIntensity={pulse} radius={0.03} />
          <Box size={[0.24, 0.75, 0.06]} color={palette.red} emissive={palette.red} emissiveIntensity={pulse} radius={0.03} />
          <Glow r={0.55} color={palette.red} intensity={0.25 * pulse} />
        </group>
        <Label text="EMERGENCY" w={3.2} h={0.62} position={[0.45, 0, 0.1]} color={palette.red} glow={false} />
      </group>

      {/* sliding glass doors behind reception */}
      <group position={[2.2, 0, -6.05]}>
        <Box size={[2.4, 3.6, 0.12]} position={[0, 1.8, 0]} color={palette.steel} radius={0.05} />
        {[-0.58, 0.58].map((x) => (
          <Box key={x} size={[1.08, 3.35, 0.06]} position={[x, 1.75, 0.08]} color={'#bfe3ff'} opacity={0.75} radius={0.02} />
        ))}
        <Label text="ER" w={0.8} h={0.4} position={[0, 2.6, 0.13]} color={palette.navy} glow={false} />
      </group>

      {/* reception desk */}
      <group position={[-1.2, 0, -4.4]}>
        <Box size={[3.6, 1.3, 1.0]} position={[0, 0.65, 0]} color={palette.white} radius={0.1} />
        <Box size={[3.7, 0.1, 1.15]} position={[0, 1.35, 0]} color={palette.wood} radius={0.04} />
        <Box size={[3.62, 0.22, 0.02]} position={[0, 0.85, 0.51]} color={a} emissive={a} emissiveIntensity={0.4} radius={0} />
        <Label text="RECEPTION" w={1.8} h={0.3} position={[0, 0.5, 0.52]} color={palette.navy} glow={false} />
        <Screen w={0.9} h={0.55} position={[-0.8, 1.85, -0.15]} text="CHECK-IN" bg={palette.screen} fg={palette.glow} />
        <Cyl r={0.05} h={0.3} position={[-0.8, 1.48, -0.15]} color={palette.dark} />
        {/* little flowers */}
        <Cyl r={0.13} h={0.25} position={[1.3, 1.52, 0.1]} color={palette.teal} />
        <Sphere r={0.12} position={[1.25, 1.75, 0.1]} color={palette.pink} />
        <Sphere r={0.1} position={[1.4, 1.72, 0.05]} color={palette.yellow} />
      </group>

      {/* wall screen with headline */}
      <Screen w={2.2} h={1.15} position={[-2.1, 3.5, -6.05]} text={text || 'WAIT 15 MIN'} sub="TRIAGE" bg={'#0d2a4f'} fg={palette.white} />

      {/* gurney */}
      <group position={[1.85, 0, -3.4]} rotation={[0, -0.5, 0]}>
        <Box size={[0.95, 0.18, 2.4]} position={[0, 1.0, 0]} color={palette.white} radius={0.08} />
        <Box size={[0.9, 0.14, 0.6]} position={[0, 1.15, -0.85]} rotation={[0.3, 0, 0]} color={palette.white} radius={0.07} />
        <Box size={[1.0, 0.1, 2.5]} position={[0, 0.86, 0]} color={palette.steel} radius={0.03} metal />
        <Box size={[0.96, 0.05, 1.3]} position={[0, 1.11, 0.45]} color={'#9ad7f3'} radius={0.02} />
        {[-0.38, 0.38].map((x) => [-1.0, 1.0].map((z) => (
          <group key={`${x}${z}`}>
            <Cyl r={0.03} h={0.7} position={[x, 0.48, z]} color={palette.gray} />
            <Cyl r={0.09} h={0.06} position={[x, 0.09, z]} rotation={[0, 0, Math.PI / 2]} color={palette.ink} />
          </group>
        )))}
        <Stick from={[0.5, 1.1, -0.6]} to={[0.5, 1.1, 0.8]} r={0.03} color={palette.steel} />
        <Stick from={[-0.5, 1.1, -0.6]} to={[-0.5, 1.1, 0.8]} r={0.03} color={palette.steel} />
      </group>

      {/* waiting chairs on the left */}
      <group position={[-2.9, 0, -2.4]} rotation={[0, Math.PI / 2, 0]}>
        {[-0.65, 0, 0.65].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <Box size={[0.58, 0.12, 0.55]} position={[0, 0.85, 0]} color={palette.orange} radius={0.05} />
            <Box size={[0.58, 0.6, 0.1]} position={[0, 1.2, -0.25]} color={palette.orange} radius={0.05} />
          </group>
        ))}
        <Box size={[2.0, 0.08, 0.4]} position={[0, 0.7, 0]} color={palette.dark} radius={0.02} />
        {[-0.9, 0.9].map((x) => (
          <Cyl key={x} r={0.04} h={0.7} position={[x, 0.35, 0]} color={palette.dark} />
        ))}
      </group>

      {/* hanging direction signs */}
      <group position={[0, 6.4, -3.2]}>
        <Stick from={[-0.9, 0.3, 0]} to={[-0.9, 1.2, 0]} r={0.02} color={palette.gray} />
        <Stick from={[0.9, 0.3, 0]} to={[0.9, 1.2, 0]} r={0.02} color={palette.gray} />
        <Box size={[2.6, 0.55, 0.08]} color={palette.navy} radius={0.06} />
        <Label text="< X-RAY   LAB >" w={2.3} h={0.38} position={[0, 0, 0.05]} color={palette.white} />
      </group>

      {/* ceiling light strips */}
      {[-2.5, 2.5].map((x) => (
        <Box key={x} size={[1.6, 0.08, 0.4]} position={[x, 7.1, -4]} color={palette.white} emissive={'#ffffff'} emissiveIntensity={0.8} radius={0.02} />
      ))}
    </group>
  );
}
