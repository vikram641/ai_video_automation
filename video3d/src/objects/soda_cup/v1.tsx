import React from 'react';
import {Cyl, Label, ObjectMeta, ObjectProps, palette, Shadow, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'soda_cup', kind: 'prop', description: 'Big red soda / cola cup with lid, straw and a label (use for Coca-Cola, cherry cola, soft drinks)'};

export default function SodaCup({t, text, accent}: ObjectProps) {
  const c = accent ?? palette.red;
  return (
    <group position={[0, 0, 0]}>
      <Shadow r={0.7} />
      <Cyl rTop={0.62} rBottom={0.45} h={1.7} position={[0, 0.85, 0]} color={c} />
      <Cyl r={0.66} h={0.12} position={[0, 1.76, 0]} color={palette.white} />
      <Cyl r={0.05} h={0.9} position={[0.14, 2.2 + wave(t, 0.4, 0.01), 0]} rotation={[0, 0, -0.12]} color={palette.yellow} />
      <Label text={text || 'COLA'} w={0.9} h={0.45} color={palette.white} position={[0, 0.9, 0.57]} />
    </group>
  );
}
