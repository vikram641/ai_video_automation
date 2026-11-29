import React from 'react';
import {Box, Cyl, Glow, ObjectMeta, ObjectProps, palette, rand, Shadow, wave} from '../../kit';

export const meta: ObjectMeta = {
  name: 'tokens',
  kind: 'prop',
  description: 'Wooden tray with colourful stacks of plastic prize tokens/chips plus a little pyramid of shiny gold bars',
};

const CHIP = [palette.red, palette.blue, palette.green, palette.yellow, palette.purple];

export default function Tokens({t, accent}: ObjectProps) {
  const top = accent ?? palette.pink;
  const stacks: [number, number, number, string][] = [
    [-0.45, -0.2, 12, CHIP[0]],
    [-0.2, -0.25, 9, CHIP[1]],
    [-0.4, 0.1, 6, CHIP[2]],
    [-0.12, 0.08, 10, top],
    [0.1, 0.3, 5, CHIP[3]],
  ];
  return (
    <group rotation={[0, -0.15, 0]} scale={1.1}>
      <Shadow r={0.9} />
      {/* tray */}
      <Box size={[1.4, 0.06, 1.0]} position={[0, 0.03, 0]} color={palette.wood} radius={0.02} />
      {[[0, 0.47, 1.4, 0.04], [0, -0.47, 1.4, 0.04]].map(([x, z, w, d], i) => (
        <Box key={i} size={[w, 0.1, d]} position={[x, 0.08, z]} color={palette.brown} radius={0.015} />
      ))}
      {[-0.68, 0.68].map((x, i) => (
        <Box key={`e${i}`} size={[0.04, 0.1, 0.98]} position={[x, 0.08, 0]} color={palette.brown} radius={0.015} />
      ))}
      {/* chip stacks */}
      {stacks.map(([x, z, n, c], s) => (
        <group key={s} position={[x, 0.06, z]}>
          {Array.from({length: n}).map((_, i) => (
            <group key={i} position={[(rand(s * 9 + i) - 0.5) * 0.02, 0.025 + i * 0.045, 0]}>
              <Cyl r={0.11} h={0.04} color={c} />
              <Cyl r={0.075} h={0.042} color={palette.white} />
            </group>
          ))}
        </group>
      ))}
      {/* loose chips */}
      {[[0.15, -0.3, 0.2], [0.3, -0.05, 1.1], [-0.05, 0.35, 0.4]].map(([x, z, r], i) => (
        <Cyl key={`l${i}`} r={0.11} h={0.04} position={[x, 0.09, z]} rotation={[0.15, r, 0.1]} color={CHIP[(i + 2) % 5]} />
      ))}
      {/* gold bars pyramid */}
      <group position={[0.36, 0.06, 0.02]} rotation={[0, -0.3, 0]} scale={1.35}>
        {[[-0.11, 0], [0.11, 0], [0, 1]].map(([x, row], i) => (
          <Box key={`b${i}`} size={[0.2, 0.1, 0.36]} position={[x, 0.05 + row * 0.1, 0]} color={palette.yellow} emissive={'#ffb300'} emissiveIntensity={0.15} radius={0.025} metal />
        ))}
        <Box size={[0.2, 0.1, 0.36]} position={[0, 0.05, 0.36]} color={palette.yellow} emissive={'#ffb300'} emissiveIntensity={0.15} radius={0.025} metal />
        <Glow r={0.07} position={[0.05, 0.26, 0.1]} color={palette.white} intensity={Math.max(0, wave(t, 0.6, 1))} />
        <Glow r={0.05} position={[-0.08, 0.13, 0.5]} color={palette.white} intensity={Math.max(0, wave(t, 0.6, 1, 2.5))} />
      </group>
    </group>
  );
}
