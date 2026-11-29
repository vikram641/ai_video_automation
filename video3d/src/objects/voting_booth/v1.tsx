import React from 'react';
import {Box, Cyl, Glow, Label, ObjectMeta, ObjectProps, palette, Shadow, Stick, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'voting_booth', kind: 'prop', description: 'Voting booth with red-white striped curtain pulled aside, small counter inside, blue starry header with VOTE'};

export default function VotingBooth({t, text}: ObjectProps) {
  const sway = wave(t, 0.3, 0.03);
  const stripes = [palette.red, palette.white, palette.red, palette.white, palette.red];
  return (
    <group>
      <Shadow r={1.0} />
      {/* back + side panels */}
      <Box size={[1.5, 2.1, 0.06]} position={[0, 1.15, -0.65]} color={'#e9eef6'} radius={0.03} />
      <Box size={[0.06, 2.1, 1.3]} position={[-0.72, 1.15, 0]} color={palette.navy} radius={0.03} />
      <Box size={[0.06, 2.1, 1.3]} position={[0.72, 1.15, 0]} color={palette.navy} radius={0.03} />
      {/* legs */}
      {[-0.72, 0.72].map((x) =>
        [-0.62, 0.62].map((z) => <Stick key={`${x}${z}`} from={[x, 0, z]} to={[x, 0.12, z]} r={0.04} color={palette.ink} />),
      )}
      {/* counter */}
      <Box size={[1.36, 0.06, 0.55]} position={[0, 1.05, -0.36]} rotation={[0.12, 0, 0]} color={palette.wood} radius={0.02} />
      <Box size={[0.42, 0.01, 0.3]} position={[-0.15, 1.09, -0.33]} rotation={[0.12, 0.1, 0]} color={palette.white} radius={0} />
      <Stick from={[0.15, 1.1, -0.3]} to={[0.35, 1.11, -0.2]} r={0.012} color={palette.yellow} />
      <Glow r={0.12} position={[0, 1.95, -0.4]} color={'#fff4cf'} intensity={0.6} />
      {/* header */}
      <Box size={[1.6, 0.42, 1.4]} position={[0, 2.38, 0]} color={palette.navy} radius={0.05} />
      <Box size={[1.62, 0.07, 1.42]} position={[0, 2.2, 0]} color={palette.red} radius={0.02} />
      <Label text={text && text.length <= 8 ? text : 'VOTE'} w={0.8} h={0.3} position={[0, 2.4, 0.71]} color={palette.white} />
      {[-0.62, -0.5, 0.5, 0.62].map((x, i) => (
        <Label key={x} text="★" w={0.14} h={0.14} position={[x, 2.4 + (i % 2 ? 0.07 : -0.07), 0.71]} color={palette.yellow} />
      ))}
      {/* curtain rod + curtain bunched to the right */}
      <Cyl r={0.025} h={1.5} rotation={[0, 0, Math.PI / 2]} position={[0, 2.12, 0.66]} color={palette.steel} metal />
      <group position={[0.45, 2.1, 0.66]} rotation={[0, 0, sway]}>
        {stripes.map((c, i) => (
          <Box key={i} size={[0.12, 1.85, 0.08]} position={[-0.24 + i * 0.12, -0.95, Math.sin(i * 1.6) * 0.04]} color={c} radius={0.04} />
        ))}
        <Box size={[0.7, 0.1, 0.14]} position={[0, -0.04, 0]} color={palette.navy} radius={0.03} />
      </group>
      {/* little curtain on the left */}
      <group position={[-0.62, 2.1, 0.66]} rotation={[0, 0, -sway]}>
        {[palette.red, palette.white].map((c, i) => (
          <Box key={i} size={[0.1, 1.85, 0.07]} position={[i * 0.1, -0.95, i * 0.03]} color={c} radius={0.04} />
        ))}
      </group>
      {/* side sticker */}
      <Box size={[0.02, 0.4, 0.4]} position={[0.76, 1.3, 0.1]} color={palette.white} radius={0.02} />
      <Label text="✓" w={0.3} h={0.3} position={[0.775, 1.3, 0.1]} rotation={[0, Math.PI / 2, 0]} color={palette.green} />
    </group>
  );
}
