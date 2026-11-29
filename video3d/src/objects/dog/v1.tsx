import React from 'react';
import {Box, Capsule, Cyl, ObjectMeta, ObjectProps, palette, Shadow, Sphere, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'dog', kind: 'prop', description: 'Friendly cartoon puppy sitting up: tan fur, white chest, floppy ears, wagging tail, pink tongue, red collar with tag'};

const FUR = '#d9a066';
const DARK = '#8a5a3b';

export default function Dog({t, accent}: ObjectProps) {
  const collar = accent ?? palette.red;
  const wag = wave(t, 2.2, 0.6);
  const tilt = wave(t, 0.35, 0.12);
  const breathe = 1 + wave(t, 0.8, 0.015);
  return (
    <group rotation={[0, 0.35, 0]}>
      <Shadow r={0.75} />
      {/* body (sitting, leaning back) */}
      <group scale={[1, breathe, 1]}>
        <Capsule r={0.38} h={0.45} position={[0, 0.68, -0.08]} rotation={[-0.35, 0, 0]} color={FUR} />
        <Sphere r={0.3} position={[0, 0.78, 0.18]} scale={[0.9, 1.1, 0.6]} color={palette.white} />
        {/* haunches */}
        {[-1, 1].map((s) => (
          <Sphere key={s} r={0.27} position={[s * 0.26, 0.3, -0.18]} scale={[0.8, 0.9, 1.2]} color={FUR} />
        ))}
      </group>
      {/* front legs + paws */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Capsule r={0.09} h={0.42} position={[s * 0.16, 0.33, 0.2]} color={FUR} />
          <Sphere r={0.12} position={[s * 0.16, 0.08, 0.27]} scale={[1, 0.65, 1.3]} color={palette.white} />
          {/* back feet */}
          <Sphere r={0.12} position={[s * 0.34, 0.07, 0.04]} scale={[1, 0.6, 1.5]} color={FUR} />
        </group>
      ))}
      {/* tail (wagging) */}
      <group position={[0, 0.3, -0.45]} rotation={[0, wag, 0]}>
        <group rotation={[-0.9, 0, 0]}>
          <Capsule r={0.06} h={0.38} position={[0, 0.22, 0]} color={FUR} />
          <Sphere r={0.075} position={[0, 0.45, 0]} color={palette.white} />
        </group>
      </group>
      {/* collar */}
      <Cyl r={0.25} h={0.08} position={[0, 1.07, 0.02]} rotation={[0.25, 0, 0]} color={collar} />
      <Cyl r={0.06} h={0.02} position={[0, 0.97, 0.26]} rotation={[Math.PI / 2 + 0.25, 0, 0]} color={palette.yellow} metal />
      {/* head */}
      <group position={[0, 1.38, 0.08]} rotation={[0.05, 0, tilt]}>
        <Sphere r={0.36} scale={[1, 0.92, 0.95]} color={FUR} />
        {/* muzzle */}
        <Sphere r={0.2} position={[0, -0.1, 0.27]} scale={[1.1, 0.8, 1]} color={palette.white} />
        <Sphere r={0.075} position={[0, -0.02, 0.46]} scale={[1.3, 0.9, 1]} color={palette.ink} />
        {/* mouth + tongue */}
        <Box size={[0.12, 0.03, 0.04]} position={[0, -0.2, 0.43]} color={palette.ink} radius={0.012} />
        <Sphere r={0.065} position={[0.02, -0.25 + wave(t, 1.6, 0.01), 0.42]} scale={[1, 1.4, 0.5]} color={palette.pink} />
        {/* eyes */}
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.14, 0.08, 0.3]}>
            <Sphere r={0.065} scale={[1, Math.abs(Math.sin(t * 0.9)) < 0.05 ? 0.15 : 1, 0.6]} color={palette.ink} />
            <Sphere r={0.02} position={[0.02, 0.025, 0.035]} color={palette.white} />
          </group>
        ))}
        {/* eyebrow patch */}
        <Sphere r={0.12} position={[0.15, 0.13, 0.24]} scale={[1, 0.8, 0.4]} color={DARK} />
        {/* floppy ears */}
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.3, 0.12, -0.02]} rotation={[0, 0, s * (0.35 + wave(t, 1.1, 0.06, s))]}>
            <Sphere r={0.2} position={[s * 0.04, -0.17, 0]} scale={[0.5, 1.2, 0.8]} color={DARK} />
          </group>
        ))}
      </group>
    </group>
  );
}
