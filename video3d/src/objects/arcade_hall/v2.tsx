import React from 'react';
import * as THREE from 'three';
import {Box, Cyl, Glow, Lights, ObjectMeta, ObjectProps, rand, Screen, Sphere, Stick, Torus} from '../../kit';

export const meta: ObjectMeta = {
  name: 'arcade_hall',
  kind: 'set',
  description: 'Glitzy casino floor in red and gold: clusters of blinking slot machines, green card table with chips, crystal chandeliers, gold columns and a JACKPOT sign',
};

const GOLD = '#e8b23a';
const SLOT_COLS = ['#ff3d5a', '#ffd23f', '#3df2ff', '#b46bff', '#5cffa0'];

let carpet: THREE.CanvasTexture | null = null;
const getCarpet = () => {
  if (carpet) return carpet;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#5a0a14';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#c8902a';
  g.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.arc(i % 2 ? 128 : 0, i < 2 ? 0 : 128, 54, 0, Math.PI * 2);
    g.stroke();
  }
  g.beginPath();
  g.arc(64, 64, 26, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#1a0408';
  g.beginPath();
  g.arc(64, 64, 10, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffcf5a';
  g.fillRect(62, 30, 4, 4);
  g.fillRect(62, 94, 4, 4);
  g.fillRect(30, 62, 4, 4);
  g.fillRect(94, 62, 4, 4);
  carpet = new THREE.CanvasTexture(c);
  carpet.colorSpace = THREE.SRGBColorSpace;
  carpet.wrapS = carpet.wrapT = THREE.RepeatWrapping;
  carpet.repeat.set(10, 18);
  carpet.anisotropy = 8;
  return carpet;
};

let poolTex: THREE.CanvasTexture | null = null;
const getPool = () => {
  if (poolTex) return poolTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.4, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  poolTex = new THREE.CanvasTexture(c);
  return poolTex;
};
const Pool: React.FC<{p: [number, number, number]; w: number; l: number; color: string; o?: number}> = ({p, w, l, color, o = 0.5}) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={p}>
    <planeGeometry args={[w, l]} />
    <meshBasicMaterial map={getPool()} color={color} transparent opacity={o} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
  </mesh>
);

const Cluster: React.FC<{t: number; seed: number; position: [number, number, number]; n?: number}> = ({t, seed, position, n = 5}) => (
  <group position={position}>
    <Cyl r={0.3} h={3.4} position={[0, 1.7, 0]} color={'#2a060c'} />
    <Cyl r={0.6} h={0.35} sides={8} position={[0, 3.45, 0]} color={GOLD} emissive={'#ffb020'} emissiveIntensity={0.6 + 0.4 * Math.max(0, Math.sin(t * 4 + seed))} metal />
    {Array.from({length: n}).map((_, k) => {
      const ang = (k / n) * Math.PI * 2 + seed;
      const col = SLOT_COLS[Math.floor(rand(seed * 13 + k) * SLOT_COLS.length)];
      const on = Math.sin(t * (3 + rand(seed + k) * 4) + k * 1.7) > -0.3;
      return (
        <group key={k} position={[Math.sin(ang) * 1.0, 0, Math.cos(ang) * 1.0]} rotation={[0, ang, 0]}>
          <Box size={[0.8, 1.0, 0.72]} position={[0, 0.5, 0]} color={'#4a0810'} radius={0.06} />
          <Box size={[0.8, 1.15, 0.5]} position={[0, 1.57, -0.08]} color={'#9a1424'} radius={0.06} />
          <Box size={[0.62, 0.72, 0.05]} position={[0, 1.58, 0.18]} color={'#0a0a12'} emissive={col} emissiveIntensity={on ? 1.5 : 0.8} radius={0.02} />
          <Box size={[0.84, 0.42, 0.12]} position={[0, 2.38, 0.0]} color={k % 2 ? '#ffd060' : '#ff4a5a'} emissive={k % 2 ? '#ffb020' : '#ff2040'} emissiveIntensity={on ? 1.6 : 0.7} radius={0.08} />
        </group>
      );
    })}
  </group>
);

const Chandelier: React.FC<{t: number; position: [number, number, number]; r?: number}> = ({t, position, r = 1.1}) => (
  <group position={position}>
    <Stick from={[0, 0, 0]} to={[0, 1.6, 0]} r={0.025} color={GOLD} />
    <Torus r={r} tube={0.06} rotation={[Math.PI / 2, 0, 0]} color={GOLD} metal />
    <Torus r={r * 0.55} tube={0.05} position={[0, -0.45, 0]} rotation={[Math.PI / 2, 0, 0]} color={GOLD} metal />
    <Sphere r={0.28} position={[0, -0.25, 0]} color={'#fff4d0'} emissive={'#ffe0a0'} emissiveIntensity={2} />
    {Array.from({length: 6}).map((_, k) => {
      const a = (k / 6) * Math.PI * 2;
      return <Glow key={k} r={0.13 + 0.03 * Math.sin(t * 5 + k)} position={[Math.cos(a) * r, -0.12, Math.sin(a) * r]} color={'#fff0c0'} intensity={0.95} />;
    })}
  </group>
);

export default function CasinoFloor({t, text, accent}: ObjectProps) {
  const a = accent ?? '#ff3d5a';
  const lit = 0.7 + 0.3 * Math.max(0, Math.sin(t * 6));
  return (
    <group>
      <color attach="background" args={['#12040a']} />
      <fog attach="fog" args={['#12040a', 14, 40]} />
      <Lights mood="night" t={t} />
      <hemisphereLight args={['#ffcf9a', '#300810', 0.45]} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -10]}>
        <planeGeometry args={[24, 34]} />
        <meshStandardMaterial map={getCarpet()} roughness={0.95} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 8, -10]}>
        <planeGeometry args={[24, 34]} />
        <meshStandardMaterial color={'#2a0810'} roughness={0.9} />
      </mesh>
      {/* ceiling coffer trims */}
      {[-6, -14].map((z) => (
        <Box key={z} size={[16, 0.12, 0.25]} position={[0, 7.9, z]} color={GOLD} emissive={'#ffb020'} emissiveIntensity={0.5} radius={0} metal />
      ))}

      {/* back wall: red panels, gold columns, JACKPOT sign */}
      <Box size={[24, 9, 0.5]} position={[0, 4.5, -24]} color={'#4a0a14'} radius={0} />
      {[-7.5, -4.5, 4.5, 7.5].map((x) => (
        <group key={x}>
          <Cyl r={0.35} h={8} position={[x, 4, -23.4]} color={GOLD} metal />
          <Box size={[1.0, 0.4, 1.0]} position={[x, 7.9, -23.4]} color={GOLD} radius={0.04} metal />
        </group>
      ))}
      <Torus r={3.4} tube={0.12} arc={Math.PI} position={[0, 3.6, -23.6]} color={a} emissive={a} emissiveIntensity={1.6 * lit} />
      {Array.from({length: 14}).map((_, i) => {
        const ang = (i / 13) * Math.PI;
        return <Glow key={i} r={0.1} position={[Math.cos(ang) * 3.75, 3.6 + Math.sin(ang) * 3.75, -23.5]} color={(i + Math.floor(t * 6)) % 2 ? '#fff2a0' : '#ff9a30'} intensity={0.95} />;
      })}
      <Screen w={5.6} h={2.0} text={text || 'JACKPOT'} sub="777" bg={'#2a0410'} fg={'#ffd23f'} frame={GOLD} position={[0, 4.6, -23.5]} />
      {/* doorway glow under the arch */}
      <Box size={[3.6, 2.6, 0.1]} position={[0, 1.3, -23.7]} color={'#ffcf80'} emissive={'#ffb050'} emissiveIntensity={1.2} radius={0} />
      {/* side walls */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box size={[0.5, 9, 34]} position={[s * 10, 4.5, -10]} color={'#3a0810'} radius={0} />
          <Box size={[0.08, 0.1, 30]} position={[s * 9.7, 6.4, -9]} color={GOLD} emissive={'#ffb020'} emissiveIntensity={1.2} radius={0} />
        </group>
      ))}

      {/* slot machine clusters */}
      <Cluster t={t} seed={1} position={[-4.2, 0, -3.6]} />
      <Cluster t={t} seed={2} position={[4.4, 0, -4.6]} />
      <Cluster t={t} seed={3} position={[-4.6, 0, -11]} />
      <Cluster t={t} seed={4} position={[4.8, 0, -12.4]} />
      <Cluster t={t} seed={5} position={[-0.6, 0, -17.6]} />

      {/* card table */}
      <group position={[1.2, 0, -7.4]}>
        <Cyl r={1.5} h={0.12} position={[0, 1.05, 0]} scale={[1, 1, 0.6]} color={'#13703a'} />
        <Torus r={1.5} tube={0.09} position={[0, 1.08, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.6, 1]} color={'#5a2a14'} />
        <Cyl r={0.3} rTop={0.2} rBottom={0.5} h={1.0} position={[0, 0.5, 0]} color={'#3a1a0e'} />
        {[
          [-0.6, 0.25, '#e63946'],
          [0, 0.4, '#f5f5f0'],
          [0.6, 0.2, '#2f6fe0'],
          [0.3, -0.25, '#111111'],
        ].map(([x, z, c], i) => (
          <Cyl key={i} r={0.09} h={0.12 + i * 0.05} position={[x as number, 1.17 + i * 0.025, z as number]} color={c as string} />
        ))}
        <Box size={[0.3, 0.02, 0.42]} position={[-0.2, 1.12, -0.1]} rotation={[0, 0.3, 0]} color={'#f5f5f0'} radius={0} />
        <Box size={[0.3, 0.02, 0.42]} position={[0.15, 1.12, -0.05]} rotation={[0, -0.2, 0]} color={'#f5f5f0'} radius={0} />
        {[-1.1, 1.1].map((x) => (
          <group key={x} position={[x, 0, 0.75]}>
            <Box size={[0.55, 0.12, 0.55]} position={[0, 0.75, 0]} color={'#8a1020'} radius={0.05} />
            <Cyl r={0.04} h={0.75} position={[0, 0.37, 0]} color={GOLD} metal />
          </group>
        ))}
        {/* pendant lamp over the table */}
        <Stick from={[0, 3.1, 0]} to={[0, 8, 0]} r={0.015} color={'#111111'} />
        <Cyl rTop={0.15} rBottom={0.6} h={0.4} position={[0, 2.9, 0]} color={'#1a5a30'} open />
        <Glow r={0.25} position={[0, 2.75, 0]} color={'#fff0c0'} intensity={0.9} />
      </group>
      <Pool p={[1.2, 0.02, -7.4]} w={4} l={3} color={'#fff0c0'} o={0.25} />

      {/* chandeliers */}
      <Chandelier t={t} position={[-1.8, 6.2, -3.5]} />
      <Chandelier t={t} position={[1.6, 6.3, -12]} r={1.25} />
      <Chandelier t={t} position={[-2, 6.4, -19]} r={0.9} />

      {/* lights (max 4) */}
      <pointLight position={[-1.8, 5.6, -3.5]} color={'#ffd9a0'} intensity={30} distance={11} decay={2} />
      <pointLight position={[1.2, 2.6, -7.4]} color={'#fff0c0'} intensity={14} distance={6} decay={2} />
      <pointLight position={[1.6, 5.6, -12]} color={'#ffcf8a'} intensity={30} distance={12} decay={2} />
      <pointLight position={[0, 4, -21]} color={a} intensity={30} distance={10} decay={2} />
    </group>
  );
}
