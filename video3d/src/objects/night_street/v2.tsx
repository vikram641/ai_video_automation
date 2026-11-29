import React from 'react';
import * as THREE from 'three';
import {Box, Cyl, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, rand, Screen, Sky} from '../../kit';

export const meta: ObjectMeta = {
  name: 'night_street',
  kind: 'set',
  description: 'Wide downtown avenue at night: glass towers with lit office windows, glowing billboards (headline on the big one), crosswalk, traffic lights, tail-lights receding',
};

const OFFICE = ['#cfe6ff', '#fff2d0', '#9fd0ff', '#ffe0a0', '#e6f4ff'];
const TOWERS = ['#141a2e', '#1a1830', '#10202a', '#1c1c26', '#181f36'];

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

const towerCache: Record<string, THREE.CanvasTexture> = {};
const towerTex = (seed: number, w: number, h: number, wall: string) => {
  const key = `${seed}-${w.toFixed(1)}-${h.toFixed(1)}`;
  if (towerCache[key]) return towerCache[key];
  const ppu = 24;
  const c = document.createElement('canvas');
  c.width = Math.round(w * ppu);
  c.height = Math.round(h * ppu);
  const g = c.getContext('2d')!;
  g.fillStyle = wall;
  g.fillRect(0, 0, c.width, c.height);
  const cols = Math.max(3, Math.floor(w / 0.7));
  const rows = Math.max(3, Math.floor(h / 0.9));
  const cw = c.width / cols;
  const rh = c.height / rows;
  for (let r = 0; r < rows; r++) {
    // whole floors tend to be lit together (offices)
    const floorLit = rand(seed * 7 + r) < 0.5;
    for (let k = 0; k < cols; k++) {
      const s = seed * 131 + r * 17 + k * 5;
      const lit = floorLit ? rand(s) < 0.85 : rand(s) < 0.12;
      g.fillStyle = lit ? OFFICE[Math.floor(rand(s + 1) * OFFICE.length)] : '#0b1222';
      g.fillRect(k * cw + cw * 0.1, r * rh + rh * 0.12, cw * 0.8, rh * 0.7);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  towerCache[key] = tex;
  return tex;
};

const TexPlane: React.FC<{tex: THREE.Texture; w: number; h: number; position: [number, number, number]; rotation?: [number, number, number]}> = ({tex, w, h, position, rotation}) => (
  <mesh position={position} rotation={rotation}>
    <planeGeometry args={[w, h]} />
    <meshBasicMaterial map={tex} toneMapped={false} />
  </mesh>
);

let roadTex: THREE.CanvasTexture | null = null;
const getRoad = () => {
  if (roadTex) return roadTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1b1d28';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#d8d8d0';
  // lane dashes at x = ±1.8 (road 12 wide → 256px)
  [-1.8, 1.8].forEach((x) => g.fillRect(128 + (x / 12) * 256 - 2, 0, 4, 140));
  g.fillStyle = '#e8b13a';
  [-0.12, 0.12].forEach((x) => g.fillRect(128 + (x / 12) * 256 - 1.5, 0, 3, 256));
  roadTex = new THREE.CanvasTexture(c);
  roadTex.colorSpace = THREE.SRGBColorSpace;
  roadTex.wrapT = THREE.RepeatWrapping;
  roadTex.repeat.set(1, 12);
  roadTex.anisotropy = 8;
  return roadTex;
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

const FX = 6.6; // tower facade line

type Tw = {z: number; L: number; h: number; i: number};
const towers = (seed: number): Tw[] => {
  const out: Tw[] = [];
  let z = 2;
  let i = 0;
  while (z > -54) {
    const L = 6 + rand(seed + i) * 4;
    out.push({z: z - L / 2, L, h: 14 + rand(seed + i * 3 + 9) * 16, i});
    z -= L + 1.2;
    i++;
  }
  return out;
};

const ADS = [
  {t: 'SALE', s: '50% OFF', bg: '#ff2d7a', fg: '#ffffff'},
  {t: 'FIZZ', s: 'ICE COLD', bg: '#1fd0ff', fg: '#0a1030'},
  {t: 'NEW', s: 'PHONE X', bg: '#ffd23f', fg: '#1a1030'},
  {t: 'MOVIE', s: 'TONIGHT', bg: '#7b4fd6', fg: '#ffffff'},
];

export default function NightAvenue({t, text}: ObjectProps) {
  const sides: Array<[1 | -1, Tw[]]> = [
    [-1, towers(5)],
    [1, towers(23)],
  ];
  const walk = Math.floor(t / 2.5) % 2 === 0;
  return (
    <group>
      <color attach="background" args={['#0b0f24']} />
      <Sky top={'#05071a'} bottom={'#3a2350'} />
      <Lights mood="night" t={t} />

      {/* road with lane markings (glossy wet) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -24]}>
        <planeGeometry args={[12, 60]} />
        <meshStandardMaterial map={getRoad()} roughness={0.2} metalness={0.45} />
      </mesh>
      {/* sidewalks */}
      {[-1, 1].map((s) => (
        <Box key={s} size={[2.4, 0.16, 62]} position={[s * 7.2, 0.08, -24]} color={'#2b2e3c'} radius={0} />
      ))}
      {/* crosswalk under the characters + a far one */}
      {[0, -30].map((z) =>
        Array.from({length: 9}).map((_, k) => (
          <Box key={`${z}${k}`} size={[0.6, 0.025, 3.2]} position={[-5 + k * 1.25, 0.012, z]} color={'#d9d9d2'} radius={0} />
        )),
      )}
      <Box size={[12, 0.02, 0.25]} position={[0, 0.011, -2.1]} color={'#d9d9d2'} radius={0} />

      {/* towers */}
      {sides.map(([s, list]) =>
        list.map((b) => {
          const seed = (s > 0 ? 60 : 10) + b.i;
          const wall = TOWERS[(b.i + (s > 0 ? 2 : 0)) % TOWERS.length];
          const tex = towerTex(seed, b.L - 0.4, b.h - 3.2, wall);
          const rotY = (-s * Math.PI) / 2;
          const ad = ADS[(b.i + (s > 0 ? 2 : 0)) % ADS.length];
          const neon = ['#ff3d8b', '#3df2ff', '#ffd23f', '#5cffa0'][(b.i + (s > 0 ? 1 : 0)) % 4];
          return (
            <group key={`${s}${b.i}`}>
              <Box size={[6, b.h, b.L]} position={[s * (FX + 3), b.h / 2, b.z]} color={wall} radius={0} />
              <TexPlane tex={tex} w={b.L - 0.4} h={b.h - 3.2} position={[s * (FX - 0.01), 3.2 + (b.h - 3.2) / 2, b.z]} rotation={[0, rotY, 0]} />
              <TexPlane tex={tex} w={5.6} h={b.h - 3.2} position={[s * (FX + 3), 3.2 + (b.h - 3.2) / 2, b.z + b.L / 2 + 0.01]} />
              {/* lobby glow + neon trim */}
              <Shop seed={seed} glow={['#ffd59a', '#bfe4ff', '#ffc070'][b.i % 3]} w={b.L * 0.85} h={2.7} position={[s * (FX - 0.02), 1.45, b.z]} rotation={[0, rotY, 0]} />
              <Box size={[0.1, 0.1, b.L]} position={[s * (FX - 0.05), 3.0, b.z]} color={neon} emissive={neon} emissiveIntensity={1.6} radius={0} />
              {/* billboard on the tower side (every other tower) */}
              {b.i % 2 === 0 && b.z > -45 && (
                <Screen w={b.L * 0.7} h={2.6} text={ad.t} sub={ad.s} bg={ad.bg} fg={ad.fg} frame={'#0c0c14'} position={[s * (FX - 0.12), 6.2 + rand(seed) * 2, b.z]} rotation={[0, rotY, 0]} />
              )}
              {/* rooftop beacon */}
              <Glow r={0.25} position={[s * (FX + 3), b.h + 0.3, b.z]} color={'#ff2a2a'} intensity={Math.sin(t * 3 + b.i) > 0 ? 1 : 0.15} />
            </group>
          );
        }),
      )}

      {/* big headline billboard at the end of the avenue */}
      <group position={[0, 0, -50]}>
        <Box size={[16, 22, 3]} position={[0, 11, -2]} color={'#121629'} radius={0} />
        <TexPlane tex={towerTex(777, 15, 9, '#121629')} w={15} h={9} position={[0, 17, -0.49]} />
        <Screen w={10} h={5} text={text || 'BIG CITY'} sub="TONIGHT ONLY" bg={'#ff2d7a'} fg={'#ffffff'} frame={'#0c0c14'} position={[0, 7.6, -0.3]} />
        <Pool p={[0, 7.6, 0.2]} w={18} l={10} color={'#ff2d7a'} o={0.25} up />
      </group>

      {/* street lamps along both kerbs, arms reaching over the road */}
      {[-9, -17, -25, -33, -41].map((z, i) => {
        const s = i % 2 ? 1 : -1;
        return (
          <group key={z} position={[s * 5.5, 0.16, z]}>
            <Cyl r={0.08} h={6.2} position={[0, 3.1, 0]} color={'#2a2d38'} />
            <Box size={[1.8, 0.1, 0.12]} position={[-s * 0.9, 6.2, 0]} color={'#2a2d38'} radius={0.02} />
            <Box size={[0.6, 0.12, 0.3]} position={[-s * 1.7, 6.1, 0]} color={'#fff1c8'} emissive={'#ffd98a'} emissiveIntensity={2.2} radius={0.03} />
            <Pool p={[-s * 1.7, 0.0, 1.5]} w={3.4} l={5} color={'#ffbf6a'} o={0.3} />
          </group>
        );
      })}

      {/* traffic lights at the crosswalk */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 5.6, 0.16, -2.6]}>
          <Cyl r={0.08} h={4.4} position={[0, 2.2, 0]} color={'#22252e'} />
          <Box size={[2.6, 0.1, 0.1]} position={[-s * 1.3, 4.3, 0]} color={'#22252e'} radius={0.02} />
          <Box size={[0.38, 1.0, 0.3]} position={[-s * 2.4, 3.8, 0]} color={'#15171e'} radius={0.06} />
          <Glow r={0.13} position={[-s * 2.4, 4.1, 0.17]} color={'#ff3030'} intensity={walk ? 1 : 0.15} />
          <Glow r={0.13} position={[-s * 2.4, 3.5, 0.17]} color={'#3dff8a'} intensity={walk ? 0.15 : 1} />
          {/* pedestrian signal facing the camera */}
          <Box size={[0.42, 0.42, 0.2]} position={[0, 2.5, 0.1]} color={'#15171e'} radius={0.04} />
          <Label text={walk ? 'WALK' : 'WAIT'} w={0.34} h={0.18} bg={'#000000'} color={walk ? '#bfffd8' : '#ff8a3d'} position={[0, 2.5, 0.21]} />
        </group>
      ))}

      {/* cars driving away (tail lights) and coming (headlights) */}
      {[
        [-3.4, -10, 1, '#c8ccd6'],
        [3.2, -18, -1, '#3a4a6a'],
        [-1.0, -24, 1, '#8a2a33'],
        [1.2, -36, -1, '#d8d0b0'],
      ].map(([x, z0, dir, col], i) => {
        const z = (z0 as number) - t * 2.2 * (dir as number);
        const front = (dir as number) < 0;
        return (
          <group key={i} position={[x as number, 0, z]}>
            <Box size={[1.6, 0.6, 3.2]} position={[0, 0.5, 0]} color={col as string} radius={0.15} metal />
            <Box size={[1.4, 0.5, 1.7]} position={[0, 1.0, 0.1]} color={'#1a2030'} radius={0.15} />
            {[-0.55, 0.55].map((dx) => (
              <Glow key={dx} r={0.13} position={[dx, 0.6, 1.62]} color={front ? '#fff6d8' : '#ff2020'} intensity={0.95} />
            ))}
            <Pool p={[0, 0.02, 3.2]} w={1.8} l={4} color={front ? '#fff2c0' : '#ff2a2a'} o={0.3} />
          </group>
        );
      })}

      {/* coloured light pools (max 4) */}
      <pointLight position={[-4.6, 5, -6]} color={'#ff3d8b'} intensity={40} distance={14} decay={2} />
      <pointLight position={[4.6, 5, -10]} color={'#3df2ff'} intensity={40} distance={14} decay={2} />
      <pointLight position={[-3.8, 5.6, -9]} color={'#ffcf8a'} intensity={35} distance={12} decay={2} />
      <pointLight position={[0, 7.6, -45]} color={'#ff2d7a'} intensity={60} distance={16} decay={2} />
      <Label text="5TH AVE" w={1.6} h={0.36} bg={'#1d6b3a'} color={palette.white} position={[5.6, 4.7, -2.5]} />
    </group>
  );
}
