import React from 'react';
import {Box, Cone, Cyl, Glow, Label, ObjectMeta, ObjectProps, palette} from '../../kit';

export const meta: ObjectMeta = {name: 'rocket', kind: 'hero', description: 'Modern tall stainless-steel rocket on a launch tower (standing on the pad, steam venting)'};

export default function RocketPad({t, text}: ObjectProps) {
  const vent = (t * 0.8) % 1;
  return (
    <group>
      {/* pad */}
      <Cyl r={2.2} h={0.3} position={[0, 0.15, 0]} color={palette.gray} />
      {/* tower */}
      <group position={[-1.7, 0, 0]}>
        <Box size={[0.6, 6.4, 0.6]} position={[0, 3.5, 0]} color={palette.dark} radius={0.02} />
        {Array.from({length: 7}).map((_, i) => (
          <Box key={i} size={[0.9, 0.08, 0.08]} position={[0.6, 0.8 + i * 0.9, 0]} color={palette.red} radius={0} />
        ))}
      </group>
      {/* steel rocket */}
      <Cyl r={0.6} h={5} position={[0, 2.8, 0]} color={palette.steel} metal />
      <Cone r={0.6} h={1.3} position={[0, 5.95, 0]} color={palette.steel} metal />
      <Box size={[0.08, 0.9, 0.7]} position={[0.6, 5.2, 0]} color={palette.dark} radius={0.03} />
      <Box size={[0.08, 0.9, 0.7]} position={[-0.6, 5.2, 0]} color={palette.dark} radius={0.03} />
      <Label text={text && text.length < 10 ? text : 'LODESTAR'} w={0.25} h={2.2} position={[0, 3, 0.61]} color={palette.ink} glow={false} rotation={[0, 0, Math.PI / 2]} />
      <Glow r={0.9} position={[0.8 + vent, 0.5 + vent * 0.6, 0.3]} color={'#ffffff'} intensity={0.6 * (1 - vent)} />
      <Glow r={0.7} position={[-0.6 - vent, 0.4 + vent * 0.4, 0.5]} color={'#e6e6e6'} intensity={0.5 * (1 - vent)} />
    </group>
  );
}
