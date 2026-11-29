import React from 'react';
import {Box, Capsule, Cone, ObjectMeta, ObjectProps, palette, Shadow, Sphere, Stick, Torus, wave, V3} from '../../kit';

export const meta: ObjectMeta = {
  name: 'parade_balloon',
  kind: 'hero',
  description: 'Giant inflatable cartoon bear-pup balloon with a star on its belly floating over the street, held down by handlers with ropes, bobbing',
};

export default function ParadeBalloon({t, accent}: ObjectProps) {
  const body = accent ?? palette.purple;
  const bob = wave(t, 0.3, 0.18);
  const sway = wave(t, 0.22, 0.06, 1);
  const cy = 3.7 + bob; // balloon centre height
  // rope anchor points on the balloon (local) and handler positions on the ground
  const ropes: [V3, V3][] = [
    [[-0.9, -1.05, 0.5], [-1.55, 0, 1.0]],
    [[0.9, -1.05, 0.5], [1.55, 0, 1.0]],
    [[-0.8, -0.9, -0.6], [-1.2, 0, -1.1]],
    [[0.8, -0.9, -0.6], [1.2, 0, -1.1]],
  ];
  const SHIRT = [palette.red, palette.blue, palette.green, palette.orange];
  return (
    <group>
      <Shadow r={1.6} position={[0, 0.01, 0]} opacity={0.22} />
      {/* handlers and ropes (ropes go to world positions so compute rotated anchor roughly) */}
      {ropes.map(([anchor, hand], i) => {
        const ax = anchor[0] * Math.cos(sway) - anchor[1] * Math.sin(sway);
        const ay = anchor[0] * Math.sin(sway) + anchor[1] * Math.cos(sway);
        const handY = 1.0;
        const lean = hand[0] > 0 ? 0.12 : -0.12;
        return (
          <group key={i}>
            <Stick from={[hand[0] - lean * 0.6, handY, hand[2]]} to={[ax, cy + ay, anchor[2]]} r={0.02} color={palette.offWhite} />
            <group position={hand} rotation={[0, 0, lean]}>
              <Capsule r={0.17} h={0.45} position={[0, 0.6, 0]} color={SHIRT[i]} />
              <Sphere r={0.17} position={[0, 1.1, 0]} color={'#f2c9a0'} />
              <Cone r={0.19} h={0.16} position={[0, 1.27, 0]} color={palette.yellow} />
              <Stick from={[0, 0.25, 0.06]} to={[0, 0.02, 0.06]} r={0.05} color={palette.navy} />
              <Stick from={[0, 0.75, 0]} to={[-lean * 5, 1.0, 0.1]} r={0.04} color={SHIRT[i]} />
            </group>
          </group>
        );
      })}
      {/* the balloon */}
      <group position={[0, cy, 0]} rotation={[0, 0, sway]}>
        {/* body */}
        <Sphere r={1.15} position={[0, -0.3, 0]} scale={[1.1, 1, 0.95]} color={body} />
        <Sphere r={0.7} position={[0, -0.35, 0.55]} scale={[1, 1, 0.5]} color={palette.offWhite} />
        {/* star on belly (two triangles) */}
        <Cone r={0.3} h={0.04} sides={3} position={[0, -0.3, 0.9]} rotation={[Math.PI / 2, 0, 0]} color={palette.yellow} />
        <Cone r={0.3} h={0.04} sides={3} position={[0, -0.32, 0.91]} rotation={[Math.PI / 2, 0, Math.PI]} color={palette.yellow} />
        {/* arms waving out */}
        <Capsule r={0.28} h={0.7} position={[-1.25, 0.05, 0.1]} rotation={[0, 0, 1.0 + wave(t, 0.5, 0.1)]} color={body} />
        <Capsule r={0.28} h={0.7} position={[1.25, 0.15, 0.1]} rotation={[0, 0, -1.2 - wave(t, 0.5, 0.1, 2)]} color={body} />
        {/* feet */}
        <Sphere r={0.33} position={[-0.5, -1.35, 0.25]} scale={[1, 0.8, 1.2]} color={body} />
        <Sphere r={0.33} position={[0.5, -1.35, 0.25]} scale={[1, 0.8, 1.2]} color={body} />
        {/* head */}
        <group position={[0, 1.2, 0.05]}>
          <Sphere r={0.85} color={body} />
          <Sphere r={0.32} position={[-0.62, 0.6, 0]} color={body} />
          <Sphere r={0.32} position={[0.62, 0.6, 0]} color={body} />
          <Sphere r={0.17} position={[-0.62, 0.62, 0.2]} color={palette.pink} />
          <Sphere r={0.17} position={[0.62, 0.62, 0.2]} color={palette.pink} />
          {/* muzzle */}
          <Sphere r={0.38} position={[0, -0.22, 0.6]} scale={[1.2, 0.85, 0.7]} color={palette.offWhite} />
          <Sphere r={0.11} position={[0, -0.1, 0.86]} color={palette.ink} />
          <Torus r={0.13} tube={0.025} arc={Math.PI} position={[0, -0.3, 0.86]} rotation={[0, 0, Math.PI]} color={palette.ink} />
          {/* eyes */}
          {[-0.3, 0.3].map((x) => (
            <group key={x} position={[x, 0.18, 0.72]}>
              <Sphere r={0.15} scale={[1, 1.2, 0.6]} color={palette.white} />
              <Sphere r={0.08} position={[0, -0.01, 0.07]} color={palette.ink} />
              <Sphere r={0.025} position={[0.03, 0.03, 0.13]} color={palette.white} flat />
            </group>
          ))}
          {/* cheeks */}
          <Sphere r={0.1} position={[-0.5, -0.12, 0.6]} scale={[1, 0.7, 0.4]} color={palette.pink} />
          <Sphere r={0.1} position={[0.5, -0.12, 0.6]} scale={[1, 0.7, 0.4]} color={palette.pink} />
          {/* little party hat */}
          <group position={[0.15, 0.85, 0]} rotation={[0, 0, -0.2]}>
            <Cone r={0.25} h={0.55} position={[0, 0.2, 0]} color={palette.yellow} />
            <Sphere r={0.09} position={[0, 0.5, 0]} color={palette.red} />
            <Box size={[0.5, 0.07, 0.5]} position={[0, -0.05, 0]} color={palette.red} radius={0.03} />
          </group>
        </group>
        {/* seams */}
        <Torus r={1.1} tube={0.025} position={[0, -0.3, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.1, 0.95, 1]} color={palette.white} opacity={0.5} />
      </group>
    </group>
  );
}
