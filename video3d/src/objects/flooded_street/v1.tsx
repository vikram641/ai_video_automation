import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Box, Cone, Cyl, Lights, ObjectMeta, ObjectProps, palette, Particles, Sky, Sphere, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'flooded_street', kind: 'set', description: 'Flooded neighbourhood: houses half under muddy brown water, floating debris, heavy rain, grey storm sky'};

const WL = 0.15; // water level

const Water = ({t}: {t: number}) => {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(60, 40, 60, 40);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, Math.sin(x * 1.4 + t * 1.1) * 0.06 + Math.sin(z * 1.9 - x * 0.6 + t * 1.7) * 0.06);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return (
    <mesh geometry={geo} position={[0, WL, -10]}>
      <meshStandardMaterial color={'#a07a48'} flatShading roughness={0.6} metalness={0} />
    </mesh>
  );
};

const HOUSES = [
  {x: -3.6, z: -5.6, w: 2.6, h: 2.6, c: '#d9c7a0', roof: '#6a4a3a', sink: 1.5},
  {x: 0.2, z: -6.4, w: 3.0, h: 3.0, c: '#a9c2d9', roof: palette.navy, sink: 1.75},
  {x: 3.9, z: -5.2, w: 2.4, h: 2.5, c: '#e6b9a0', roof: '#7a2a2e', sink: 1.45},
];

export default function FloodedStreet({t}: ObjectProps) {
  return (
    <group>
      <Sky top={'#4a5363'} bottom={'#9aa3b0'} />
      <Lights mood="studio" t={t} />
      <Water t={t} />
      {/* houses (bases hidden below the water) */}
      {HOUSES.map((h, i) => (
        <group key={i} position={[h.x, WL - h.sink, h.z]}>
          <Box size={[h.w, h.h, 2.2]} position={[0, h.h / 2, 0]} color={h.c} radius={0.05} />
          <Cone r={h.w * 0.78} h={1.3} sides={4} position={[0, h.h + 0.65, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1, 1, 0.72]} color={h.roof} />
          {[-1, 1].map((s) => (
            <group key={s} position={[s * h.w * 0.27, h.h - 0.7, 1.11]}>
              <Box size={[0.6, 0.55, 0.06]} color={'#ffe9a8'} emissive={palette.yellow} emissiveIntensity={0.3} radius={0.02} />
              <Box size={[0.04, 0.55, 0.08]} color={palette.white} radius={0} />
            </group>
          ))}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, h.sink + 0.03, 0]} scale={[h.w * 0.62, 1.35, 1]}>
            <ringGeometry args={[0.9, 1.05, 32]} />
            <meshBasicMaterial color={'#e0cfae'} transparent opacity={0.7} depthWrite={false} />
          </mesh>
          {/* door top peeking over water */}
          <Box size={[0.6, 1.4, 0.06]} position={[0, 0.9, 1.12]} color={palette.brown} radius={0.03} />
        </group>
      ))}
      {/* mailbox + stop sign + tree poking out of the water */}
      <group position={[-2.4, 0, -2.8]}>
        <Cyl r={0.04} h={1.6} position={[0, 0.8, 0]} color={palette.gray} />
        <Cyl r={0.3} h={0.06} sides={8} position={[0, 1.7, 0.02]} rotation={[Math.PI / 2, 0, Math.PI / 8]} color={palette.red} />
      </group>
      <group position={[2.6, 0, -3.2]}>
        <Cyl r={0.12} h={1.4} position={[0, 0.7, 0]} color={palette.brown} />
        <Sphere r={0.8} position={[0, 1.8, 0]} color={'#4f8a3e'} />
      </group>
      {/* half-sunk car */}
      <group position={[-1.2, WL - 0.55, -3.8]} rotation={[0.05, 0.4, 0.06]}>
        <Box size={[1.8, 0.5, 0.9]} position={[0, 0.5, 0]} color={palette.red} radius={0.15} />
        <Box size={[1.0, 0.42, 0.85]} position={[-0.1, 0.9, 0]} color={palette.red} radius={0.15} />
        <Box size={[0.88, 0.32, 0.87]} position={[-0.1, 0.92, 0]} color={palette.sky} radius={0.1} opacity={0.85} />
      </group>
      {/* floating debris (bobbing) */}
      {[
        [-2.8, -1.4, 0], [2.7, -0.6, 1], [3.2, -2.4, 2], [-3.4, -3.2, 3], [1.4, -4.4, 4],
      ].map(([x, z, k]) => {
        const bob = wave(t, 0.35, 0.05, k * 1.3);
        const drift = wave(t, 0.05, 0.25, k);
        const rot = k * 0.9 + t * 0.1 * (k % 2 ? 1 : -1);
        return (
          <group key={k} position={[x + drift, WL + 0.04 + bob, z]} rotation={[wave(t, 0.4, 0.08, k), rot, 0]}>
            {k === 0 && <Box size={[1.0, 0.08, 0.2]} color={palette.wood} radius={0.02} />}
            {k === 1 && <Cyl r={0.25} h={0.55} rotation={[0, 0, Math.PI / 2]} color={palette.blue} />}
            {k === 2 && <Box size={[0.5, 0.35, 0.5]} color={'#c9a46a'} radius={0.03} />}
            {k === 3 && <Box size={[1.2, 0.08, 0.25]} color={'#9a6a43'} radius={0.02} />}
            {k === 4 && <group rotation={[Math.PI / 2, 0, 0]}><Cyl r={0.28} h={0.14} color={palette.ink} /></group>}
          </group>
        );
      })}
      {/* light glints on the water surface */}
      {Array.from({length: 8}).map((_, i) => (
        <Box key={i} size={[0.9 + (i % 3) * 0.4, 0.01, 0.06]} position={[(((i * 53) % 11) - 5) * 0.9 + wave(t, 0.1, 0.2, i), WL + 0.07, -0.5 - ((i * 29) % 7) * 0.9]} color={'#d9c7a0'} opacity={0.7} radius={0} />
      ))}
      {/* rain */}
      <group position={[0, 0, -1]}>
        <Particles t={t} count={320} area={[12, 9, 10]} color={'#c8d6e8'} size={0.05} fall={6} seed={7} />
      </group>
      {/* rain ripples */}
      {Array.from({length: 6}).map((_, i) => {
        const ph = (t * 0.9 + i * 0.37) % 1;
        return (
          <mesh key={i} position={[(((i * 47) % 9) - 4) * 0.8, WL + 0.08, -1.5 - ((i * 31) % 5) * 0.8]} rotation={[-Math.PI / 2, 0, 0]} scale={0.1 + ph * 0.4}>
            <ringGeometry args={[0.8, 1, 20]} />
            <meshBasicMaterial color={'#d9c9a8'} transparent opacity={0.6 * (1 - ph)} depthWrite={false} />
          </mesh>
        );
      })}
      {/* storm clouds */}
      {Array.from({length: 6}).map((_, i) => (
        <Sphere key={i} r={2 + (i % 3) * 0.6} position={[-7 + i * 2.8 + wave(t, 0.03, 0.4, i), 8.5 + (i % 2) * 0.8, -16]} scale={[1.4, 0.6, 1]} color={i % 2 ? '#757e8c' : '#868f9c'} />
      ))}
    </group>
  );
}
