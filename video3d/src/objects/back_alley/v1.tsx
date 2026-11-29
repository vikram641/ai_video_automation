import React from 'react';
import * as THREE from 'three';
import {Box, Capsule, Cone, Cyl, Glow, Label, Lights, ObjectMeta, ObjectProps, rand, Sphere, Stick} from '../../kit';

export const meta: ObjectMeta = {
  name: 'back_alley',
  kind: 'set',
  description: 'Dark narrow brick alley at night: pipes, AC units, hanging wires with a red paper lantern, crates and bottles, dumpster with a cat, puddles, one warm glowing window at the back',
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

const Pool: React.FC<{p: [number, number, number]; w: number; l: number; color: string; o?: number; up?: boolean}> = ({p, w, l, color, o = 0.5, up}) => (
  <mesh rotation={up ? [0, 0, 0] : [-Math.PI / 2, 0, 0]} position={p}>
    <planeGeometry args={[w, l]} />
    <meshBasicMaterial map={getPool()} color={color} transparent opacity={o} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
  </mesh>
);

const brickCache: Record<string, THREE.CanvasTexture> = {};
const brickTex = (rx: number, ry: number) => {
  const key = `${rx}x${ry}`;
  if (brickCache[key]) return brickCache[key];
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#2a2024';
  g.fillRect(0, 0, 256, 256);
  const rows = 10;
  const bh = 256 / rows;
  const bw = 256 / 4;
  for (let r = 0; r < rows; r++) {
    for (let k = -1; k < 5; k++) {
      const s = r * 11 + k * 3;
      const v = 0.75 + rand(s) * 0.35;
      g.fillStyle = `rgb(${Math.round(120 * v)},${Math.round(68 * v)},${Math.round(60 * v)})`;
      const x = k * bw + (r % 2 ? bw / 2 : 0);
      g.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6);
    }
  }
  // grime streaks
  g.fillStyle = 'rgba(10,8,12,0.25)';
  for (let i = 0; i < 6; i++) g.fillRect(rand(i + 70) * 256, 0, 6 + rand(i + 80) * 14, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  brickCache[key] = tex;
  return tex;
};

const Wall: React.FC<{size: [number, number, number]; position: [number, number, number]; rx: number; ry: number; tint?: string}> = ({size, position, rx, ry, tint = '#9a8c90'}) => (
  <mesh position={position}>
    <boxGeometry args={size} />
    <meshStandardMaterial map={brickTex(rx, ry)} color={tint} roughness={0.9} />
  </mesh>
);

const Pipe: React.FC<{from: [number, number, number]; to: [number, number, number]; r?: number; color?: string}> = ({from, to, r = 0.07, color = '#5a5e66'}) => (
  <Stick from={from} to={to} r={r} color={color} />
);

const WX = 3; // inner wall line

export default function BackAlley({t}: ObjectProps) {
  const bulb = rand(Math.floor(t * 10) + 7) > 0.12 ? 1 : 0.15;
  const sway = Math.sin(t * 1.3) * 0.06;
  return (
    <group>
      <color attach="background" args={['#06070e']} />
      <fog attach="fog" args={['#07080f', 10, 34]} />
      <Lights mood="night" t={t} />
      <hemisphereLight args={['#2a3a6a', '#000000', 0.2]} />

      {/* wet concrete floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -8]}>
        <planeGeometry args={[12, 30]} />
        <meshStandardMaterial color={'#383a46'} roughness={0.45} metalness={0.05} />
      </mesh>

      {/* brick walls */}
      <Wall size={[1, 10, 26]} position={[-WX - 0.5, 5, -8]} rx={6} ry={2.5} />
      <Wall size={[1, 11, 26]} position={[WX + 0.5, 5.5, -8]} rx={6} ry={2.7} tint={'#8a8088'} />
      <Wall size={[7, 10, 1]} position={[0, 5, -17]} rx={1.8} ry={2.5} tint={'#a09094'} />
      {/* back wall: warm window + door */}
      <group position={[0, 0, -16.45]}>
        <Box size={[1.7, 1.3, 0.1]} position={[-0.9, 3.0, 0]} color={'#3a2a20'} radius={0.02} />
        <Box size={[1.5, 1.1, 0.06]} position={[-0.9, 3.0, 0.04]} color={'#ffc070'} emissive={'#ffb050'} emissiveIntensity={1.8} radius={0} />
        <Box size={[0.06, 1.1, 0.04]} position={[-0.9, 3.0, 0.08]} color={'#2a1a10'} radius={0} />
        <Box size={[1.5, 0.06, 0.04]} position={[-0.9, 3.0, 0.08]} color={'#2a1a10'} radius={0} />
        <Box size={[0.5, 0.9, 0.03]} position={[-1.35, 3.05, 0.07]} color={'#d0583a'} emissive={'#a0301a'} emissiveIntensity={0.6} radius={0} />
        <Box size={[1.2, 2.3, 0.12]} position={[1.3, 1.15, 0]} color={'#2c3238'} radius={0.03} />
        <Box size={[1.4, 0.1, 0.5]} position={[1.3, 2.5, 0.2]} color={'#1c1f24'} radius={0.02} />
      </group>
      <Pool p={[-0.9, 0.02, -13.5]} w={2.4} l={5} color={'#ff9a40'} o={0.45} />

      {/* pipes */}
      <Pipe from={[-2.88, 0, -3.2]} to={[-2.88, 8.5, -3.2]} r={0.09} />
      <Pipe from={[-2.85, 5.2, 2.5]} to={[-2.85, 5.2, -16]} r={0.07} color={'#4a5058'} />
      <Pipe from={[-2.9, 1.2, -9]} to={[-2.9, 9, -9]} r={0.05} color={'#6a5040'} />
      <Pipe from={[2.88, 0, -1.8]} to={[2.88, 9, -1.8]} r={0.1} color={'#4a5058'} />
      <Pipe from={[2.86, 6.8, 2.5]} to={[2.86, 6.8, -16]} r={0.06} />
      <Pipe from={[2.88, 0.4, -12.5]} to={[2.88, 7.5, -12.5]} r={0.07} color={'#5a4a40'} />

      {/* AC units */}
      {[
        [1, 3.4, -4.2],
        [-1, 4.4, -7.4],
        [1, 5.8, -10.6],
        [-1, 2.6, -12.5],
      ].map(([s, y, z], i) => (
        <group key={i} position={[s * (WX - 0.38), y, z]} rotation={[0, (-s * Math.PI) / 2, 0]}>
          <Box size={[1.0, 0.75, 0.7]} color={'#4e535e'} radius={0.05} />
          <Cyl r={0.26} h={0.04} position={[0.12, 0, 0.36]} rotation={[Math.PI / 2, 0, 0]} color={'#2a2d33'} />
        </group>
      ))}

      {/* fire escape on the left */}
      <group position={[-WX + 0.55, 0, -6]}>
        {[4.2, 7.0].map((y) => (
          <group key={y}>
            <Box size={[1.1, 0.08, 3.2]} position={[0, y, 0]} color={'#202228'} radius={0} />
            <Box size={[0.04, 0.9, 3.2]} position={[0.53, y + 0.45, 0]} color={'#202228'} opacity={0.9} radius={0} />
          </group>
        ))}
        <Stick from={[0.4, 4.2, 1.4]} to={[0.4, 7.0, -1.2]} r={0.04} color={'#202228'} />
      </group>

      {/* hanging wires */}
      {[
        [-1.5, 6.4, 7.0],
        [-5.5, 6.9, 6.2],
        [-9.5, 6.0, 7.2],
        [-13, 7.1, 6.5],
      ].map(([z, y1, y2], i) => (
        <group key={i}>
          <Stick from={[-WX, y1, z]} to={[0.4, Math.min(y1, y2) - 0.6, z - 0.3]} r={0.018} color={'#050508'} />
          <Stick from={[0.4, Math.min(y1, y2) - 0.6, z - 0.3]} to={[WX, y2, z - 0.7]} r={0.018} color={'#050508'} />
        </group>
      ))}

      {/* red paper lantern */}
      <group position={[0.4, 5.25, -5.8]} rotation={[sway, 0, sway * 0.6]}>
        <Stick from={[0, 0.55, 0]} to={[0, -0.0, 0]} r={0.01} color={'#050508'} />
        <Sphere r={0.42} scale={[1, 1.25, 1]} position={[0, -0.55, 0]} color={'#ff4a2a'} emissive={'#ff3a1a'} emissiveIntensity={1.4} />
        <Cyl r={0.2} h={0.1} position={[0, -0.02, 0]} color={'#1a0a08'} />
        <Cyl r={0.2} h={0.1} position={[0, -1.08, 0]} color={'#1a0a08'} />
      </group>
      <Pool p={[0.4, 0.02, -4.4]} w={2.6} l={4.6} color={'#ff4a2a'} o={0.3} />
      {/* wet-floor reflections (mirror images land between the light and the camera) */}
      <Pool p={[0.35, 0.021, 1.6]} w={0.9} l={7.5} color={'#ff4a2a'} o={0.45} />
      <Pool p={[-0.6, 0.021, -5.5]} w={0.9} l={8} color={'#ffa040'} o={0.4} />
      <Pool p={[1.5, 0.021, 0.2]} w={0.5} l={4.5} color={'#ffd890'} o={0.35 * bulb} />
      <Pool p={[2.1, 0.021, -2.5]} w={0.4} l={3} color={'#3df2ff'} o={0.35} />

      {/* side door with a flickering bare bulb (right wall) */}
      <group position={[WX - 0.04, 0, -8.6]} rotation={[0, -Math.PI / 2, 0]}>
        <Box size={[1.2, 2.4, 0.1]} position={[0, 1.2, 0]} color={'#34414a'} radius={0.03} />
        <Box size={[0.2, 0.15, 0.25]} position={[0, 2.85, 0.1]} color={'#1a1a1a'} radius={0.02} />
        <Sphere r={0.09} position={[0, 2.72, 0.22]} color={'#fff2c0'} emissive={'#ffe08a'} emissiveIntensity={3 * bulb} />
        <Glow r={0.16} position={[0, 2.72, 0.22]} color={'#ffd890'} intensity={0.6 * bulb} />
      </group>
      <Label text="BAR →" w={0.9} h={0.3} bg={'#0a0a10'} color={'#3df2ff'} position={[WX - 0.06, 3.5, -7.6]} rotation={[0, -Math.PI / 2, 0]} />

      {/* crates + bottles (left) */}
      <group position={[-2.25, 0, -3.6]}>
        <Box size={[1.0, 0.8, 0.9]} position={[0, 0.4, 0]} color={'#7a5232'} radius={0.03} />
        <Box size={[0.9, 0.7, 0.85]} position={[0.1, 1.15, 0.05]} rotation={[0, 0.2, 0]} color={'#6a4628'} radius={0.03} />
        <Box size={[0.95, 0.75, 0.9]} position={[0.05, 0.38, -1.0]} color={'#5e3e24'} radius={0.03} />
        {/* plastic bottle crate */}
        <Box size={[0.8, 0.35, 0.6]} position={[0.1, 0.95, -1.0]} color={'#1f6a8a'} radius={0.03} />
        {Array.from({length: 6}).map((_, k) => (
          <Cyl key={k} r={0.06} h={0.4} position={[-0.15 + (k % 3) * 0.25, 1.25, -1.15 + Math.floor(k / 3) * 0.28]} color={k % 2 ? '#2f7a3a' : '#6a3a1a'} opacity={0.85} />
        ))}
      </group>
      {[
        [-1.1, -4.5, 0],
        [-0.85, -4.2, 1.5],
        [1.2, -9.8, 1.2],
      ].map(([x, z, r], i) => (
        <Cyl key={i} r={0.06} h={0.38} position={[x, r ? 0.06 : 0.19, z]} rotation={[0, 0, r ? Math.PI / 2 : 0]} color={'#2f7a3a'} opacity={0.85} />
      ))}

      {/* dumpster + trash bags + cat (right) */}
      <group position={[2.15, 0, -6.2]}>
        <Box size={[1.4, 1.3, 2.2]} position={[0, 0.7, 0]} color={'#2c5a3c'} radius={0.06} />
        <Box size={[1.5, 0.1, 2.3]} position={[-0.05, 1.42, 0]} rotation={[0, 0, 0.08]} color={'#1f4029'} radius={0.03} />
        <Sphere r={0.45} position={[-0.6, 0.38, 1.4]} scale={[1, 0.8, 1]} color={'#16161c'} />
        <Sphere r={0.38} position={[-0.1, 0.32, 1.65]} scale={[1, 0.8, 1]} color={'#1d1d26'} />
        {/* cat silhouette */}
        <group position={[-0.2, 1.48, 0.5]} rotation={[0, 0.5, 0]}>
          <Capsule r={0.16} h={0.28} position={[0, 0.22, 0]} color={'#08080a'} />
          <Sphere r={0.14} position={[0, 0.52, 0.08]} color={'#08080a'} />
          <Cone r={0.05} h={0.12} position={[-0.07, 0.66, 0.08]} color={'#08080a'} />
          <Cone r={0.05} h={0.12} position={[0.07, 0.66, 0.08]} color={'#08080a'} />
          <Stick from={[0, 0.06, -0.12]} to={[0.12, 0.45, -0.38]} r={0.03} color={'#08080a'} />
          <Glow r={0.025} position={[-0.05, 0.54, 0.2]} color={'#ffe040'} intensity={1} />
          <Glow r={0.025} position={[0.05, 0.54, 0.2]} color={'#ffe040'} intensity={1} />
        </group>
      </group>

      {/* puddles */}
      {[
        [-1.3, -3.0, 1.0, 0.7],
        [0.9, -7.2, 1.0, 0.6],
        [-0.4, -11.5, 1.5, 0.9],
      ].map(([x, z, w, d], i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.01, z]} scale={[w, d, 1]}>
          <circleGeometry args={[1, 24]} />
          <meshStandardMaterial color={'#2a3044'} roughness={0.08} metalness={0.3} />
        </mesh>
      ))}

      {/* light (max 4) */}
      <pointLight position={[0.4, 4.6, -5.6]} color={'#ff5a2a'} intensity={22} distance={9} decay={2} />
      <pointLight position={[-0.9, 3.0, -15.2]} color={'#ffa040'} intensity={18} distance={8} decay={2} />
      <pointLight position={[2.3, 2.8, -8.6]} color={'#ffd890'} intensity={10 * bulb} distance={6} decay={2} />
      <pointLight position={[-1, 6.5, 1]} color={'#7a90d0'} intensity={22} distance={14} decay={2} />
    </group>
  );
}
