import React from 'react';
import {Box, Cyl, Floor, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, Plane, Sphere, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'factory', kind: 'set', description: 'Factory floor: conveyor belt moving boxes, orange robot arm, yellow-black safety stripes, tall bright windows'};

export default function Factory({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.orange;
  const L = 8;
  const speed = 0.35;
  const swing = wave(t, 0.25, 0.5);
  return (
    <group>
      <color attach="background" args={['#dfe7ee']} />
      <Lights mood="day" t={t} />
      <Floor color={'#b9c0c8'} color2={'#a9b0b9'} pattern="grid" repeat={12} />
      {/* back wall with tall windows */}
      <Plane size={[30, 14]} position={[0, 6, -6.5]} color={'#cfd6de'} />
      {[-3.3, -1.1, 1.1, 3.3].map((x) => (
        <group key={x} position={[x, 3.9, -6.4]}>
          <Box size={[1.9, 3.0, 0.1]} color={palette.dark} radius={0.03} />
          <Plane size={[1.7, 2.8]} position={[0, 0, 0.06]} color={'#bfe4ff'} />
          <Box size={[1.7, 0.05, 0.03]} position={[0, 0.45, 0.08]} color={palette.dark} radius={0} />
          <Box size={[1.7, 0.05, 0.03]} position={[0, -0.5, 0.08]} color={palette.dark} radius={0} />
          <Box size={[0.05, 2.8, 0.03]} position={[0, 0, 0.08]} color={palette.dark} radius={0} />
        </group>
      ))}
      {/* sign with headline */}
      <group position={[0, 5.95, -6.35]}>
        <Box size={[3.6, 0.8, 0.08]} color={palette.yellow} radius={0.06} />
        <Label text={text || 'LINE 1'} w={3.2} h={0.6} position={[0, 0, 0.05]} color={palette.ink} glow={false} />
      </group>

      {/* conveyor belt along x */}
      <group position={[0, 0, -3.4]}>
        <Box size={[L, 0.18, 1.1]} position={[0, 1.05, 0]} color={palette.ink} radius={0.04} />
        <Box size={[L, 0.2, 0.08]} position={[0, 1.1, 0.58]} color={palette.steel} radius={0.02} metal />
        <Box size={[L, 0.2, 0.08]} position={[0, 1.1, -0.58]} color={palette.steel} radius={0.02} metal />
        {Array.from({length: 16}).map((_, i) => {
          const x = -L / 2 + (((i / 16) * L + t * speed * 2) % L);
          return <Box key={i} size={[0.05, 0.01, 1.0]} position={[x, 1.145, 0]} color={'#3a4258'} radius={0} />;
        })}
        {[-3.6, -1.8, 0, 1.8, 3.6].map((x) => (
          <group key={x}>
            <Box size={[0.12, 0.95, 0.9]} position={[x, 0.48, 0]} color={palette.gray} radius={0.02} />
          </group>
        ))}
        {/* moving boxes */}
        {Array.from({length: 5}).map((_, i) => {
          const x = -L / 2 + (((i / 5) * L + t * speed * 2) % L);
          const big = i % 2 === 0;
          return (
            <group key={i} position={[x, 1.15, 0]}>
              <Box size={big ? [0.6, 0.5, 0.6] : [0.5, 0.4, 0.5]} position={[0, big ? 0.25 : 0.2, 0]} color={'#c99a63'} radius={0.03} />
              <Box size={[0.08, big ? 0.51 : 0.41, big ? 0.61 : 0.51]} position={[0, big ? 0.25 : 0.2, 0]} color={'#e8d2a6'} radius={0} />
            </group>
          );
        })}
        {/* safety stripes along the front edge on the floor */}
        {Array.from({length: 18}).map((_, i) => (
          <Box key={i} size={[0.42, 0.02, 0.35]} position={[-L / 2 + 0.2 + i * 0.45, 0.01, 0.95]} rotation={[0, 0.6, 0]} color={i % 2 ? palette.ink : palette.yellow} radius={0} />
        ))}
        <Box size={[L + 0.2, 0.02, 0.06]} position={[0, 0.02, 0.72]} color={palette.yellow} radius={0} />
        <Box size={[L + 0.2, 0.02, 0.06]} position={[0, 0.02, 1.18]} color={palette.yellow} radius={0} />
      </group>

      {/* robot arm behind the belt */}
      <group position={[1.6, 0, -4.6]}>
        <Cyl r={0.5} rBottom={0.6} h={0.4} position={[0, 0.2, 0]} color={palette.dark} />
        {/* striped base guard */}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Box key={i} size={[0.22, 0.12, 0.05]} position={[Math.cos((i * Math.PI) / 3) * 0.58, 0.48, Math.sin((i * Math.PI) / 3) * 0.58]} rotation={[0, -(i * Math.PI) / 3 + Math.PI / 2, 0]} color={i % 2 ? palette.ink : palette.yellow} radius={0} />
        ))}
        <group position={[0, 0.5, 0]} rotation={[0, swing, 0]}>
          <Cyl r={0.32} h={0.4} position={[0, 0.2, 0]} color={a} />
          <group position={[0, 0.45, 0]} rotation={[0, 0, 0.35 + wave(t, 0.25, 0.12, 1)]}>
            <Sphere r={0.26} color={palette.steel} metal />
            <Box size={[0.32, 1.7, 0.32]} position={[0, 0.85, 0]} color={a} radius={0.14} />
            <group position={[0, 1.7, 0]} rotation={[0, 0, -1.9 + wave(t, 0.25, 0.15, 2)]}>
              <Sphere r={0.22} color={palette.steel} metal />
              <Box size={[0.26, 1.3, 0.26]} position={[0, 0.65, 0]} color={a} radius={0.12} />
              <group position={[0, 1.3, 0]}>
                <Cyl r={0.15} h={0.18} color={palette.dark} />
                <Box size={[0.06, 0.3, 0.08]} position={[-0.1, 0.2, 0]} color={palette.gray} radius={0.02} />
                <Box size={[0.06, 0.3, 0.08]} position={[0.1, 0.2, 0]} color={palette.gray} radius={0.02} />
                <Glow r={0.06} position={[0, 0, 0.16]} color={palette.glow} intensity={0.6 + 0.4 * wave(t, 1, 1)} />
              </group>
            </group>
          </group>
        </group>
      </group>

      {/* stacked crates on the left */}
      <group position={[-3.2, 0, -5.0]}>
        <Box size={[1.0, 0.15, 1.0]} position={[0, 0.08, 0]} color={palette.wood} radius={0.02} />
        <Box size={[0.9, 0.7, 0.9]} position={[0, 0.5, 0]} color={'#c99a63'} radius={0.03} />
        <Box size={[0.8, 0.6, 0.8]} position={[0.05, 1.15, 0]} color={'#b88a55'} radius={0.03} />
      </group>
      {/* warning beacon */}
      <Cyl r={0.12} h={0.25} position={[-1.6, 2.55, -4.4]} color={palette.orange} emissive={palette.orange} emissiveIntensity={0.5 + 0.5 * wave(t, 1.2, 1)} opacity={0.9} />
      <Cyl r={0.05} h={1.4} position={[-1.6, 1.8, -4.4]} color={palette.gray} />
      {/* hanging lamps */}
      {[-2.5, 0, 2.5].map((x) => (
        <group key={x} position={[x, 6.5, -4]}>
          <Cyl r={0.02} h={1.2} position={[0, 0.6, 0]} color={palette.ink} />
          <Cyl rTop={0.12} rBottom={0.45} h={0.35} color={palette.dark} open />
          <Glow r={0.18} position={[0, -0.15, 0]} color={'#fff2c4'} />
        </group>
      ))}
    </group>
  );
}
