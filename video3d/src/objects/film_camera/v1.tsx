import React from 'react';
import {Box, Cyl, Glow, ObjectMeta, ObjectProps, palette, Shadow, Sphere, Stick, Torus, V3} from '../../kit';

export const meta: ObjectMeta = {name: 'film_camera', kind: 'prop', description: 'Classic movie camera on a wooden tripod: boxy body with two spinning film reels on top, long lens with matte box, hand crank and blinking red REC light'};

const BODY = '#2a2f3e';

/** film reel: disc with 5 holes, axis along x, spinning */
const Reel: React.FC<{position: V3; spin: number}> = ({position, spin}) => (
  <group position={position} rotation={[spin, 0, 0]}>
    <Cyl r={0.36} h={0.07} rotation={[0, 0, Math.PI / 2]} color={palette.steel} metal />
    <Torus r={0.36} tube={0.025} rotation={[0, Math.PI / 2, 0]} color={palette.gray} metal />
    {[0, 1, 2, 3, 4].map((k) => {
      const ang = (k / 5) * Math.PI * 2;
      return <Cyl key={k} r={0.085} h={0.08} position={[0, Math.cos(ang) * 0.2, Math.sin(ang) * 0.2]} rotation={[0, 0, Math.PI / 2]} color={palette.ink} />;
    })}
    <Cyl r={0.06} h={0.1} rotation={[0, 0, Math.PI / 2]} color={palette.dark} />
  </group>
);

export default function FilmCamera({t, accent}: ObjectProps) {
  const a = accent ?? palette.red;
  const rec = Math.sin(t * Math.PI * 2) > 0 ? 1 : 0.15;
  const spin = -t * 3;
  const top: V3 = [0, 1.25, 0];
  return (
    <group rotation={[0, -0.9, 0]}>
      <Shadow r={0.8} />
      {/* tripod */}
      {[0, 1, 2].map((i) => {
        const ang = (i / 3) * Math.PI * 2 + 0.3;
        return <Stick key={i} from={top} to={[Math.cos(ang) * 0.65, 0.02, Math.sin(ang) * 0.65]} r={0.045} color={palette.wood} />;
      })}
      {[0, 1, 2].map((i) => {
        const ang = (i / 3) * Math.PI * 2 + 0.3;
        return <Box key={i} size={[0.1, 0.06, 0.1]} position={[Math.cos(ang) * 0.65, 0.03, Math.sin(ang) * 0.65]} color={palette.ink} radius={0.02} />;
      })}
      <Cyl r={0.2} h={0.12} position={[0, 1.27, 0]} color={palette.dark} metal />

      {/* camera body (lens points +z) */}
      <group position={[0, 1.62, 0]}>
        <Box size={[0.5, 0.58, 0.85]} color={BODY} radius={0.07} />
        <Box size={[0.52, 0.08, 0.87]} position={[0, -0.18, 0]} color={palette.wood} radius={0.03} />
        {/* lens + matte box */}
        <Cyl r={0.16} h={0.36} position={[0, 0.02, 0.58]} rotation={[Math.PI / 2, 0, 0]} color={palette.ink} />
        <Cyl r={0.19} h={0.06} position={[0, 0.02, 0.74]} rotation={[Math.PI / 2, 0, 0]} color={palette.gray} metal />
        <Cyl r={0.12} h={0.02} position={[0, 0.02, 0.775]} rotation={[Math.PI / 2, 0, 0]} color={'#4a7ac9'} emissive={'#2a4a99'} emissiveIntensity={0.4} metal />
        {[
          [0, 0.24, 0.85, [0.5, 0.03, 0.2]],
          [0, -0.2, 0.85, [0.5, 0.03, 0.2]],
        ].map(([x, y, z, s], i) => (
          <Box key={i} size={s as V3} position={[x as number, y as number, z as number]} color={palette.ink} radius={0.01} />
        ))}
        {/* viewfinder on the left side */}
        <Cyl r={0.06} h={0.42} position={[-0.3, 0.12, -0.2]} rotation={[Math.PI / 2, 0, 0]} color={palette.dark} />
        <Cyl r={0.085} h={0.06} position={[-0.3, 0.12, -0.43]} rotation={[Math.PI / 2, 0, 0]} color={palette.ink} />
        {/* hand crank on the right side */}
        <group position={[0.27, -0.02, 0]} rotation={[spin * 0.5, 0, 0]}>
          <Cyl r={0.06} h={0.05} rotation={[0, 0, Math.PI / 2]} color={palette.steel} metal />
          <Box size={[0.04, 0.24, 0.04]} position={[0.04, 0.11, 0]} color={palette.steel} radius={0.015} />
          <Cyl r={0.03} h={0.12} position={[0.1, 0.22, 0]} rotation={[0, 0, Math.PI / 2]} color={palette.wood} />
        </group>
        {/* REC light */}
        <Sphere r={0.05} position={[0.14, 0.22, 0.43]} color={a} emissive={a} emissiveIntensity={rec * 2.5} />
        {rec > 0.5 && <Glow r={0.16} position={[0.14, 0.22, 0.45]} color={a} intensity={0.7} />}
        {/* film reels (mickey-mouse style) */}
        <Reel position={[0, 0.62, 0.22]} spin={spin} />
        <Reel position={[0, 0.62, -0.42]} spin={spin} />
        <Box size={[0.12, 0.12, 0.6]} position={[0, 0.32, -0.08]} color={BODY} radius={0.03} />
        {/* film strip loop between reels */}
        <Stick from={[0.0, 0.32, 0.38]} to={[0.0, 0.62, 0.58]} r={0.012} color={'#3a2a1a'} />
        <Stick from={[0.0, 0.32, -0.6]} to={[0.0, 0.62, -0.78]} r={0.012} color={'#3a2a1a'} />
      </group>
    </group>
  );
}
