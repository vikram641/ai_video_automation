import React from 'react';
import {Lights, ObjectMeta, ObjectProps, palette, Sphere, Stars} from '../../kit';

export const meta: ObjectMeta = {name: 'space', kind: 'set', description: 'Outer space: big Earth curving below, stars, distant moon. Characters float in front.'};

export default function Space({t}: ObjectProps) {
  return (
    <group>
      <color attach="background" args={['#03050f']} />
      <Stars t={t} count={1400} />
      <Lights mood="space" t={t} />
      {/* earth */}
      <group position={[0, -13.5, -10]} rotation={[0.3, t * 0.04, 0.1]}>
        <Sphere r={12} color={'#2a6fd6'} />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <Sphere key={i} r={3 + (i % 3)} position={[Math.cos(i * 1.7) * 9.5, Math.sin(i * 2.3) * 6 + 4, Math.sin(i * 1.7) * 9.5]} scale={[1, 0.5, 1]} color={palette.green} />
        ))}
        <Sphere r={12.25} color={'#ffffff'} opacity={0.18} />
        <Sphere r={12.8} color={'#7fc4ff'} opacity={0.12} />
      </group>
      {/* moon */}
      <Sphere r={1.1} position={[6, 7.5, -22]} color={'#d9d6cf'} />
    </group>
  );
}
