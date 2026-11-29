import React from 'react';
import {Box, Cyl, Floor, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, Plane, Screen, Sphere, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'supermarket', kind: 'set', description: 'Supermarket checkout: lanes with cash registers, moving conveyor belts, glowing lane numbers, big store sign'};

const ITEMS = [palette.red, palette.yellow, palette.green, palette.blue, palette.orange];

const Lane: React.FC<{t: number; n: number; position: [number, number, number]; color: string; side?: number}> = ({t, n, position, color, side = -1}) => {
  const belt = 2.0;
  const px = side * 0.38;
  return (
    <group position={position}>
      {/* counter body */}
      <Box size={[0.9, 1.05, 2.8]} position={[0, 0.53, 0]} color={palette.white} radius={0.08} />
      <Box size={[0.92, 0.18, 2.82]} position={[0, 0.25, 0]} color={color} radius={0.04} />
      {/* conveyor (runs toward the register along -z) */}
      <Box size={[0.7, 0.06, belt]} position={[0, 1.08, 0.3]} color={palette.ink} radius={0.02} />
      {Array.from({length: 7}).map((_, i) => {
        const u = ((i / 7 + t * 0.12) % 1);
        return <Box key={i} size={[0.68, 0.01, 0.04]} position={[0, 1.115, 0.3 + belt / 2 - u * belt]} color={'#3a4258'} radius={0} />;
      })}
      {[0, 1, 2].map((i) => {
        const u = ((i / 3 + t * 0.12 + n * 0.2) % 1);
        const z = 0.3 + belt / 2 - 0.2 - u * (belt - 0.4);
        const c = ITEMS[(i + n) % ITEMS.length];
        return i === 1 ? (
          <Cyl key={i} r={0.12} h={0.32} position={[0, 1.27, z]} color={c} />
        ) : (
          <Box key={i} size={[0.3, 0.26, 0.22]} position={[0, 1.24, z]} color={c} radius={0.04} />
        );
      })}
      {/* register */}
      <Box size={[0.75, 0.5, 0.6]} position={[0, 1.3, -1.05]} color={palette.dark} radius={0.06} />
      <Box size={[0.6, 0.36, 0.06]} position={[0, 1.75, -1.0]} rotation={[-0.3, 0, 0]} color={palette.ink} radius={0.03} />
      <Box size={[0.5, 0.26, 0.01]} position={[0, 1.76, -0.96]} rotation={[-0.3, 0, 0]} color={palette.glow} flat radius={0} />
      <Glow r={0.04} position={[0.25, 1.58, -0.74]} color={palette.red} intensity={0.5 + 0.5 * wave(t, 1.2, 1, n)} />
      {/* lane number pole */}
      <Cyl r={0.04} h={2.2} position={[px, 2.1, -1.3]} color={palette.steel} metal />
      <Box size={[0.6, 0.6, 0.12]} position={[px, 3.4, -1.3]} color={color} emissive={color} emissiveIntensity={0.6 + 0.3 * wave(t, 0.4, 1, n)} radius={0.1} />
      <Label text={String(n)} w={0.45} h={0.45} position={[px, 3.4, -1.23]} color={palette.white} />
    </group>
  );
};

export default function SupermarketCheckout({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.green;
  return (
    <group>
      <color attach="background" args={['#e9f7ee']} />
      <Lights mood="day" t={t} />
      <Floor color={'#f2f0ea'} color2={'#dcd8cd'} pattern="tiles" repeat={16} />
      <Plane size={[30, 14]} position={[0, 6, -7]} color={'#f6fbf7'} />
      {/* back wall: big store sign + windows */}
      <Box size={[30, 1.0, 0.06]} position={[0, 0.5, -6.95]} color={a} radius={0} />
      <group position={[0, 5.5, -6.9]}>
        <Box size={[5.2, 1.0, 0.14]} color={a} radius={0.15} />
        <Label text="CHECKOUT" w={3.6} h={0.7} position={[0, 0, 0.08]} color={palette.white} />
      </group>
      <Screen w={3.0} h={1.2} position={[0, 3.8, -6.85]} text={text || 'SALE -30%'} bg={palette.yellow} fg={palette.red} frame={palette.white} />
      {[-3.6, 3.6].map((x) => (
        <group key={x} position={[x, 3.4, -6.9]}>
          <Box size={[2.4, 3.2, 0.08]} color={palette.white} radius={0.04} />
          <Plane size={[2.2, 3.0]} position={[0, 0, 0.05]} color={'#bfe6ff'} />
        </group>
      ))}
      {/* checkout lanes */}
      <group position={[-1.75, 0, -3.7]} scale={1.15}>
        <Lane t={t} n={1} color={palette.red} position={[0, 0, 0]} />
      </group>
      <group position={[1.75, 0, -3.7]} scale={1.15}>
        <Lane t={t} n={2} color={palette.blue} position={[0, 0, 0]} side={1} />
      </group>
      <group position={[3.9, 0, -4.2]} scale={1.15}>
        <Lane t={t} n={3} color={palette.orange} position={[0, 0, 0]} side={1} />
      </group>
      {/* impulse rack with candy */}
      <group position={[-3.3, 0, -2.4]}>
        <Box size={[0.8, 1.6, 0.5]} position={[0, 0.8, 0]} color={palette.steel} radius={0.05} />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Sphere key={i} r={0.12} position={[-0.22 + (i % 3) * 0.22, 1.0 + Math.floor(i / 3) * 0.4, 0.28]} color={[palette.pink, palette.yellow, palette.purple][i % 3]} />
        ))}
      </group>
      {/* ceiling lights */}
      {[-2.2, 0, 2.2].map((x) => (
        <Box key={x} size={[1.2, 0.06, 0.4]} position={[x, 7.1, -4]} color={palette.white} emissive={'#ffffff'} emissiveIntensity={1} radius={0} />
      ))}
    </group>
  );
}
