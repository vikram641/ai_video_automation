import React from 'react';
import {Box, Floor, Glow, Lights, ObjectMeta, ObjectProps, palette, Plane, Screen, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'mission_control', kind: 'set', description: 'Space-agency mission control: wall of big screens (main screen shows the headline), consoles with blinking buttons'};

export default function MissionControl({t, text, accent}: ObjectProps) {
  const ok = accent ?? palette.green;
  return (
    <group>
      <color attach="background" args={['#0a0f22']} />
      <Lights mood="night" t={t} />
      <Floor color={'#1d2440'} color2={'#232c4d'} pattern="grid" repeat={24} />
      <Plane size={[30, 14]} position={[0, 6, -6.2]} color={'#141a33'} />
      <Screen w={5} h={2.8} position={[0, 4.6, -6]} text={text || 'GO'} sub="MISSION STATUS" fg={ok} bg={'#071226'} />
      <Screen w={2.6} h={1.6} position={[-4.4, 5, -5.7]} rotation={[0, 0.3, 0]} text="ORBIT" sub="ALT 408 KM" />
      <Screen w={2.6} h={1.6} position={[4.4, 5, -5.7]} rotation={[0, -0.3, 0]} text="T+00:42" sub="CLOCK" fg={palette.yellow} />
      <Screen w={2.6} h={1.3} position={[-4.4, 3.1, -5.7]} rotation={[0, 0.3, 0]} text="FUEL 92%" fg={palette.teal} />
      <Screen w={2.6} h={1.3} position={[4.4, 3.1, -5.7]} rotation={[0, -0.3, 0]} text="COMMS OK" fg={palette.glow} />
      {/* console rows */}
      {[-2.6, -4].map((z, row) => (
        <group key={z} position={[0, 0, z]}>
          <Box size={[8, 0.9, 0.9]} position={[0, 0.45, 0]} color={'#2a3354'} radius={0.08} />
          <Box size={[8, 0.1, 1]} position={[0, 0.95, 0.05]} rotation={[-0.25, 0, 0]} color={palette.dark} radius={0.03} />
          {Array.from({length: 14}).map((_, i) => (
            <Glow key={i} r={0.05} position={[-3.5 + i * 0.54, 1.0, 0.35]} color={[palette.red, palette.green, palette.yellow, palette.glow][(i + row) % 4]} intensity={0.4 + 0.6 * Math.max(0, wave(t, 0.8, 1, i * 1.3 + row))} />
          ))}
        </group>
      ))}
    </group>
  );
}
