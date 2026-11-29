import React from 'react';
import {Box, Cyl, Glow, Label, ObjectMeta, ObjectProps, palette, Screen, Shadow, Stick, Torus, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'gas_pump', kind: 'prop', description: 'Red-and-white gas station pump on a concrete island, glowing price display, black hose and nozzle'};

export default function GasPump({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.red;
  const price = text || '$3.49';
  return (
    <group rotation={[0, -0.2, 0]}>
      <Shadow r={0.9} />
      {/* concrete island */}
      <Box size={[1.4, 0.18, 1.0]} position={[0, 0.09, 0]} color={palette.offWhite} radius={0.05} />
      <Box size={[1.42, 0.06, 1.02]} position={[0, 0.03, 0]} color={palette.yellow} radius={0.02} />
      {/* body */}
      <Box size={[1.0, 1.7, 0.6]} position={[0, 1.03, 0]} color={palette.white} radius={0.1} />
      <Box size={[1.02, 0.5, 0.62]} position={[0, 0.5, 0]} color={a} radius={0.08} />
      <Box size={[0.8, 0.06, 0.02]} position={[0, 0.82, 0.31]} color={palette.gray} radius={0} />
      {/* top header */}
      <Box size={[1.12, 0.5, 0.68]} position={[0, 2.1, 0]} color={a} radius={0.12} />
      <Label text="FUEL" w={0.7} h={0.26} position={[0, 2.1, 0.35]} color={palette.white} />
      <Glow r={0.05} position={[0.45, 2.3, 0.35]} color={palette.yellow} intensity={0.5 + 0.5 * wave(t, 0.8, 1)} />
      {/* price display */}
      <Screen w={0.86} h={0.4} position={[0, 1.62, 0.31]} text={price} bg={palette.black} fg={'#ffb020'} frame={palette.dark} />
      {/* gallons display + buttons */}
      <Box size={[0.5, 0.18, 0.02]} position={[-0.12, 1.25, 0.31]} color={'#0a2a16'} radius={0} flat />
      <Label text={(t * 0.37).toFixed(2)} w={0.44} h={0.15} position={[-0.12, 1.25, 0.325]} color={palette.green} />
      {[palette.green, palette.yellow, palette.red].map((c, i) => (
        <Box key={i} size={[0.1, 0.1, 0.03]} position={[0.25, 1.32 - i * 0.12, 0.31]} color={c} radius={0.02} />
      ))}
      {/* octane buttons */}
      {['87', '89', '93'].map((s, i) => (
        <group key={s} position={[-0.28 + i * 0.28, 1.0, 0.31]}>
          <Box size={[0.22, 0.14, 0.03]} color={palette.ink} radius={0.03} />
          <Label text={s} w={0.18} h={0.1} position={[0, 0, 0.02]} color={palette.white} />
        </group>
      ))}
      {/* nozzle holster on the right side */}
      <Box size={[0.08, 0.35, 0.25]} position={[0.54, 1.25, 0.05]} color={palette.dark} radius={0.03} />
      <group position={[0.62, 1.3, 0.05]} rotation={[0, 0, -0.25]}>
        <Box size={[0.12, 0.3, 0.12]} color={palette.ink} radius={0.04} />
        <Cyl r={0.035} h={0.3} position={[-0.02, 0.25, 0]} rotation={[0, 0, 0.6]} color={palette.steel} metal />
        <Torus r={0.08} tube={0.02} arc={Math.PI} position={[0.02, -0.08, 0]} rotation={[0, 0, Math.PI]} color={palette.ink} />
      </group>
      {/* hose: from body top-side down in a loop to the nozzle */}
      <Stick from={[0.5, 1.75, 0.0]} to={[0.75, 1.3, 0.1]} r={0.035} color={palette.ink} />
      <Stick from={[0.75, 1.3, 0.1]} to={[0.8, 0.6, 0.15]} r={0.035} color={palette.ink} />
      <Torus r={0.12} tube={0.035} arc={Math.PI} position={[0.68, 0.6, 0.15]} rotation={[0, 0, Math.PI]} color={palette.ink} />
      <Stick from={[0.56, 0.6, 0.15]} to={[0.62, 1.15, 0.08]} r={0.035} color={palette.ink} />
    </group>
  );
}
