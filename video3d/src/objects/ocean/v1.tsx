import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Box, Cone, Lights, ObjectMeta, ObjectProps, palette, Sky, Sphere, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'ocean', kind: 'set', description: 'Open sea: animated low-poly blue waves to the horizon, foam caps, puffy clouds and seagulls (for ships, whales, storms)'};

const H = (x: number, z: number, t: number) => {
  // calmer in the character zone near the camera, bigger swell far away
  const calm = Math.min(1, Math.max(0.25, (2 - z) / 6));
  return (Math.sin(x * 0.55 + t * 1.2) * 0.22 + Math.sin(z * 0.7 + x * 0.25 + t * 1.6) * 0.18 + Math.sin(x * 1.3 - z * 0.9 + t * 2.2) * 0.07) * calm;
};

const Waves = ({t}: {t: number}) => {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(80, 60, 56, 40);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i) - 20;
    pos.setY(i, H(x, z, t));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return (
    <mesh geometry={geo} position={[0, 0, -20]}>
      <meshStandardMaterial color={'#1f86d8'} flatShading roughness={0.3} metalness={0.05} />
    </mesh>
  );
};

const Cloud = ({p, s = 1}: {p: [number, number, number]; s?: number}) => (
  <group position={p} scale={s}>
    <Sphere r={0.8} color={palette.white} />
    <Sphere r={0.6} position={[0.9, -0.15, 0]} color={palette.white} />
    <Sphere r={0.55} position={[-0.85, -0.2, 0]} color={palette.white} />
  </group>
);

const Gull = ({p, t, ph}: {p: [number, number, number]; t: number; ph: number}) => {
  const f = wave(t, 1.6, 0.5, ph);
  return (
    <group position={[p[0] + wave(t, 0.08, 1, ph), p[1] + wave(t, 0.3, 0.2, ph), p[2]]}>
      <Box size={[0.6, 0.05, 0.12]} position={[-0.28, 0, 0]} rotation={[0, 0, -f]} color={palette.white} radius={0.02} />
      <Box size={[0.6, 0.05, 0.12]} position={[0.28, 0, 0]} rotation={[0, 0, f]} color={palette.white} radius={0.02} />
      <Sphere r={0.08} color={palette.white} scale={[1, 0.8, 1.6]} />
    </group>
  );
};

export default function Ocean({t}: ObjectProps) {
  const foam = Array.from({length: 14}).map((_, i) => {
    const x = (((i * 37) % 13) - 6) * 0.9;
    const z = -3 - ((i * 53) % 11) * 1.1;
    return [x, z] as [number, number];
  });
  return (
    <group>
      <Sky top={'#2f8cff'} bottom={'#d6f0ff'} />
      <Lights mood="day" t={t} />
      <Waves t={t} />
      {/* foam caps riding the swell */}
      {foam.map(([x, z], i) => (
        <Sphere key={i} r={0.22} position={[x, H(x, z, t) + 0.05, z]} scale={[1.6, 0.35, 0.9]} color={palette.white} opacity={0.85} />
      ))}
      {/* horizon haze */}
      <Box size={[200, 0.6, 0.1]} position={[0, 0.2, -49]} color={'#bfe4ff'} radius={0} />
      {/* sun + clouds */}
      <Sphere r={1.6} position={[5, 10, -40]} color={'#fff3b0'} emissive={palette.yellow} emissiveIntensity={1} />
      <Cloud p={[-4 + wave(t, 0.03, 0.5), 7.5, -20]} s={1.5} />
      <Cloud p={[3.5 + wave(t, 0.03, 0.5, 1), 9.5, -26]} s={1.8} />
      <Cloud p={[-9, 5, -34]} s={2} />
      {/* distant buoy + far sail for scale */}
      <group position={[2.8, H(2.8, -6, t), -6]} rotation={[wave(t, 0.5, 0.12), 0, wave(t, 0.4, 0.1)]}>
        <Cone r={0.3} h={0.8} position={[0, 0.3, 0]} color={palette.red} />
        <Box size={[0.5, 0.12, 0.5]} position={[0, 0.0, 0]} color={palette.white} radius={0.05} />
      </group>
      <group position={[-5, 0.2, -24]}>
        <Box size={[1.4, 0.3, 0.5]} color={palette.white} radius={0.1} />
        <Cone r={0.5} h={1.4} sides={3} position={[0, 0.9, 0]} color={palette.offWhite} />
      </group>
      <Gull p={[-1.5, 5.8, -5]} t={t} ph={0} />
      <Gull p={[1.2, 6.4, -7]} t={t} ph={2} />
    </group>
  );
}
