import React from 'react';
import {Box, Capsule, Cyl, ObjectMeta, ObjectProps, palette, Shadow, Sphere, Stick, Torus, V3, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'shopping_cart', kind: 'prop', description: 'Chrome shopping cart with red handle, full of groceries: baguette, milk, cereal box, apples, bananas'};

export default function ShoppingCart({t, accent}: ObjectProps) {
  const a = accent ?? palette.red;
  const M = palette.steel;
  // basket corners (top is larger than bottom → tapered)
  const yb = 0.75;
  const yt = 1.55;
  const bot: V3[] = [[-0.45, yb, -0.32], [0.55, yb, -0.32], [0.55, yb, 0.32], [-0.45, yb, 0.32]];
  const top: V3[] = [[-0.6, yt, -0.42], [0.7, yt, -0.42], [0.7, yt, 0.42], [-0.6, yt, 0.42]];
  const lerp = (p: V3, q: V3, u: number): V3 => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u];
  const bars: [V3, V3][] = [];
  // vertical wires on front/back sides and ends
  for (let i = 0; i <= 6; i++) {
    const u = i / 6;
    bars.push([lerp(bot[0], bot[1], u), lerp(top[0], top[1], u)]);
    bars.push([lerp(bot[3], bot[2], u), lerp(top[3], top[2], u)]);
  }
  for (let i = 1; i < 4; i++) {
    const u = i / 4;
    bars.push([lerp(bot[0], bot[3], u), lerp(top[0], top[3], u)]);
    bars.push([lerp(bot[1], bot[2], u), lerp(top[1], top[2], u)]);
  }
  const mid = (u: number) => [0, 1, 2, 3].map((k) => lerp(bot[k], top[k], u));
  const rings = [mid(0), mid(0.5), mid(1)];
  return (
    <group rotation={[0, -0.45, 0]} position={[0, 0, 0]}>
      <Shadow r={0.85} opacity={0.22} />
      {/* rings around the basket */}
      {rings.map((r, ri) => r.map((p, k) => <Stick key={`${ri}-${k}`} from={p} to={r[(k + 1) % 4]} r={ri === 2 ? 0.03 : 0.018} color={M} />))}
      {bars.map(([p, q], i) => (
        <Stick key={i} from={p} to={q} r={0.012} color={M} />
      ))}
      {/* handle */}
      <Stick from={top[0]} to={[-0.8, 1.7, -0.42]} r={0.025} color={M} />
      <Stick from={top[3]} to={[-0.8, 1.7, 0.42]} r={0.025} color={M} />
      <Cyl r={0.05} h={0.9} position={[-0.8, 1.7, 0]} rotation={[Math.PI / 2, 0, 0]} color={a} />
      {/* chassis + wheels */}
      <Stick from={[-0.5, 0.75, -0.3]} to={[-0.45, 0.15, -0.3]} r={0.03} color={M} />
      <Stick from={[-0.5, 0.75, 0.3]} to={[-0.45, 0.15, 0.3]} r={0.03} color={M} />
      <Stick from={[-0.45, 0.15, -0.3]} to={[0.6, 0.15, -0.3]} r={0.025} color={M} />
      <Stick from={[-0.45, 0.15, 0.3]} to={[0.6, 0.15, 0.3]} r={0.025} color={M} />
      <Box size={[0.9, 0.03, 0.55]} position={[0.08, 0.2, 0]} color={palette.gray} radius={0.01} />
      {([[-0.45, -0.3], [-0.45, 0.3], [0.6, -0.3], [0.6, 0.3]] as [number, number][]).map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0.08, z]}>
          <Cyl r={0.08} h={0.05} rotation={[Math.PI / 2, 0, 0]} color={palette.ink} />
          <Cyl r={0.03} h={0.06} rotation={[Math.PI / 2, 0, 0]} color={a} />
        </group>
      ))}
      {/* groceries */}
      <group position={[0, 0.12 + wave(t, 0.5, 0.005), 0]}>
        <Box size={[0.32, 0.6, 0.14]} position={[0.35, 1.3, -0.05]} rotation={[0, 0.2, 0.05]} color={palette.yellow} radius={0.03} />
        <Box size={[0.24, 0.16, 0.15]} position={[0.35, 1.38, 0.03]} rotation={[0, 0.2, 0.05]} color={palette.red} radius={0.04} />
        <Box size={[0.22, 0.45, 0.22]} position={[-0.15, 1.2, -0.12]} color={palette.white} radius={0.03} />
        <Box size={[0.22, 0.12, 0.23]} position={[-0.15, 1.26, -0.12]} color={palette.blue} radius={0.02} />
        <Cyl r={0.04} h={0.06} position={[-0.15, 1.45, -0.12]} color={palette.blue} />
        <Capsule r={0.09} h={0.85} position={[0.05, 1.5, 0.1]} rotation={[0.3, 0, -1.0]} color={'#e0a45c'} />
        <Cyl r={0.12} h={0.4} position={[0.05, 1.15, 0.18]} color={palette.green} />
        <Cyl r={0.05} h={0.12} position={[0.05, 1.41, 0.18]} color={palette.green} />
        {[[-0.35, 0.15], [-0.25, 0.25], [-0.42, 0.28]].map(([x, z], i) => (
          <Sphere key={i} r={0.13} position={[x, 1.22 + i * 0.05, z]} color={i === 1 ? palette.green : palette.red} />
        ))}
        {[0, 1, 2].map((i) => (
          <Torus key={i} r={0.18} tube={0.045} arc={Math.PI * 0.7} position={[0.45, 1.5 + i * 0.03, 0.2]} rotation={[Math.PI / 2 - 0.4, 0, 1.2 + i * 0.25]} color={palette.yellow} />
        ))}
        <Box size={[0.3, 0.3, 0.3]} position={[0.1, 1.45, -0.18]} rotation={[0, 0.5, 0.2]} color={palette.pink} radius={0.05} />
        <Sphere r={0.14} position={[0.3, 1.5, 0.2]} color={palette.orange} />
        <Sphere r={0.18} position={[-0.3, 1.35, -0.2]} scale={[1, 0.6, 1]} color={palette.orange} />
      </group>
    </group>
  );
}
