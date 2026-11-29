import React from 'react';
import {Box, Floor, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, Plane, Screen, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'news_studio', kind: 'set', description: 'Red "breaking alert" studio with three screens and a pulsing ticker'};

export default function NewsStudioAlert({t, text}: ObjectProps) {
  const pulse = 0.5 + 0.5 * wave(t, 1.2, 1);
  return (
    <group>
      <color attach="background" args={['#1a0710']} />
      <Lights mood="studio" t={t} />
      <Floor color={'#22101a'} color2={'#2d1422'} pattern="grid" repeat={20} />
      <Plane size={[30, 14]} position={[0, 6, -6]} color={'#2a0f1c'} />
      <Screen w={4.6} h={2.6} position={[0, 4.2, -5.5]} text={text || 'ALERT'} sub="DEVELOPING STORY" fg={palette.white} bg={'#7a0f22'} flicker={0.15 * pulse} />
      <Screen w={2.2} h={2.6} position={[-4.1, 4.2, -5.2]} rotation={[0, 0.35, 0]} text={'LIVE'} bg={palette.screen} fg={palette.glow} />
      <Screen w={2.2} h={2.6} position={[4.1, 4.2, -5.2]} rotation={[0, -0.35, 0]} text={'NEWS'} bg={palette.screen} fg={palette.glow} />
      {/* ticker */}
      <Box size={[14, 0.5, 0.1]} position={[0, 2.3, -5.4]} color={palette.red} emissive={palette.red} emissiveIntensity={0.4 + 0.5 * pulse} radius={0} />
      <Label text="BREAKING • BREAKING • BREAKING" w={9} h={0.4} position={[((-t * 1.4) % 4) + 1, 2.3, -5.3]} />
      {/* desk */}
      <Box size={[4.2, 1.05, 1]} position={[0, 0.53, -1.4]} color={'#2b2f3d'} radius={0.12} />
      <Box size={[4.25, 0.12, 0.02]} position={[0, 0.8, -0.89]} color={palette.red} emissive={palette.red} emissiveIntensity={0.9} radius={0} />
      {[-5, 5].map((x) => (
        <Glow key={x} r={0.3} position={[x, 6.5, -4]} color={palette.red} intensity={0.4 + 0.6 * pulse} />
      ))}
    </group>
  );
}
