import React from 'react';
import {Box, Cyl, Label, ObjectMeta, ObjectProps, palette, rand} from '../../kit';

export const meta: ObjectMeta = {name: 'money', kind: 'prop', description: 'Stacks of green cash and gold coins, a few bills fluttering down'};

export default function Money({t}: ObjectProps) {
  return (
    <group>
      {[[-0.4, 0, 6], [0.25, 0.2, 9], [0.1, -0.45, 4]].map(([x, z, n], s) => (
        <group key={s} position={[x, 0, z]}>
          {Array.from({length: n}).map((_, i) => (
            <Box key={i} size={[0.62, 0.11, 0.32]} position={[(rand(i + s * 10) - 0.5) * 0.04, 0.06 + i * 0.115, 0]} color={'#4caf50'} radius={0.02}>
              {i === n - 1 && <Label text="$100" w={0.4} h={0.14} position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} color={'#1b5e20'} glow={false} />}
            </Box>
          ))}
        </group>
      ))}
      {Array.from({length: 7}).map((_, i) => (
        <Cyl key={i} r={0.14} h={0.04} position={[0.6 + (i % 3) * 0.1, 0.03 + Math.floor(i / 3) * 0.045, 0.5 - (i % 2) * 0.12]} color={palette.yellow} metal />
      ))}
      {Array.from({length: 5}).map((_, i) => {
        const y = 3.2 - ((t * 0.7 + i * 0.6) % 3.2);
        return <Box key={`f${i}`} size={[0.5, 0.01, 0.25]} position={[-0.9 + i * 0.45, y, 0.3 + Math.sin(t * 2 + i) * 0.2]} rotation={[Math.sin(t * 3 + i), t + i, Math.cos(t * 2 + i) * 0.6]} color={'#66bb6a'} radius={0} />;
      })}
    </group>
  );
}
