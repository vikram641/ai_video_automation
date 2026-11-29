import React from 'react';
import {Box, Glow, ObjectMeta, ObjectProps, palette, Screen, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'phone', kind: 'prop', description: 'Giant smartphone standing up, screen shows the headline / notification, gently bobbing'};

export default function Phone({t, text}: ObjectProps) {
  return (
    <group position={[0, 1.5 + wave(t, 0.4, 0.06), 0]} rotation={[0, -0.25 + wave(t, 0.2, 0.08), 0]}>
      <Box size={[1.25, 2.4, 0.14]} color={palette.ink} radius={0.16} />
      <Screen w={1.08} h={2.12} position={[0, 0, 0.08]} text={text || 'NEW\nALERT'} sub="1 notification" bg={'#f2f5fb'} fg={palette.red} frame={palette.ink} />
      <Box size={[0.3, 0.06, 0.02]} position={[0, 1.08, 0.09]} color={palette.ink} radius={0.03} />
      <Glow r={0.06} position={[0.45, 0.95, 0.1]} color={palette.red} intensity={0.5 + 0.5 * wave(t, 1.5, 1)} />
    </group>
  );
}
