import React from 'react';
import {Box, Cyl, Floor, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, Plane, Screen, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'news_studio', kind: 'set', description: 'TV news studio: anchor desk, giant headline screen, blue light panels'};

export default function NewsStudio({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.red;
  return (
    <group>
      <color attach="background" args={['#0b1430']} />
      <Lights mood="studio" t={t} />
      <Floor color={'#141d3d'} color2={'#1b2650'} pattern="tiles" repeat={14} />
      {/* back wall */}
      <Plane size={[30, 14]} position={[0, 6, -6]} color={'#16224a'} />
      {/* light panels */}
      {[-6, -4.2, 4.2, 6].map((x, i) => (
        <Box key={i} size={[1.2, 6, 0.1]} position={[x, 3.2, -5.8]} color={palette.blue} emissive={palette.blue} emissiveIntensity={0.6 + 0.2 * wave(t, 0.3, 1, i)} />
      ))}
      {/* giant screen */}
      <Screen w={6.4} h={3.4} position={[0, 4.4, -5.6]} text={text || 'BREAKING NEWS'} sub="LIVE • WORLD UPDATE" fg={palette.white} bg={'#122a66'} />
      <Box size={[6.8, 0.5, 0.12]} position={[0, 2.45, -5.55]} color={a} emissive={a} emissiveIntensity={0.5} radius={0.05} />
      <Label text="BREAKING" w={2.2} h={0.42} position={[-2.1, 2.45, -5.45]} color={palette.white} />
      <Label text="LIVE" w={0.8} h={0.4} position={[2.6, 2.45, -5.45]} color={palette.white} />
      {/* anchor desk (behind characters) */}
      <group position={[0, 0, -1.4]}>
        <Box size={[4.6, 1.1, 1.1]} position={[0, 0.55, 0]} color={'#e9edf5'} radius={0.12} />
        <Box size={[4.7, 0.08, 1.2]} position={[0, 1.13, 0]} color={palette.dark} radius={0.03} />
        <Box size={[4.62, 0.18, 0.02]} position={[0, 0.6, 0.56]} color={a} emissive={a} emissiveIntensity={0.7} radius={0} />
        <Cyl r={0.04} h={0.4} position={[0.9, 1.35, 0.2]} color={palette.ink} />
        <Glow r={0.07} position={[0.9, 1.57, 0.2]} color={palette.ink} />
      </group>
      {/* ceiling lights */}
      {[-3, 0, 3].map((x) => (
        <Glow key={x} r={0.18} position={[x, 7.2, -3]} color={'#fff6dd'} />
      ))}
    </group>
  );
}
