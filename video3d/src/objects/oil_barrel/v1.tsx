import React from 'react';
import {Box, Cyl, Label, ObjectMeta, ObjectProps, palette, Shadow, Sphere, Torus, wave} from '../../kit';

export const meta: ObjectMeta = {
  name: 'oil_barrel',
  kind: 'prop',
  description: 'Three steel oil drums (blue, red and one grey tipped over) leaking a glossy black oil spill (oil prices, energy)',
};

function Drum({color, label}: {color: string; label?: boolean}) {
  return (
    <group>
      <Cyl r={0.36} h={1.0} position={[0, 0.5, 0]} color={color} metal />
      {[0.03, 0.34, 0.66, 0.97].map((y) => (
        <Torus key={y} r={0.365} tube={0.025} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} color={color} metal />
      ))}
      <Cyl r={0.33} h={0.02} position={[0, 1.0, 0]} color={palette.steel} metal />
      <Cyl r={0.05} h={0.04} position={[0.18, 1.02, 0.08]} color={palette.gray} />
      {label && (
        <group position={[0, 0.5, 0.37]}>
          <Box size={[0.4, 0.22, 0.01]} color={palette.white} radius={0.02} />
          <Label text="OIL" w={0.36} h={0.18} position={[0, 0, 0.01]} color={palette.ink} glow={false} />
        </group>
      )}
    </group>
  );
}

export default function OilBarrel({t, accent}: ObjectProps) {
  const spill = 1 + wave(t, 0.2, 0.03);
  const drip = (t * 0.8) % 1;
  return (
    <group>
      <Shadow r={1.1} />
      {/* spill */}
      <group scale={[spill, 1, spill]}>
        <Cyl r={0.55} h={0.02} position={[0.45, 0.012, 0.4]} scale={[1.3, 1, 0.8]} color={palette.black} metal />
        <Cyl r={0.3} h={0.02} position={[-0.1, 0.012, 0.65]} color={palette.black} metal />
        <Cyl r={0.2} h={0.02} position={[0.95, 0.012, 0.75]} color={palette.black} metal />
        <Sphere r={0.08} position={[0.7, 0.03, 0.3]} scale={[1.6, 0.3, 1]} color={'#3a4a6a'} metal />
      </group>
      {/* standing drums */}
      <group position={[-0.45, 0, -0.25]}>
        <Drum color={palette.blue} label />
      </group>
      <group position={[0.3, 0, -0.45]} rotation={[0, 0.6, 0]}>
        <Drum color={palette.red} />
      </group>
      {/* tipped drum */}
      <group position={[0.2, 0.36, 0.3]} rotation={[0, -0.5, Math.PI / 2]}>
        <group position={[0, -0.5, 0]}>
          <Drum color={palette.gray} />
        </group>
      </group>
      {/* drip from the bung */}
      <Sphere r={0.04} position={[0.62 + drip * 0.05, 0.36 - drip * 0.3, 0.55]} scale={[1, 1.4, 1]} color={palette.black} metal />
    </group>
  );
}
