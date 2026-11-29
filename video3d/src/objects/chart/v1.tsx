import React from 'react';
import {Box, Cone, ease, ObjectMeta, ObjectProps, palette} from '../../kit';

export const meta: ObjectMeta = {
  name: 'chart',
  kind: 'prop',
  description: 'Big 3D bar chart on a board with an arrow. If text contains "down"/"-"/"crash" the bars fall and arrow is red, else they grow green.',
};

export default function Chart({t, text}: ObjectProps) {
  const down = /down|crash|fall|drop|-/i.test(text ?? '');
  const g = ease(t, 0.2, 1.6);
  const heights = down ? [1.6, 1.3, 0.9, 0.5] : [0.5, 0.9, 1.3, 1.8];
  const c = down ? palette.red : palette.green;
  return (
    <group position={[0, 0, 0]}>
      <Box size={[2.2, 0.1, 0.9]} position={[0, 0.05, 0]} color={palette.dark} radius={0.03} />
      {heights.map((h, i) => {
        const hh = Math.max(0.05, h * g);
        return <Box key={i} size={[0.36, hh, 0.5]} position={[-0.75 + i * 0.5, 0.1 + hh / 2, 0]} color={i === 3 ? c : palette.blue} radius={0.05} />;
      })}
      <group position={[0, 1.4 + (down ? -0.2 : 0.3) * g, 0.4]} rotation={[0, 0, down ? -0.7 : 0.7]}>
        <Box size={[1.9, 0.12, 0.12]} color={c} radius={0.05} />
        <Cone r={0.2} h={0.4} position={[1.05, 0, 0]} rotation={[0, 0, -Math.PI / 2]} color={c} />
      </group>
    </group>
  );
}
