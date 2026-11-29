import React from 'react';
import {Box, Cyl, ObjectMeta, ObjectProps, palette, Shadow, Sphere, Stick, Torus} from '../../kit';

export const meta: ObjectMeta = {
  name: 'luggage',
  kind: 'prop',
  description: 'Wheeled hard-shell suitcase with extended handle and colourful travel stickers, plus a backpack leaning beside it',
};

export default function Luggage({t, accent}: ObjectProps) {
  const c = accent ?? palette.teal;
  const tilt = Math.sin(t * 1.2) * 0.015;
  return (
    <group>
      <Shadow r={1.0} position={[0, 0.01, 0]} />
      {/* suitcase */}
      <group position={[-0.25, 0, 0]} rotation={[0, 0.25, tilt]}>
        <Box size={[0.85, 1.15, 0.42]} position={[0, 0.7, 0]} color={c} radius={0.1} />
        {/* ribs */}
        {[-0.22, 0, 0.22].map((x) => (
          <Box key={x} size={[0.06, 1.05, 0.44]} position={[x, 0.7, 0]} color={c} radius={0.03} emissive={'#ffffff'} emissiveIntensity={0.06} />
        ))}
        <Box size={[0.87, 0.05, 0.44]} position={[0, 0.7, 0]} color={palette.dark} radius={0.02} />
        {/* handle */}
        {[-0.18, 0.18].map((x) => (
          <Cyl key={x} r={0.025} h={0.5} position={[x, 1.5, -0.12]} color={palette.steel} metal />
        ))}
        <Box size={[0.46, 0.07, 0.08]} position={[0, 1.76, -0.12]} color={palette.ink} radius={0.03} />
        <Box size={[0.2, 0.05, 0.06]} position={[0, 1.29, 0]} color={palette.ink} radius={0.02} />
        {/* wheels */}
        {[[-0.32, 0.14], [0.32, 0.14], [-0.32, -0.14], [0.32, -0.14]].map(([x, z], i) => (
          <group key={i}>
            <Box size={[0.08, 0.06, 0.08]} position={[x, 0.12, z]} color={palette.dark} radius={0.02} />
            <Cyl r={0.055} h={0.04} rotation={[0, 0, Math.PI / 2]} position={[x, 0.06, z]} color={palette.ink} />
          </group>
        ))}
        {/* stickers on the front face */}
        <Cyl r={0.12} h={0.02} rotation={[Math.PI / 2, 0, 0]} position={[-0.18, 1.0, 0.22]} color={palette.yellow} />
        <Box size={[0.26, 0.16, 0.02]} position={[0.2, 1.05, 0.22]} rotation={[0, 0, 0.2]} color={palette.red} radius={0.03} />
        <Box size={[0.22, 0.22, 0.02]} position={[0.15, 0.45, 0.22]} rotation={[0, 0, -0.3]} color={palette.white} radius={0.04}>
          <Box size={[0.14, 0.06, 0.01]} position={[0, 0, 0.012]} color={palette.blue} radius={0.01} />
        </Box>
        <Cyl r={0.09} h={0.02} sides={6} rotation={[Math.PI / 2, 0, 0]} position={[-0.2, 0.5, 0.22]} color={palette.pink} />
        <Box size={[0.2, 0.12, 0.02]} position={[-0.12, 0.76, 0.22]} rotation={[0, 0, -0.15]} color={palette.green} radius={0.03} />
        {/* luggage tag */}
        <Stick from={[0.3, 1.3, 0.05]} to={[0.42, 1.12, 0.12]} r={0.01} color={palette.ink} />
        <Box size={[0.14, 0.09, 0.02]} position={[0.44, 1.08, 0.13]} rotation={[0, 0, -0.4]} color={palette.yellow} radius={0.02} />
      </group>
      {/* backpack */}
      <group position={[0.5, 0, 0.25]} rotation={[-0.12, -0.35, 0]}>
        <Box size={[0.55, 0.72, 0.32]} position={[0, 0.4, 0]} color={palette.blue} radius={0.15} />
        <Sphere r={0.27} position={[0, 0.74, 0]} scale={[1, 0.5, 0.6]} color={palette.blue} />
        <Box size={[0.42, 0.3, 0.12]} position={[0, 0.3, 0.17]} color={palette.navy} radius={0.06} />
        <Box size={[0.43, 0.03, 0.13]} position={[0, 0.43, 0.17]} color={palette.dark} radius={0.01} />
        <Torus r={0.08} tube={0.02} position={[0, 0.88, -0.02]} color={palette.dark} />
        <Cyl r={0.06} h={0.02} rotation={[Math.PI / 2, 0, 0]} position={[0.1, 0.22, 0.24]} color={palette.yellow} />
        <Box size={[0.12, 0.08, 0.02]} position={[-0.1, 0.2, 0.24]} color={palette.sky} radius={0.02} />
        {[-0.18, 0.18].map((x) => (
          <Box key={x} size={[0.07, 0.6, 0.05]} position={[x, 0.45, -0.18]} color={palette.dark} radius={0.02} />
        ))}
      </group>
    </group>
  );
}
