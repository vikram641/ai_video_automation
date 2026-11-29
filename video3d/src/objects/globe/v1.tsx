import React from 'react';
import {Box, Cyl, ObjectMeta, ObjectProps, palette, Sphere, Torus} from '../../kit';

export const meta: ObjectMeta = {name: 'globe', kind: 'prop', description: 'Spinning desk globe on a stand (world / international news)'};

export default function Globe({t}: ObjectProps) {
  return (
    <group>
      <Cyl r={0.45} rTop={0.35} h={0.12} position={[0, 0.06, 0]} color={palette.wood} />
      <Cyl r={0.05} h={0.7} position={[0, 0.45, 0]} color={palette.yellow} metal />
      <group position={[0, 1.45, 0]} rotation={[0, 0, 0.41]}>
        <Torus r={0.88} tube={0.03} arc={Math.PI} rotation={[0, 0, -Math.PI / 2]} color={palette.yellow} metal />
        <group rotation={[0, t * 0.8, 0]}>
          <Sphere r={0.8} color={palette.blue} />
          {[0, 1, 2, 3, 4].map((i) => (
            <Box key={i} size={[0.5, 0.35, 0.3]} position={[Math.cos(i * 1.4) * 0.72, Math.sin(i * 2.1) * 0.45, Math.sin(i * 1.4) * 0.72]} rotation={[0, -i * 1.4, 0]} color={palette.green} radius={0.12} />
          ))}
        </group>
      </group>
    </group>
  );
}
