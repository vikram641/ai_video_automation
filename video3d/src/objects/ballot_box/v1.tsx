import React from 'react';
import {Box, ease, Glow, Label, ObjectMeta, ObjectProps, palette, Shadow, Stick} from '../../kit';

export const meta: ObjectMeta = {name: 'ballot_box', kind: 'prop', description: 'Clear voting box with blue lid and frame, VOTE label, ballots inside and one sliding into the slot'};

export default function BallotBox({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.blue;
  const cyc = t % 3;
  const drop = ease(cyc, 0.4, 2.0);
  const fade = 1 - ease(cyc, 2.2, 2.6);
  return (
    <group>
      <Shadow r={0.9} />
      {/* small table */}
      <Box size={[1.4, 0.08, 1.1]} position={[0, 0.8, 0]} color={palette.white} radius={0.03} />
      {[-0.62, 0.62].map((x) =>
        [-0.45, 0.45].map((z) => <Stick key={`${x}${z}`} from={[x, 0, z]} to={[x, 0.78, z]} r={0.035} color={palette.steel} />),
      )}
      <Box size={[1.4, 0.3, 0.04]} position={[0, 0.66, 0.53]} color={palette.navy} radius={0.02} />
      {/* box */}
      <group position={[0, 0.84, 0]}>
        <Box size={[1.1, 0.9, 0.8]} position={[0, 0.45, 0]} color={'#cfe9ff'} opacity={0.35} radius={0.05} />
        {/* edges */}
        {[-0.53, 0.53].map((x) =>
          [-0.38, 0.38].map((z) => <Box key={`${x}${z}`} size={[0.06, 0.9, 0.06]} position={[x, 0.45, z]} color={a} radius={0.02} />),
        )}
        <Box size={[1.14, 0.08, 0.84]} position={[0, 0.03, 0]} color={a} radius={0.03} />
        {/* ballots inside */}
        {[0, 1, 2, 3, 4].map((i) => (
          <Box key={i} size={[0.5, 0.02, 0.36]} position={[-0.2 + (i % 3) * 0.2, 0.1 + i * 0.035, -0.1 + (i % 2) * 0.15]} rotation={[0, i * 0.7, 0.1 * (i % 2)]} color={palette.white} radius={0} />
        ))}
        {/* lid */}
        <Box size={[1.2, 0.14, 0.9]} position={[0, 0.95, 0]} color={a} radius={0.05} />
        <Box size={[0.6, 0.03, 0.08]} position={[0, 1.025, 0]} color={palette.ink} radius={0.01} />
        {/* seal */}
        <Box size={[0.1, 0.22, 0.02]} position={[0.42, 0.9, 0.41]} color={palette.red} radius={0.01} />
        {/* label */}
        <Box size={[0.8, 0.32, 0.02]} position={[0, 0.5, 0.41]} color={palette.white} radius={0.03} />
        <Label text={text && text.length <= 6 ? text : 'VOTE'} w={0.72} h={0.26} position={[0, 0.5, 0.425]} color={a} glow={false} />
        <Box size={[0.8, 0.05, 0.02]} position={[0, 0.3, 0.41]} color={palette.red} radius={0} />
        {/* ballot going in */}
        <group position={[0, 1.55 - drop * 0.6, 0]}>
          <Box size={[0.45, 0.6, 0.02]} color={palette.white} opacity={fade < 1 ? Math.max(0.01, fade) : undefined} radius={0.01} />
          <Box size={[0.1, 0.1, 0.01]} position={[-0.12, 0.12, 0.015]} color={palette.ink} radius={0} />
          <Box size={[0.08, 0.025, 0.01]} position={[-0.12, 0.12, 0.022]} rotation={[0, 0, 0.8]} color={palette.green} radius={0} />
          <Box size={[0.18, 0.03, 0.01]} position={[0.08, 0.12, 0.015]} color={palette.gray} radius={0} />
          <Box size={[0.1, 0.1, 0.01]} position={[-0.12, -0.08, 0.015]} color={palette.ink} radius={0} />
          <Box size={[0.18, 0.03, 0.01]} position={[0.08, -0.08, 0.015]} color={palette.gray} radius={0} />
        </group>
        <Glow r={0.08} position={[0, 1.06, 0]} color={palette.glow} intensity={0.3 + 0.5 * drop * fade} />
      </group>
    </group>
  );
}
