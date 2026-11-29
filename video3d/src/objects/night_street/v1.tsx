import React from 'react';
import * as THREE from 'three';
import {Box, Cyl, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, rand, Stick} from '../../kit';

export const meta: ObjectMeta = {
  name: 'night_street',
  kind: 'set',
  description: 'Narrow neon city street at night: glowing vertical signs and lit windows on both sides, wet reflective road, street lamps, vending machine, receding deep into the distance',
};

const NEON = ['#ff3d8b', '#3df2ff', '#ffd23f', '#b46bff', '#ff7a2a', '#5cffa0'];
const WORDS = ['RAMEN', 'HOTEL', 'BAR', 'KARAOKE', 'SUSHI', 'CAFE', 'GAMES', 'TEA', 'NOODLE', 'CLUB', 'LUCKY', 'DINER'];
const WALLS = ['#1d1a2e', '#22192a', '#161f2e', '#2a1d22', '#1b2326', '#251f33'];
const WARM = ['#ffcf7a', '#ffe2a8', '#ffb35c', '#9fd8ff', '#ff9ec7', '#ffe2a8'];

// ── local helpers (textures are built once, deterministically) ──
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

/** additive glow decal: on the floor (wet reflections / light pools) or upright (haze) */
const Pool: React.FC<{p: [number, number, number]; w: number; l: number; color: string; o?: number; up?: boolean}> = ({p, w, l, color, o = 0.5, up}) => (
  <mesh rotation={up ? [0, 0, 0] : [-Math.PI / 2, 0, 0]} position={p}>
    <planeGeometry args={[w, l]} />
    <meshBasicMaterial map={getPool()} color={color} transparent opacity={o} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
  </mesh>
);

const facadeCache: Record<string, THREE.CanvasTexture> = {};
const facadeTex = (seed: number, w: number, h: number, wall: string) => {
  const key = `${seed}-${w.toFixed(2)}-${h.toFixed(2)}`;
  if (facadeCache[key]) return facadeCache[key];
  const ppu = 40;
  const c = document.createElement('canvas');
  c.width = Math.max(32, Math.round(w * ppu));
  c.height = Math.max(32, Math.round(h * ppu));
  const g = c.getContext('2d')!;
  g.fillStyle = wall;
  g.fillRect(0, 0, c.width, c.height);
  const cols = Math.max(2, Math.floor(w / 0.95));
  const rows = Math.max(2, Math.floor(h / 1.3));
  const cw = c.width / cols;
  const rh = c.height / rows;
  for (let r = 0; r < rows; r++) {
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(0, r * rh + rh * 0.86, c.width, rh * 0.08);
    for (let k = 0; k < cols; k++) {
      const s = seed * 97 + r * 13 + k * 3;
      const lit = rand(s) < 0.45;
      g.fillStyle = lit ? WARM[Math.floor(rand(s + 1) * WARM.length)] : '#0c1020';
      const x = k * cw + cw * 0.17;
      const y = r * rh + rh * 0.18;
      g.fillRect(x, y, cw * 0.66, rh * 0.56);
      if (lit && rand(s + 2) < 0.45) {
        g.fillStyle = 'rgba(40,20,10,0.45)';
        for (let b = 0; b < 4; b++) g.fillRect(x, y + (rh * 0.56 * b) / 4, cw * 0.66, rh * 0.05);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  facadeCache[key] = tex;
  return tex;
};

const Facade: React.FC<{seed: number; w: number; h: number; wall: string; position: [number, number, number]; rotation?: [number, number, number]}> = ({seed, w, h, wall, position, rotation}) => (
  <mesh position={position} rotation={rotation}>
    <planeGeometry args={[w, h]} />
    <meshBasicMaterial map={facadeTex(seed, w, h, wall)} toneMapped={false} />
  </mesh>
);

const dim = (hex: string, k: number) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();

type Bld = {z: number; L: number; h: number; i: number};
const buildings = (seed: number): Bld[] => {
  const out: Bld[] = [];
  let z = 3;
  let i = 0;
  while (z > -40) {
    const L = 3.6 + rand(seed + i * 5) * 2.8;
    out.push({z: z - L / 2, L, h: 5.5 + rand(seed + i * 7 + 50) * 7, i});
    z -= L;
    i++;
  }
  return out;
};

const shopCache: Record<string, THREE.CanvasTexture> = {};
/** ground-floor shop window: warm glowing panes with shelf/people silhouettes, dark frame, door */
const shopTex = (seed: number, glow: string) => {
  const key = `${seed}-${glow}`;
  if (shopCache[key]) return shopCache[key];
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0d0b12';
  g.fillRect(0, 0, 256, 96);
  const panes = [[8, 10, 92], [156, 10, 92]];
  panes.forEach(([x, y, w], pi) => {
    const gr = g.createLinearGradient(0, y, 0, 90);
    gr.addColorStop(0, glow);
    gr.addColorStop(1, '#3a2418');
    g.fillStyle = gr;
    g.fillRect(x, y, w, 78);
    g.fillStyle = 'rgba(20,10,8,0.55)';
    for (let r = 0; r < 3; r++) g.fillRect(x, y + 18 + r * 22, w, 4);
    for (let k = 0; k < 6; k++) {
      const s = seed * 31 + pi * 7 + k;
      g.fillRect(x + 4 + rand(s) * (w - 14), y + 6 + Math.floor(rand(s + 1) * 3) * 22, 6 + rand(s + 2) * 8, 12);
    }
    if (rand(seed + pi) > 0.4) {
      // a person silhouette inside
      const px = x + 20 + rand(seed + pi + 9) * (w - 40);
      g.fillStyle = 'rgba(10,6,6,0.8)';
      g.beginPath();
      g.arc(px, y + 30, 8, 0, Math.PI * 2);
      g.fill();
      g.fillRect(px - 9, y + 40, 18, 40);
    }
  });
  g.fillStyle = '#1a1420';
  g.fillRect(108, 14, 40, 82);
  g.fillStyle = glow;
  g.globalAlpha = 0.5;
  g.fillRect(112, 18, 32, 74);
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  shopCache[key] = tex;
  return tex;
};

const Shop: React.FC<{seed: number; glow: string; w: number; h: number; position: [number, number, number]; rotation?: [number, number, number]}> = ({seed, glow, w, h, position, rotation}) => (
  <mesh position={position} rotation={rotation}>
    <planeGeometry args={[w, h]} />
    <meshBasicMaterial map={shopTex(seed, glow)} toneMapped={false} />
  </mesh>
);

const FX = 4.2; // facade line (|x|)

export default function NightStreet({t, text}: ObjectProps) {
  const sides: Array<[1 | -1, Bld[]]> = [
    [-1, buildings(11)],
    [1, buildings(37)],
  ];
  const flick = (i: number) => (rand(Math.floor(t * 9) + i * 131) > 0.18 ? 1 : 0.3);
  return (
    <group>
      <color attach="background" args={['#0a0c1c']} />
      <fog attach="fog" args={['#0a0c1c', 16, 70]} />
      <Lights mood="night" t={t} />

      {/* wet asphalt road: dark + glossy, catches the coloured point lights */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -18]}>
        <planeGeometry args={[30, 70]} />
        <meshStandardMaterial color={'#222532'} roughness={0.2} metalness={0.4} />
      </mesh>
      {/* sidewalks */}
      {[-1, 1].map((s) => (
        <Box key={s} size={[1.5, 0.14, 46]} position={[s * 3.45, 0.07, -19]} color={'#2a2b36'} radius={0} />
      ))}

      {/* buildings on both sides */}
      {sides.map(([s, list]) =>
        list.map((b) => {
          const seed = (s > 0 ? 500 : 100) + b.i;
          const wall = WALLS[(b.i + (s > 0 ? 3 : 0)) % WALLS.length];
          const neon = NEON[(b.i * 2 + (s > 0 ? 1 : 0)) % NEON.length];
          const far = b.z < -27;
          const rotY = (-s * Math.PI) / 2;
          const blade = b.i % 2 === (s > 0 ? 1 : 0) && b.z > -34;
          const word = WORDS[(b.i * 3 + (s > 0 ? 5 : 0)) % WORDS.length];
          const fl = b.i === 1 ? flick(s + 3) : 1;
          return (
            <group key={`${s}${b.i}`}>
              <Box size={[3, b.h, b.L - 0.12]} position={[s * (FX + 1.5), b.h / 2, b.z]} color={dim(wall, 1.3)} radius={0} />
              <Facade seed={seed} w={b.L - 0.5} h={b.h - 3} wall={wall} position={[s * (FX - 0.01), 3 + (b.h - 3) / 2, b.z]} rotation={[0, rotY, 0]} />
              {/* ground-floor shopfront glow */}
              <Shop seed={seed} glow={['#ffb060', '#ffd27a', '#ff8a9a', '#7ad8ff'][b.i % 4]} w={b.L * 0.8} h={2.2} position={[s * (FX - 0.02), 1.12, b.z]} rotation={[0, rotY, 0]} />
              {!far && <Box size={[0.9, 0.08, b.L * 0.75]} position={[s * (FX - 0.45), 2.25, b.z]} rotation={[0, 0, s * 0.25]} color={dim(neon, 0.3)} emissive={neon} emissiveIntensity={0.08} radius={0} />}
              {/* shop sign along the facade */}
              <Label text={b.i === 0 && s < 0 ? text || 'NOODLE BAR' : word} w={b.L * 0.6} h={0.5} bg={'#0b0b14'} color={dim(neon, fl)} position={[s * (FX - 0.03), 2.65, b.z]} rotation={[0, rotY, 0]} />
              {/* vertical blade sign facing the camera */}
              {blade && (
                <group position={[s * (FX - 0.5), 4.6 + rand(seed) * 1.4, b.z + b.L * 0.25]}>
                  <Box size={[0.78, 2.7, 0.06]} color={neon} emissive={neon} emissiveIntensity={1.4 * fl} radius={0.03} />
                  <Label text={word.split('').slice(0, 5).join('\n')} w={0.62} h={2.5} bg={'#100816'} color={dim(neon, fl)} position={[0, 0, 0.04]} />
                </group>
              )}
              {blade && !far && <Pool p={[s * 2.9, 0.016, b.z + b.L * 0.25 + 1.6]} w={0.9} l={4.5} color={neon} o={0.35 * fl} />}
              {/* AC unit */}
              {!far && b.i % 2 === 1 && <Box size={[0.4, 0.45, 0.7]} position={[s * (FX - 0.2), 3.6 + rand(seed + 9) * 2, b.z - b.L * 0.3]} color={'#4a4f5e'} radius={0.03} />}
            </group>
          );
        }),
      )}

      {/* street lamps */}
      {[
        [-1, -0.8],
        [1, -9],
        [-1, -17],
        [1, -25],
        [-1, -33],
      ].map(([s, z], i) => (
        <group key={i} position={[s * 3.25, 0, z]}>
          <Cyl r={0.06} h={4.6} position={[0, 2.3, 0]} color={'#2a2d38'} />
          <Box size={[0.9, 0.08, 0.1]} position={[-s * 0.42, 4.6, 0]} color={'#2a2d38'} radius={0.02} />
          <Box size={[0.42, 0.1, 0.24]} position={[-s * 0.8, 4.53, 0]} color={'#fff1c8'} emissive={'#ffd98a'} emissiveIntensity={2} radius={0.03} />
          <Pool p={[-s * 0.8, 0.017, 0.4]} w={2.6} l={3.4} color={'#ffbf6a'} o={0.38} />
        </group>
      ))}

      {/* lamp + sign reflections streaking toward the camera on the wet road */}
      <Pool p={[-0.9, 0.02, 3.6]} w={0.8} l={5.5} color={'#ffbf6a'} o={0.4} />
      <Pool p={[1.6, 0.02, 1.0]} w={0.6} l={4} color={'#b46bff'} o={0.3} />
      <Pool p={[-1.8, 0.02, -6]} w={0.6} l={5} color={'#3df2ff'} o={0.3} />

      {/* overhead wires */}
      {[-4, -12, -20, -28].map((z, i) => (
        <group key={z}>
          <Stick from={[-FX, 6.3 + i * 0.1, z]} to={[0, 5.7, z - 0.6]} r={0.02} color={'#0a0a10'} />
          <Stick from={[0, 5.7, z - 0.6]} to={[FX, 6.6, z - 1.4]} r={0.02} color={'#0a0a10'} />
        </group>
      ))}

      {/* gate sign across the street — focal point down the street */}
      <group position={[0, 0, -30]}>
        {[-1, 1].map((s) => (
          <Cyl key={s} r={0.09} h={6.4} position={[s * 2.9, 3.2, 0]} color={'#3a1f26'} />
        ))}
        <Box size={[6.2, 0.95, 0.12]} position={[0, 6.1, 0]} color={palette.red} emissive={palette.red} emissiveIntensity={1.2} radius={0.05} />
        <Label text="NIGHT MARKET" w={5.6} h={0.75} bg={'#1a0508'} color={'#ffd23f'} position={[0, 6.1, 0.07]} />
      </group>

      {/* far end: cross street with traffic glow */}
      <Box size={[30, 16, 1]} position={[0, 8, -46]} color={'#151629'} radius={0} />
      <Facade seed={999} w={14} h={11} wall={'#151629'} position={[0, 8.5, -45.45]} />
      <Pool p={[0, 1.5, -44]} w={18} l={7} color={'#ff8a3d'} o={0.55} up />
      {Array.from({length: 6}).map((_, i) => {
        const dir = i % 2 ? 1 : -1;
        const x = ((((t * 3.2 + i * 4.3) % 20) + 20) % 20) - 10;
        return <Glow key={i} r={0.22} position={[dir * x, 0.6, -42 + (i % 2) * 1.2]} color={dir > 0 ? '#ff3030' : '#fff6d8'} intensity={0.9} />;
      })}

      {/* vending machine on the right sidewalk */}
      <group position={[3.05, 0.14, -1.4]} rotation={[0, -0.55, 0]}>
        <Box size={[1.0, 2.0, 0.8]} position={[0, 1.0, 0]} color={'#c23040'} radius={0.05} />
        <Box size={[0.8, 1.05, 0.04]} position={[0, 1.3, 0.41]} color={'#eaf6ff'} emissive={'#cfeaff'} emissiveIntensity={1.3} radius={0.02} />
        {Array.from({length: 8}).map((_, k) => (
          <Box key={k} size={[0.12, 0.26, 0.05]} position={[-0.27 + (k % 4) * 0.18, 1.05 + Math.floor(k / 4) * 0.48, 0.44]} color={NEON[(k * 5) % NEON.length]} radius={0.02} />
        ))}
        <Box size={[0.55, 0.18, 0.04]} position={[0, 0.45, 0.41]} color={'#111318'} radius={0.02} />
        <Label text="DRINKS" w={0.75} h={0.2} bg={palette.red} color={palette.white} position={[0, 1.95, 0.41]} />
      </group>
      <Pool p={[2.6, 0.018, -0.6]} w={1.6} l={2.4} color={'#bfe6ff'} o={0.32} />

      {/* coloured light pools (max 4 point lights) */}
      <pointLight position={[-3.2, 3.4, -3.5]} color={'#ff3d8b'} intensity={28} distance={11} decay={2} />
      <pointLight position={[3.3, 3.2, -7.5]} color={'#3df2ff'} intensity={28} distance={11} decay={2} />
      <pointLight position={[-2.4, 4.3, -0.8]} color={'#ffcf8a'} intensity={22} distance={9} decay={2} />
      <pointLight position={[2.6, 1.6, -0.8]} color={'#cfeaff'} intensity={6} distance={5} decay={2} />
    </group>
  );
}
