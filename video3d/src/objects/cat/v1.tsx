import React from 'react';
import {Box, Capsule, Cone, Cyl, Glow, ObjectMeta, ObjectProps, palette, Shadow, Sphere, wave} from '../../kit';

export const meta: ObjectMeta = {
  name: 'cat',
  kind: 'prop',
  description: 'Cute sitting calico cat (orange, white, dark patches), big eyes that blink, swishing tail, red collar with gold bell — lucky-cat feel',
};

const ORANGE = '#f29a3a';
const DARK = '#3b2a22';

export default function Cat({t, accent}: ObjectProps) {
  const collar = accent ?? palette.red;
  const swish = wave(t, 0.6, 0.5);
  const blink = (t % 3.2) > 3.05 ? 0.12 : 1;
  const breathe = 1 + wave(t, 0.7, 0.015);
  const paw = Math.max(0, wave(t, 0.5, 1)) * 0.35;
  const tilt = wave(t, 0.3, 0.08);
  return (
    <group rotation={[0, 0.25, 0]} scale={1.3}>
      <Shadow r={0.7} />
      {/* body */}
      <group scale={[1, breathe, 1]}>
        <Sphere r={0.42} position={[0, 0.45, -0.05]} scale={[1, 1.05, 0.95]} color={palette.white} />
        <Sphere r={0.3} position={[0.15, 0.6, -0.15]} scale={[1, 1, 1]} color={ORANGE} />
        <Sphere r={0.22} position={[-0.22, 0.4, -0.2]} color={DARK} />
        <Sphere r={0.25} position={[0, 0.5, 0.18]} scale={[1, 1.2, 0.6]} color={palette.white} />
      </group>
      {/* haunches & feet */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Sphere r={0.22} position={[s * 0.3, 0.2, -0.05]} scale={[0.8, 0.9, 1.2]} color={s < 0 ? ORANGE : palette.white} />
          <Sphere r={0.1} position={[s * 0.36, 0.06, 0.18]} scale={[1, 0.6, 1.4]} color={palette.white} />
        </group>
      ))}
      {/* front paws (right one waving like a lucky cat) */}
      <Capsule r={0.075} h={0.3} position={[-0.13, 0.22, 0.28]} color={palette.white} />
      <Sphere r={0.09} position={[-0.13, 0.06, 0.33]} scale={[1, 0.6, 1.2]} color={palette.white} />
      <group position={[0.15, 0.4, 0.26]} rotation={[-paw, 0, -paw * 0.5]}>
        <Capsule r={0.075} h={0.3} position={[0, -0.18, 0]} color={palette.white} />
        <Sphere r={0.09} position={[0, -0.34, 0.03]} scale={[1, 0.7, 1.1]} color={palette.white} />
      </group>
      {/* tail */}
      <group position={[0.25, 0.12, -0.38]} rotation={[0, 0, -0.3 + swish * 0.4]}>
        <group rotation={[-0.4, 0, 0]}>
          <Capsule r={0.065} h={0.45} position={[0.05, 0.28, 0]} rotation={[0, 0, -0.2]} color={ORANGE} />
          <Sphere r={0.075} position={[0.11, 0.56, 0]} color={DARK} />
        </group>
      </group>
      {/* collar + bell */}
      <Cyl r={0.24} h={0.06} position={[0, 0.86, 0.03]} rotation={[0.2, 0, 0]} color={collar} />
      <Sphere r={0.06} position={[0, 0.8, 0.27]} color={palette.yellow} metal />
      <Glow r={0.05} position={[0, 0.8, 0.31]} color={palette.yellow} intensity={0.3 + 0.3 * wave(t, 1, 1)} />
      {/* head */}
      <group position={[0, 1.12, 0.05]} rotation={[0, 0, tilt]}>
        <Sphere r={0.34} scale={[1.12, 0.95, 0.95]} color={palette.white} />
        <Sphere r={0.24} position={[-0.17, 0.12, 0.05]} scale={[1, 0.9, 1]} color={ORANGE} />
        <Sphere r={0.2} position={[0.2, 0.15, 0.0]} color={DARK} />
        {/* ears */}
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.22, 0.27, -0.02]} rotation={[0, 0, -s * 0.35 + (s > 0 ? wave(t, 0.9, 0.05) : 0)]}>
            <Cone r={0.12} h={0.22} sides={4} color={s < 0 ? ORANGE : DARK} />
            <Cone r={0.065} h={0.13} sides={4} position={[0, -0.02, 0.05]} color={palette.pink} />
          </group>
        ))}
        {/* eyes */}
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.13, 0.03, 0.29]}>
            <Sphere r={0.075} scale={[0.9, blink, 0.5]} color={'#5fbf3a'} />
            <Sphere r={0.045} position={[0, 0, 0.02]} scale={[0.55, blink, 0.5]} color={palette.ink} />
            {blink > 0.5 && <Sphere r={0.018} position={[0.02, 0.03, 0.045]} color={palette.white} />}
          </group>
        ))}
        {/* nose, mouth, whiskers */}
        <Sphere r={0.035} position={[0, -0.06, 0.33]} scale={[1.3, 0.8, 0.8]} color={palette.pink} />
        <Box size={[0.1, 0.018, 0.02]} position={[0, -0.12, 0.32]} color={DARK} radius={0.008} />
        {[-1, 1].map((s) =>
          [0, 1].map((k) => (
            <Box key={`${s}${k}`} size={[0.2, 0.01, 0.01]} position={[s * 0.24, -0.08 - k * 0.04, 0.27]} rotation={[0, 0, s * (k ? -0.15 : 0.12)]} color={DARK} radius={0} />
          )),
        )}
      </group>
    </group>
  );
}
