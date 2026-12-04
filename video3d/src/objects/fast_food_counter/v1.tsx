import React from 'react';
import {Box, Cyl, Floor, Lights, ObjectMeta, ObjectProps, palette, Plane, Screen, Sphere, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'fast_food_counter', kind: 'set', description: 'Fast-food restaurant: red-and-yellow counter, menu board with burgers and cola, trays with burgers, fries and soda cups'};

function Burger({position}: {position: [number, number, number]}) {
  return (
    <group position={position}>
      <Cyl r={0.26} h={0.1} color={'#e0a050'} position={[0, 0, 0]} />
      <Cyl r={0.27} h={0.04} color={palette.green} position={[0, 0.07, 0]} />
      <Cyl r={0.25} h={0.1} color={palette.brown} position={[0, 0.14, 0]} />
      <Cyl r={0.27} h={0.03} color={palette.yellow} position={[0, 0.21, 0]} />
      <Sphere r={0.27} position={[0, 0.3, 0]} scale={[1, 0.55, 1]} color={'#e0a050'} />
    </group>
  );
}

function Cup({position, color}: {position: [number, number, number]; color: string}) {
  return (
    <group position={position}>
      <Cyl rTop={0.17} rBottom={0.12} h={0.5} position={[0, 0.25, 0]} color={color} />
      <Cyl r={0.18} h={0.04} position={[0, 0.52, 0]} color={palette.white} />
      <Cyl r={0.012} h={0.3} position={[0.04, 0.68, 0]} color={palette.red} />
    </group>
  );
}

export default function FastFoodCounter({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.red;
  return (
    <group>
      <color attach="background" args={['#ffe9b0']} />
      <Lights mood="studio" t={t} />
      <Floor color={'#f3e3c0'} color2={'#e0c999'} pattern="checker" repeat={16} />
      <Plane size={[30, 14]} position={[0, 6, -6.5]} color={'#ffd23f'} />
      <Box size={[30, 1.2, 0.1]} position={[0, 0.6, -6.4]} color={palette.red} radius={0} />
      {/* menu board */}
      <Screen w={6.4} h={2.6} position={[0, 5.0, -6.3]} text={text || 'BURGERS & COLA'} sub="ORDER HERE" bg={'#b3202b'} fg={palette.white} frame={palette.dark} flicker={0.02 * (1 + wave(t, 1.2, 1))} />
      {/* counter */}
      <Box size={[9, 1.5, 1.4]} position={[0, 0.75, -4.2]} color={palette.red} radius={0.05} />
      <Box size={[9.3, 0.14, 1.7]} position={[0, 1.57, -4.2]} color={palette.white} radius={0.04} />
      <Box size={[9, 0.3, 0.05]} position={[0, 1.1, -3.48]} color={palette.yellow} radius={0} />
      {/* trays: burgers + cups on the counter */}
      <Burger position={[-1.8, 1.75, -4.0]} />
      <Burger position={[-1.2, 1.75, -4.0]} />
      <Cup position={[1.2, 1.64, -4.0]} color={a} />
      <Cup position={[1.8, 1.64, -4.0]} color={palette.blue} />
      {/* arches-style yellow sign */}
      <group position={[-5.5, 6.4, -6.2]}>
        <Box size={[0.7, 2.2, 0.2]} position={[-0.5, 0, 0]} color={palette.yellow} rotation={[0, 0, 0.35]} radius={0.3} />
        <Box size={[0.7, 2.2, 0.2]} position={[0.5, 0, 0]} color={palette.yellow} rotation={[0, 0, -0.35]} radius={0.3} />
      </group>
    </group>
  );
}
