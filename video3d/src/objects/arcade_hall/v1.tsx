import React from 'react';
import * as THREE from 'three';
import {Box, Cyl, Label, Lights, ObjectMeta, ObjectProps, rand} from '../../kit';

export const meta: ObjectMeta = {
  name: 'arcade_hall',
  kind: 'set',
  description: 'Long arcade aisle: two rows of glowing game machines with red stools facing the aisle, patterned red carpet, bright ceiling light strips receding far into the distance',
};

const SCREENS = ['#3df2ff', '#ff3d8b', '#ffd23f', '#5cffa0', '#b46bff', '#ff7a2a'];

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

let carpet: THREE.CanvasTexture | null = null;
const getCarpet = () => {
  if (carpet) return carpet;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#6e0f1c';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#d9a43a';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(64, 8);
  g.lineTo(120, 64);
  g.lineTo(64, 120);
  g.lineTo(8, 64);
  g.closePath();
  g.stroke();
  g.fillStyle = '#2a3a8a';
  g.beginPath();
  g.arc(64, 64, 14, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffcf5a';
  [[0, 0], [128, 0], [0, 128], [128, 128]].forEach(([x, y]) => {
    g.beginPath();
    g.arc(x, y, 10, 0, Math.PI * 2);
    g.fill();
  });
  carpet = new THREE.CanvasTexture(c);
  carpet.colorSpace = THREE.SRGBColorSpace;
  carpet.wrapS = carpet.wrapT = THREE.RepeatWrapping;
  carpet.repeat.set(6, 30);
  carpet.anisotropy = 8;
  return carpet;
};

const SLOT = 1.45;
const rowCache: Record<string, THREE.CanvasTexture> = {};
/** far part of a machine row drawn as one texture (keeps mesh count low) */
const rowTex = (seed: number, n: number) => {
  const key = `${seed}-${n}`;
  if (rowCache[key]) return rowCache[key];
  const c = document.createElement('canvas');
  c.width = n * 64;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0c0a14';
  g.fillRect(0, 0, c.width, 128);
  for (let i = 0; i < n; i++) {
    const col = SCREENS[Math.floor(rand(seed + i * 3) * SCREENS.length)];
    const x = i * 64;
    g.fillStyle = '#1e1a30';
    g.fillRect(x + 4, 6, 56, 122);
    g.fillStyle = col;
    g.fillRect(x + 8, 10, 48, 16); // marquee
    g.globalAlpha = 0.9;
    g.fillRect(x + 12, 36, 40, 34); // screen
    g.globalAlpha = 1;
    g.fillStyle = '#2a2440';
    g.fillRect(x + 6, 78, 52, 10); // panel
    g.fillStyle = '#d01a2a';
    g.fillRect(x + 22, 96, 20, 6); // stool
    g.fillRect(x + 30, 102, 4, 26);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  rowCache[key] = tex;
  return tex;
};

const Machine: React.FC<{t: number; seed: number; s: 1 | -1; z: number}> = ({t, seed, s, z}) => {
  const col = SCREENS[Math.floor(rand(seed) * SCREENS.length)];
  const col2 = SCREENS[Math.floor(rand(seed + 5) * SCREENS.length)];
  const blink = 0.8 + 0.4 * Math.max(0, Math.sin(t * (2 + rand(seed + 2) * 3) + seed));
  return (
    <group position={[s * 2.85, 0, z]} rotation={[0, (-s * Math.PI) / 2, 0]}>
      {/* local frame: machine faces +z (the aisle) */}
      <Box size={[1.2, 2.5, 0.95]} position={[0, 1.25, 0]} color={'#1d1830'} radius={0.06} />
      <Box size={[1.06, 0.4, 0.06]} position={[0, 2.3, 0.47]} color={col2} emissive={col2} emissiveIntensity={1.3 * blink} radius={0.02} />
      <Box size={[0.9, 0.72, 0.05]} position={[0, 1.65, 0.5]} rotation={[-0.12, 0, 0]} color={'#0a0a12'} emissive={col} emissiveIntensity={0.9 * blink} radius={0.02} />
      <Box size={[1.1, 0.16, 0.45]} position={[0, 1.08, 0.62]} rotation={[0.35, 0, 0]} color={'#2a2440'} radius={0.04} />
      <Box size={[0.08, 2.4, 0.06]} position={[-0.6, 1.25, 0.47]} color={col} emissive={col} emissiveIntensity={0.7} radius={0} />
    </group>
  );
};

const Stool: React.FC<{x: number; z: number}> = ({x, z}) => (
  <group position={[x, 0, z]}>
    <Cyl r={0.26} h={0.14} position={[0, 0.82, 0]} color={'#d01a2a'} />
    <Cyl r={0.05} h={0.78} position={[0, 0.4, 0]} color={'#b8c0cc'} metal />
  </group>
);

const NEAR = 11; // 3D machines per side, then the textured far row

export default function ArcadeAisle({t, text, accent}: ObjectProps) {
  const a = accent ?? '#ff3d8b';
  const z0 = 2.4;
  const farStart = z0 - NEAR * SLOT + SLOT / 2;
  const farN = 22;
  const farLen = farN * SLOT;
  return (
    <group>
      <color attach="background" args={['#0a0612']} />
      <fog attach="fog" args={['#0a0612', 14, 52]} />
      <Lights mood="night" t={t} />
      <hemisphereLight args={['#ffd0e0', '#200810', 0.35]} />

      {/* patterned carpet */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -18]}>
        <planeGeometry args={[8, 50]} />
        <meshStandardMaterial map={getCarpet()} roughness={0.95} />
      </mesh>
      {/* ceiling + light strips */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 5.6, -18]}>
        <planeGeometry args={[8, 50]} />
        <meshStandardMaterial color={'#140c1c'} roughness={0.9} />
      </mesh>
      {[-1.15, 1.15].map((x) => (
        <Box key={x} size={[0.3, 0.06, 46]} position={[x, 5.55, -19]} color={'#ffffff'} emissive={'#fff4e0'} emissiveIntensity={2} radius={0} />
      ))}
      {Array.from({length: 10}).map((_, i) => (
        <Box key={i} size={[2.6, 0.05, 0.18]} position={[0, 5.56, 1 - i * 4.4]} color={'#ffffff'} emissive={'#ffe8f0'} emissiveIntensity={1.6} radius={0} />
      ))}
      {/* side walls above machines */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box size={[0.3, 5.6, 48]} position={[s * 3.65, 2.8, -19]} color={'#1a1028'} radius={0} />
          <Box size={[0.06, 0.08, 46]} position={[s * 3.48, 3.3, -19]} color={s < 0 ? a : '#3df2ff'} emissive={s < 0 ? a : '#3df2ff'} emissiveIntensity={1.8} radius={0} />
        </group>
      ))}

      {/* near rows: real 3D machines + stools */}
      {[-1, 1].map((s) =>
        Array.from({length: NEAR}).map((_, i) => {
          const z = z0 - i * SLOT;
          return (
            <group key={`${s}${i}`}>
              <Machine t={t} seed={i * 7 + (s > 0 ? 300 : 0)} s={s as 1 | -1} z={z} />
              {z < -1.4 && <Stool x={s * 1.75} z={z} />}
            </group>
          );
        }),
      )}
      {/* far rows: textured strips */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box size={[1.0, 2.5, farLen]} position={[s * 2.95, 1.25, farStart - farLen / 2]} color={'#0c0a14'} radius={0} />
          <mesh position={[s * 2.44, 1.25, farStart - farLen / 2]} rotation={[0, (-s * Math.PI) / 2, 0]}>
            <planeGeometry args={[farLen, 2.5]} />
            <meshBasicMaterial map={rowTex(s > 0 ? 900 : 400, farN)} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* screen glow reflected on the carpet */}
      {[-1, 1].map((s) => (
        <Pool key={s} p={[s * 1.6, 0.02, -10]} w={1.6} l={24} color={s < 0 ? '#ff3d8b' : '#3df2ff'} o={0.28} />
      ))}

      {/* end wall with neon sign */}
      <Box size={[8, 6, 0.4]} position={[0, 3, -42.5]} color={'#1a0c22'} radius={0} />
      <Box size={[4.6, 1.4, 0.1]} position={[0, 3.3, -42.25]} color={a} emissive={a} emissiveIntensity={1.6} radius={0.06} />
      <Label text={text || 'GAME ZONE'} w={4.2} h={1.1} bg={'#12061a'} color={'#ffd23f'} position={[0, 3.3, -42.18]} />

      {/* lights (max 4) */}
      <pointLight position={[-1.8, 3, -3]} color={'#ff3d8b'} intensity={20} distance={9} decay={2} />
      <pointLight position={[1.8, 3, -7]} color={'#3df2ff'} intensity={20} distance={9} decay={2} />
      <pointLight position={[0, 4.6, 1.5]} color={'#fff0e0'} intensity={18} distance={9} decay={2} />
      <pointLight position={[0, 3.3, -40]} color={a} intensity={30} distance={12} decay={2} />
    </group>
  );
}
