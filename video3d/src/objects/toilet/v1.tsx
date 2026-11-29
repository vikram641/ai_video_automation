import React from 'react';
import {Box, Cyl, ObjectMeta, ObjectProps, palette} from '../../kit';

export const meta: ObjectMeta = {name: 'toilet', kind: 'prop', description: 'White porcelain toilet with tank and seat (bathroom / plumbing / funny moments)'};

export default function Toilet({t}: ObjectProps) {
  const lid = Math.min(1, Math.max(0, Math.sin(t * 0.8))) * 0.3;
  return (
    <group rotation={[0, -0.4, 0]}>
      <Cyl rTop={0.32} rBottom={0.22} h={0.6} position={[0, 0.3, 0.1]} color={palette.white} />
      <Cyl r={0.42} h={0.12} position={[0, 0.64, 0.18]} scale={[1, 1, 1.25]} color={palette.white} />
      <Cyl r={0.32} h={0.13} position={[0, 0.65, 0.18]} scale={[1, 1, 1.25]} color={'#9fd8ff'} />
      <group position={[0, 0.72, -0.3]} rotation={[-1.4 + lid, 0, 0]}>
        <Cyl r={0.42} h={0.05} position={[0, 0, 0.45]} scale={[1, 1, 1.2]} color={palette.offWhite} />
      </group>
      <Box size={[0.85, 0.75, 0.3]} position={[0, 1.0, -0.38]} color={palette.white} radius={0.08} />
      <Box size={[0.15, 0.06, 0.06]} position={[0.3, 1.25, -0.2]} color={palette.steel} metal radius={0.02} />
    </group>
  );
}
