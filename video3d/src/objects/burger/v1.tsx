import React from 'react';
import {Cyl, ObjectMeta, ObjectProps, palette, Sphere, Shadow, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'burger', kind: 'prop', description: 'Big cartoon cheeseburger: sesame bun, lettuce, cheese, patty (use for fast food and burgers)'};

export default function Burger({t}: ObjectProps) {
  const bob = wave(t, 0.5, 0.05);
  return (
    <group position={[0, 0.9 + bob, 0]}>
      <Shadow r={0.9} position={[0, -0.88 - bob, 0]} />
      <Cyl r={0.8} h={0.28} color={'#e0a050'} position={[0, -0.4, 0]} />
      <Cyl r={0.84} h={0.12} color={palette.green} position={[0, -0.2, 0]} />
      <Cyl r={0.78} h={0.3} color={palette.brown} position={[0, 0.0, 0]} />
      <Cyl r={0.86} h={0.08} color={palette.yellow} position={[0, 0.2, 0]} />
      <Cyl r={0.82} h={0.1} color={palette.red} position={[0, 0.3, 0]} />
      <Sphere r={0.82} position={[0, 0.55, 0]} scale={[1, 0.62, 1]} color={'#e0a050'} />
      {[-0.35, 0, 0.35, -0.15, 0.2].map((x, i) => (
        <Sphere key={i} r={0.045} position={[x, 0.9 - Math.abs(x) * 0.4, 0.3 + (i % 2) * 0.2]} scale={[1.6, 0.8, 1]} color={palette.offWhite} />
      ))}
    </group>
  );
}
