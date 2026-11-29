import React from 'react';
import {Box, Cone, Cyl, Glow, ObjectMeta, ObjectProps, palette, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'satellite', kind: 'hero', description: 'Satellite / space station module with blue solar panels and a dish, slowly rotating (floats, no ground)'};

export default function Satellite({t}: ObjectProps) {
  return (
    <group position={[0, 2.6 + wave(t, 0.2, 0.15), 0]} rotation={[0.2, t * 0.25, 0.15]}>
      <Box size={[1, 1.4, 1]} color={palette.yellow} metal radius={0.08} />
      <Cyl r={0.35} h={0.4} position={[0, 0.9, 0]} color={palette.steel} metal />
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 1.9, 0, 0]}>
          <Cyl r={0.04} h={1} rotation={[0, 0, Math.PI / 2]} position={[-s * 0.7, 0, 0]} color={palette.steel} />
          <Box size={[2, 0.9, 0.05]} color={'#1d4fb3'} metal radius={0.02} />
          {[-0.5, 0, 0.5].map((x) => (
            <Box key={x} size={[0.02, 0.88, 0.06]} position={[x, 0, 0]} color={palette.steel} radius={0} />
          ))}
        </group>
      ))}
      <Cone r={0.45} h={0.3} position={[0, -0.95, 0]} rotation={[Math.PI, 0, 0]} color={palette.white} open />
      <Glow r={0.05} position={[0.52, 0.5, 0.52]} color={palette.red} intensity={(t * 1.5) % 1 < 0.5 ? 1 : 0.2} />
    </group>
  );
}
