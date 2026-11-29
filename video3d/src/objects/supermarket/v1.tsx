import React from 'react';
import {Box, Cyl, Floor, Lights, ObjectMeta, ObjectProps, palette, Plane, rand, Screen, Sphere, Stick, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'supermarket', kind: 'set', description: 'Supermarket aisle: tall shelves packed with colourful products on both sides, hanging price sign with the headline'};

const COLORS = [palette.red, palette.yellow, palette.blue, palette.green, palette.orange, palette.pink, palette.purple, palette.teal, palette.white];

const Shelf: React.FC<{seed: number; position: [number, number, number]; rotation?: [number, number, number]; len?: number; tint: string}> = ({seed, position, rotation, len = 3.2, tint}) => {
  const levels = [0.25, 1.15, 2.05, 2.95];
  const per = Math.floor(len / 0.42);
  return (
    <group position={position} rotation={rotation}>
      <Box size={[len, 3.8, 0.12]} position={[0, 1.9, -0.4]} color={palette.offWhite} radius={0.03} />
      <Box size={[len, 0.45, 0.85]} position={[0, 4.0, -0.05]} color={tint} radius={0.06} />
      {levels.map((y, li) => (
        <group key={li}>
          <Box size={[len, 0.07, 0.85]} position={[0, y, 0]} color={palette.steel} radius={0.02} />
          <Box size={[len, 0.1, 0.02]} position={[0, y - 0.02, 0.43]} color={palette.white} radius={0} />
          {Array.from({length: per}).map((_, k) => {
            const s = seed * 100 + li * 17 + k;
            const c = COLORS[Math.floor(rand(s) * COLORS.length)];
            const x = -len / 2 + 0.25 + k * 0.42;
            const kind = Math.floor(rand(s + 5) * 3);
            const h = 0.45 + rand(s + 2) * 0.25;
            if (kind === 0) return <Box key={k} size={[0.34, h, 0.5]} position={[x, y + 0.04 + h / 2, 0.05]} color={c} radius={0.04} />;
            if (kind === 1) return <Cyl key={k} r={0.15} h={h} position={[x, y + 0.04 + h / 2, 0.1]} color={c} />;
            return (
              <group key={k}>
                <Cyl r={0.12} h={h} position={[x, y + 0.04 + h / 2, 0.1]} color={c} />
                <Cyl r={0.05} h={0.14} position={[x, y + 0.11 + h, 0.1]} color={palette.white} />
              </group>
            );
          })}
        </group>
      ))}
    </group>
  );
};

export default function Supermarket({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.red;
  return (
    <group>
      <color attach="background" args={['#fff3e0']} />
      <Lights mood="day" t={t} />
      <Floor color={'#f4f1ea'} color2={'#e2ddd2'} pattern="checker" repeat={20} />
      <Plane size={[30, 14]} position={[0, 6, -8]} color={'#ffe9c7'} />
      {/* back end-wall: produce/fridge */}
      <group position={[0, 0, -7.6]}>
        <Box size={[6, 3, 0.9]} position={[0, 1.5, 0]} color={palette.white} radius={0.08} />
        <Box size={[5.6, 2.2, 0.05]} position={[0, 1.7, 0.46]} color={'#cfeeff'} opacity={0.7} radius={0} />
        {Array.from({length: 10}).map((_, i) => (
          <Sphere key={i} r={0.22} position={[-2.4 + i * 0.53, 0.8 + (i % 2) * 0.1, 0.25]} color={[palette.red, palette.orange, palette.green, palette.yellow][i % 4]} />
        ))}
        <Box size={[6, 0.6, 0.2]} position={[0, 3.4, 0.2]} color={palette.green} radius={0.06} />
      </group>
      {/* aisles on both sides */}
      <Shelf seed={1} len={4.4} tint={palette.blue} position={[-2.4, 0, -3.8]} rotation={[0, Math.PI / 2, 0]} />
      <Shelf seed={2} len={4.4} tint={palette.orange} position={[2.4, 0, -3.8]} rotation={[0, -Math.PI / 2, 0]} />
      {/* hanging price sign with headline */}
      <group position={[0, 4.55 + wave(t, 0.25, 0.04), -3.6]} rotation={[0, wave(t, 0.2, 0.05), 0]}>
        <Stick from={[-1.0, 0.6, 0]} to={[-1.0, 2.2, 0]} r={0.015} color={palette.gray} />
        <Stick from={[1.0, 0.6, 0]} to={[1.0, 2.2, 0]} r={0.015} color={palette.gray} />
        <Screen w={2.8} h={1.2} text={text || '$1.99'} sub="SPECIAL PRICE" bg={palette.yellow} fg={a} frame={a} />
      </group>
      {/* ceiling lights */}
      {[-4.5, -2.5].map((z) => (
        <Box key={z} size={[2.2, 0.06, 0.3]} position={[0, 7.2, z]} color={palette.white} emissive={'#ffffff'} emissiveIntensity={1} radius={0} />
      ))}
    </group>
  );
}
