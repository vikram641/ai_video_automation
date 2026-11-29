import React from 'react';
import * as THREE from 'three';
import {Box, Cyl, ObjectMeta, ObjectProps, palette, Shadow, Sphere, Torus, V3, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'sports_ball_set', kind: 'prop', description: 'Group of sports balls: orange basketball with black seams, brown American football with white laces, black-and-white soccer ball, baseball with red stitches and a wooden bat leaning beside them'};

// 12 icosahedron directions → soccer pentagon patches
const ICO: V3[] = (() => {
  const p = (1 + Math.sqrt(5)) / 2;
  const raw: V3[] = [[-1, p, 0], [1, p, 0], [-1, -p, 0], [1, -p, 0], [0, -1, p], [0, 1, p], [0, -1, -p], [0, 1, -p], [p, 0, -1], [p, 0, 1], [-p, 0, -1], [-p, 0, 1]];
  return raw.map((v) => {
    const l = Math.hypot(...v);
    return [v[0] / l, v[1] / l, v[2] / l] as V3;
  });
})();

const patchRot = (d: V3): V3 => {
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d)));
  return [e.x, e.y, e.z];
};

const SoccerBall: React.FC<{r: number; position: V3; rotation?: V3}> = ({r, position, rotation}) => (
  <group position={position} rotation={rotation}>
    <Sphere r={r} color={palette.white} />
    {ICO.map((d, i) => (
      <Cyl key={i} r={r * 0.33} h={r * 0.1} sides={5} position={[d[0] * r * 0.97, d[1] * r * 0.97, d[2] * r * 0.97]} rotation={patchRot(d)} color={palette.ink} />
    ))}
  </group>
);

const Basketball: React.FC<{r: number; position: V3; rotation?: V3}> = ({r, position, rotation}) => (
  <group position={position} rotation={rotation}>
    <Sphere r={r} color={'#e8742a'} />
    <Torus r={r * 1.003} tube={0.014} color={palette.ink} />
    <Torus r={r * 1.003} tube={0.014} rotation={[0, Math.PI / 2, 0]} color={palette.ink} />
    <Torus r={r * 0.72} tube={0.014} position={[r * 0.69, 0, 0]} rotation={[0, Math.PI / 2, 0]} color={palette.ink} />
    <Torus r={r * 0.72} tube={0.014} position={[-r * 0.69, 0, 0]} rotation={[0, Math.PI / 2, 0]} color={palette.ink} />
  </group>
);

const Football: React.FC<{position: V3; rotation?: V3}> = ({position, rotation}) => (
  <group position={position} rotation={rotation}>
    <Sphere r={0.2} scale={[1, 1, 1.75]} color={'#8a4a24'} />
    {[-1, 1].map((s) => (
      <Torus key={s} r={0.15} tube={0.014} position={[0, 0, s * 0.24]} scale={[1, 1, 1]} color={palette.white} />
    ))}
    {/* laces */}
    <Box size={[0.025, 0.02, 0.2]} position={[0, 0.2, 0]} color={palette.white} radius={0.008} />
    {[-0.07, -0.025, 0.025, 0.07].map((z) => (
      <Box key={z} size={[0.08, 0.02, 0.018]} position={[0, 0.198, z]} color={palette.white} radius={0.006} />
    ))}
  </group>
);

const Baseball: React.FC<{position: V3}> = ({position}) => (
  <group position={position} rotation={[0.4, 0.6, 0.3]}>
    <Sphere r={0.12} color={'#f7f3ea'} />
    <Torus r={0.085} tube={0.008} position={[0.045, 0, 0]} rotation={[0, Math.PI / 2, 0]} color={palette.red} />
    <Torus r={0.085} tube={0.008} position={[-0.045, 0, 0]} rotation={[0, Math.PI / 2, 0]} color={palette.red} />
  </group>
);

export default function SportsBallSet({t, accent}: ObjectProps) {
  const a = accent ?? palette.blue;
  const bounce = Math.abs(Math.sin(t * Math.PI * 1.2)) * 0.35;
  return (
    <group scale={1.3}>
      <Shadow r={0.85} />
      {/* low wooden crate the balls sit on/around */}
      <Box size={[0.95, 0.32, 0.6]} position={[-0.05, 0.16, -0.2]} color={palette.wood} radius={0.04} />
      <Box size={[0.97, 0.06, 0.62]} position={[-0.05, 0.12, -0.2]} color={'#8a5a3b'} radius={0.02} />
      <Box size={[0.6, 0.12, 0.02]} position={[-0.05, 0.2, 0.105]} color={a} radius={0.02} />

      {/* basketball on the crate, gently bouncing */}
      <Basketball r={0.3} position={[-0.25, 0.62 + bounce * 0.3, -0.25]} rotation={[t * 1.5, 0.3, 0.2]} />
      {/* soccer ball on the ground front-left */}
      <SoccerBall r={0.27} position={[-0.42, 0.27, 0.42]} rotation={[0.3, wave(t, 0.2, 0.4), 0.2]} />
      {/* football lying on the crate */}
      <Football position={[0.22, 0.52, -0.15]} rotation={[0, 0.8, 0.15]} />
      {/* baseball + bat */}
      <Baseball position={[0.25, 0.12, 0.45]} />
      <group position={[0.62, 0, 0.0]} rotation={[0.1, 0, -0.32]}>
        <Cyl rTop={0.075} rBottom={0.03} h={1.15} position={[0, 0.58, 0]} color={'#d8a868'} />
        <Sphere r={0.075} position={[0, 1.155, 0]} scale={[1, 0.5, 1]} color={'#d8a868'} />
        <Cyl r={0.045} h={0.04} position={[0, 0.01, 0]} color={'#b07a4f'} />
        <Cyl r={0.033} h={0.18} position={[0, 0.12, 0]} color={palette.ink} />
      </group>
    </group>
  );
}
