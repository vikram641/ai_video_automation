import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Box, Cone, Cyl, Floor, Lights, ObjectMeta, ObjectProps, palette, Sky, Sphere, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'beach', kind: 'set', description: 'Sunny tropical beach: warm sand, turquoise sea with a gently moving waterline, palm trees, striped umbrella'};

/** low-poly sea surface (faceted), starting at the shore z0 and running away from camera */
const Sea = ({t, z0}: {t: number; z0: number}) => {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(50, 30, 40, 24);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, Math.sin(x * 0.7 + t * 1.3) * 0.06 + Math.sin(z * 1.1 + x * 0.3 + t * 1.8) * 0.06);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return (
    <mesh geometry={geo} position={[0, 0.05, z0 - 15]}>
      <meshStandardMaterial color={'#27c2c9'} flatShading roughness={0.35} />
    </mesh>
  );
};

const Palm = ({p, lean = 0.3, s = 1}: {p: [number, number, number]; lean?: number; s?: number}) => {
  const segs = 6;
  const top: [number, number, number] = [Math.sin(lean) * segs * 0.55 * 0.6, segs * 0.55, 0];
  return (
    <group position={p} scale={s}>
      {Array.from({length: segs}).map((_, i) => {
        const f = i / segs;
        return (
          <Cyl key={i} rTop={0.13 - f * 0.04} rBottom={0.17 - f * 0.04} h={0.6} sides={8}
            position={[Math.sin(lean) * i * 0.55 * 0.6 * (0.5 + f), 0.3 + i * 0.55, 0]} rotation={[0, 0, -lean * (0.4 + f)]}
            color={i % 2 ? '#a9784a' : '#c08d5c'} />
        );
      })}
      {Array.from({length: 6}).map((_, i) => (
        <group key={i} position={top} rotation={[0, (i * Math.PI) / 3, 0]}>
          <Sphere r={0.5} position={[0.75, -0.2, 0]} rotation={[0, 0, -0.45]} scale={[1.7, 0.12, 0.45]} color={i % 2 ? palette.green : '#2f9e46'} />
        </group>
      ))}
      <Sphere r={0.13} position={[top[0] + 0.1, top[1] - 0.2, 0.12]} color={palette.brown} />
      <Sphere r={0.13} position={[top[0] - 0.1, top[1] - 0.22, -0.05]} color={palette.brown} />
    </group>
  );
};

export default function Beach({t, accent}: ObjectProps) {
  const a = accent ?? palette.orange;
  const shore = -3.2 + wave(t, 0.18, 0.18);
  return (
    <group>
      <Sky top={'#3aa0ff'} bottom={'#c9f0ff'} />
      <Lights mood="day" t={t} />
      <Floor color={'#f3d9a0'} />
      <Sea t={t} z0={shore} />
      {/* wet sand + foam line */}
      <Box size={[50, 0.02, 0.9]} position={[0, 0.012, shore + 0.3]} color={'#d9bb7e'} radius={0} />
      <Box size={[50, 0.06, 0.18]} position={[0, 0.06, shore]} color={palette.white} radius={0.02} />
      {/* sun */}
      <Sphere r={1.3} position={[-3.5, 7.5, -24]} color={'#fff1a8'} emissive={palette.yellow} emissiveIntensity={1} />
      {/* distant island */}
      <Sphere r={3} position={[5, -1.8, -22]} scale={[1.6, 1, 1]} color={'#3fa05a'} />
      {/* sailboat on the horizon */}
      <group position={[-2 + t * 0.05, 0.1 + wave(t, 0.4, 0.05), -12]}>
        <Box size={[1.1, 0.3, 0.4]} color={palette.white} radius={0.1} />
        <Cone r={0.45} h={1.2} sides={3} position={[0.05, 0.8, 0]} color={a} />
      </group>
      {/* palms */}
      <Palm p={[-3.2, 0, -2.6]} lean={0.35} />
      <Palm p={[3.4, 0, -3.6]} lean={-0.3} s={1.15} />
      {/* umbrella + towel */}
      <group position={[2.6, 0, -1.6]} rotation={[0.1, 0, -0.12]}>
        <Cyl r={0.04} h={2.2} position={[0, 1.1, 0]} color={palette.white} />
        {Array.from({length: 8}).map((_, i) => (
          <mesh key={i} position={[0, 2.25, 0]}>
            <coneGeometry args={[1.15, 0.5, 3, 1, false, (i * Math.PI) / 4, Math.PI / 4]} />
            <meshStandardMaterial color={i % 2 ? palette.white : palette.red} roughness={0.55} side={THREE.DoubleSide} />
          </mesh>
        ))}
        <Sphere r={0.07} position={[0, 2.52, 0]} color={palette.white} />
      </group>
      <Box size={[0.9, 0.03, 1.6]} position={[-2.6, 0.02, -1.0]} rotation={[0, 0.2, 0]} color={palette.teal} radius={0.01} />
      <Box size={[0.9, 0.035, 0.3]} position={[-2.6, 0.025, -1.0]} rotation={[0, 0.2, 0]} color={palette.yellow} radius={0.01} />
      {/* beach ball */}
      <group position={[2.4, 0.3, 0.2]} rotation={[0.4, t * 0.6, 0.3]}>
        <Sphere r={0.3} color={palette.white} />
        <Sphere r={0.302} scale={[0.35, 1, 1]} color={palette.red} />
        <Sphere r={0.302} scale={[1, 1, 0.35]} color={palette.blue} />
      </group>
      {/* shells / starfish */}
      <Cone r={0.12} h={0.04} sides={5} position={[-1.4, 0.02, 2.2]} color={palette.orange} />
      <Sphere r={0.08} position={[1.6, 0.02, 1.6]} scale={[1, 0.4, 1]} color={palette.pink} />
    </group>
  );
}
