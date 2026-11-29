import React from 'react';
import * as THREE from 'three';
import {Box, Capsule, Cone, Cyl, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, rand, Sphere, Stick, Torus} from '../../kit';

export const meta: ObjectMeta = {
  name: 'kiosk_window',
  kind: 'set',
  description: 'Hole-in-the-wall kiosk at night: a small window booth glowing warmly from inside (counter, lucky cat figurine, neon OPEN sign) in a shadowy wall with pipes, potted plant and a parked bicycle',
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

let plaster: THREE.CanvasTexture | null = null;
const getPlaster = () => {
  if (plaster) return plaster;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#8a8478';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 220; i++) {
    const v = rand(i) > 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.06)';
    g.fillStyle = v;
    g.fillRect(rand(i + 300) * 128, rand(i + 600) * 128, 2 + rand(i + 900) * 10, 2 + rand(i + 1200) * 6);
  }
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.fillRect(0, 126, 128, 2); // panel seam
  plaster = new THREE.CanvasTexture(c);
  plaster.colorSpace = THREE.SRGBColorSpace;
  plaster.wrapS = plaster.wrapT = THREE.RepeatWrapping;
  plaster.repeat.set(2, 2);
  return plaster;
};

const WallBox: React.FC<{size: [number, number, number]; position: [number, number, number]}> = ({size, position}) => (
  <mesh position={position}>
    <boxGeometry args={size} />
    <meshStandardMaterial map={getPlaster()} color={'#55525a'} roughness={0.95} />
  </mesh>
);

const WZ = -3.4; // wall front face
const OW = 3.4; // opening width
const OB = 1.25; // opening bottom
const OT = 3.6; // opening top

export default function KioskWindow({t, text, accent}: ObjectProps) {
  const a = accent ?? '#ff3d4a';
  const neon = rand(Math.floor(t * 8) + 3) > 0.1 ? 1 : 0.35;
  const paw = Math.sin(t * 3) * 0.5;
  return (
    <group>
      <color attach="background" args={['#07080e']} />
      <fog attach="fog" args={['#07080e', 12, 30]} />
      <Lights mood="night" t={t} />

      {/* wet pavement */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[30, 24]} />
        <meshStandardMaterial color={'#30323b'} roughness={0.4} metalness={0.1} />
      </mesh>
      <Box size={[16, 0.12, 0.5]} position={[0, 0.06, WZ + 0.25]} color={'#34343a'} radius={0} />

      {/* the wall, built around the window opening */}
      <WallBox size={[7, 9, 0.5]} position={[-OW / 2 - 3.5, 4.5, WZ - 0.25]} />
      <WallBox size={[7, 9, 0.5]} position={[OW / 2 + 3.5, 4.5, WZ - 0.25]} />
      <WallBox size={[OW, OB, 0.5]} position={[0, OB / 2, WZ - 0.25]} />
      <WallBox size={[OW, 9 - OT, 0.5]} position={[0, OT + (9 - OT) / 2, WZ - 0.25]} />

      {/* booth interior (warm) */}
      <group position={[0, 0, WZ - 0.5]}>
        <Box size={[OW + 0.4, 3.2, 0.1]} position={[0, OB + 1.4, -1.9]} color={'#e8a868'} emissive={'#ff9a40'} emissiveIntensity={0.35} radius={0} />
        {[-1, 1].map((s) => (
          <Box key={s} size={[0.1, 3.2, 2]} position={[s * (OW / 2 + 0.15), OB + 1.4, -0.95]} color={'#d08850'} radius={0} />
        ))}
        <Box size={[OW + 0.4, 0.1, 2]} position={[0, OT + 0.1, -0.95]} color={'#b07040'} radius={0} />
        {/* shelves with jars */}
        {[2.1, 2.9].map((y, r) => (
          <group key={y}>
            <Box size={[2.6, 0.06, 0.4]} position={[-0.3, y, -1.7]} color={'#7a4a28'} radius={0} />
            {Array.from({length: 6}).map((_, k) => (
              <Cyl key={k} r={0.11} h={0.3} position={[-1.4 + k * 0.42, y + 0.18, -1.7]} color={[palette.yellow, palette.red, palette.green, palette.orange, palette.white, palette.pink][(k + r * 2) % 6]} sides={14} />
            ))}
          </group>
        ))}
        {/* menu board */}
        <Box size={[0.8, 1.2, 0.05]} position={[1.25, OB + 1.5, -1.82]} color={'#1d2a20'} radius={0.02} />
        <Label text={'TEA\nBUNS\nSOUP'} w={0.6} h={1.0} color={'#fff6d8'} position={[1.25, OB + 1.5, -1.79]} />
        {/* hanging bulb */}
        <Stick from={[0.4, OT + 0.05, -0.9]} to={[0.4, OT - 0.5, -0.9]} r={0.012} color={'#111111'} />
        <Sphere r={0.1} position={[0.4, OT - 0.6, -0.9]} color={'#fff6d8'} emissive={'#ffd88a'} emissiveIntensity={3} />
        <Glow r={0.22} position={[0.4, OT - 0.6, -0.9]} color={'#ffcf70'} intensity={0.5} />
      </group>
      {/* noren curtain */}
      {[-1.2, -0.4, 0.4, 1.2].map((x, i) => (
        <Box key={x} size={[0.74, 0.55, 0.03]} position={[x, OT - 0.3, WZ - 0.05]} rotation={[0.05 * Math.sin(t * 1.5 + i), 0, 0]} color={'#1f3a6a'} radius={0.01} />
      ))}
      {/* counter ledge */}
      <Box size={[OW + 0.6, 0.12, 0.8]} position={[0, OB + 0.02, WZ - 0.1]} color={'#8a5a3b'} radius={0.03} />
      {/* lucky cat figurine */}
      <group position={[-1.15, OB + 0.08, WZ - 0.1]}>
        <Capsule r={0.16} h={0.14} position={[0, 0.25, 0]} color={palette.white} />
        <Sphere r={0.16} position={[0, 0.55, 0.02]} color={palette.white} />
        <Cone r={0.05} h={0.1} position={[-0.09, 0.7, 0.02]} color={palette.white} />
        <Cone r={0.05} h={0.1} position={[0.09, 0.7, 0.02]} color={palette.white} />
        <Torus r={0.12} tube={0.025} position={[0, 0.42, 0.02]} rotation={[Math.PI / 2, 0, 0]} color={palette.red} />
        <Sphere r={0.03} position={[0, 0.39, 0.14]} color={palette.yellow} metal />
        <group position={[0.14, 0.4, 0.05]} rotation={[0, 0, -0.3 + paw]}>
          <Capsule r={0.045} h={0.18} position={[0, 0.12, 0]} color={palette.white} />
        </group>
        <Sphere r={0.022} position={[-0.05, 0.57, 0.16]} color={palette.ink} />
        <Sphere r={0.022} position={[0.05, 0.57, 0.16]} color={palette.ink} />
      </group>
      {/* small bell + tea cup on the counter */}
      <Cyl r={0.1} rTop={0.03} rBottom={0.1} h={0.1} position={[0.9, OB + 0.13, WZ + 0.05]} color={palette.yellow} metal />
      <Cyl r={0.08} rTop={0.09} rBottom={0.07} h={0.12} position={[1.3, OB + 0.14, WZ - 0.05]} color={'#e8e0d0'} />

      {/* neon OPEN sign in the window corner */}
      <group position={[-0.95, OT - 0.95, WZ - 0.25]}>
        <Box size={[0.95, 0.42, 0.04]} color={'#120608'} radius={0.04} />
        <Label text="OPEN" w={0.85} h={0.34} color={neon > 0.5 ? a : '#5a1a20'} position={[0, 0, 0.03]} />
        <Glow r={0.35} position={[0, 0, 0.05]} color={a} intensity={0.15 * neon} />
      </group>

      {/* sign board above the window */}
      <group position={[0, OT + 0.75, WZ + 0.08]}>
        <Box size={[3.0, 0.75, 0.12]} color={'#2a1a14'} radius={0.06} />
        <Label text={text || 'KIOSK'} w={2.7} h={0.55} color={'#ffd27a'} position={[0, 0, 0.07]} />
      </group>
      {/* little awning lamp */}
      <Box size={[0.24, 0.12, 0.3]} position={[0, OT + 0.25, WZ + 0.2]} color={'#1a1a1a'} radius={0.03} />

      {/* upper floor window with blinds */}
      <group position={[-2.4, 6.0, WZ + 0.01]}>
        <Box size={[1.6, 1.3, 0.04]} color={'#1a2438'} emissive={'#4a6aa0'} emissiveIntensity={0.25} radius={0} />
        {[0.4, 0.15, -0.1, -0.35].map((y) => (
          <Box key={y} size={[1.6, 0.06, 0.05]} position={[0, y, 0.02]} color={'#0c1220'} radius={0} />
        ))}
      </group>

      {/* pipes, meter box, AC */}
      <Stick from={[-2.3, 0, WZ + 0.1]} to={[-2.3, 8.5, WZ + 0.1]} r={0.08} color={'#3c4048'} />
      <Stick from={[-7, 4.6, WZ + 0.12]} to={[7, 4.6, WZ + 0.12]} r={0.06} color={'#4a4038'} />
      <Stick from={[4.1, 0, WZ + 0.1]} to={[4.1, 4.6, WZ + 0.1]} r={0.06} color={'#4a4038'} />
      <Box size={[0.55, 0.75, 0.2]} position={[-3.0, 2.6, WZ + 0.1]} color={'#5a6068'} radius={0.03} />
      <Box size={[0.3, 0.2, 0.03]} position={[-3.0, 2.75, WZ + 0.21]} color={'#d8e0c8'} radius={0} />
      <Box size={[1.0, 0.75, 0.6]} position={[2.6, 5.6, WZ + 0.3]} color={'#4c515a'} radius={0.05} />
      <Cyl r={0.25} h={0.03} position={[2.7, 5.6, WZ + 0.61]} rotation={[Math.PI / 2, 0, 0]} color={'#1e2026'} />
      {/* faded posters */}
      <Box size={[0.8, 1.1, 0.02]} position={[3.2, 2.4, WZ + 0.02]} color={'#a85a48'} radius={0} />
      <Label text={'LOST\nCAT'} w={0.6} h={0.6} color={'#f0e0c8'} position={[3.2, 2.5, WZ + 0.04]} glow={false} />
      <Box size={[0.7, 0.9, 0.02]} position={[-4.2, 2.0, WZ + 0.02]} color={'#4a6a8a'} radius={0} />

      {/* potted plant (left) */}
      <group position={[-2.6, 0, WZ + 0.5]}>
        <Cyl r={0.3} rTop={0.34} rBottom={0.24} h={0.6} position={[0, 0.3, 0]} color={'#8a4a30'} />
        {[
          [0, 0.95, 0, 0.34],
          [-0.22, 1.25, 0.05, 0.26],
          [0.2, 1.3, -0.05, 0.28],
          [0.02, 1.6, 0.02, 0.22],
        ].map(([x, y, z, r], i) => (
          <Sphere key={i} r={r} position={[x, y, z]} color={i % 2 ? '#2f6a3a' : '#24552e'} />
        ))}
      </group>

      {/* bicycle leaning on the wall (right) */}
      <group position={[3.1, 0, WZ + 0.45]} rotation={[0, 0, 0.04]}>
        {[-0.6, 0.6].map((x) => (
          <Torus key={x} r={0.42} tube={0.035} position={[x, 0.45, 0]} color={'#111216'} />
        ))}
        <Stick from={[-0.6, 0.45, 0]} to={[-0.1, 0.95, 0]} r={0.03} color={'#2a7a8a'} />
        <Stick from={[-0.1, 0.95, 0]} to={[0.5, 0.95, 0]} r={0.03} color={'#2a7a8a'} />
        <Stick from={[0.6, 0.45, 0]} to={[0.45, 1.15, 0]} r={0.03} color={'#2a7a8a'} />
        <Stick from={[-0.1, 0.45, 0]} to={[-0.1, 1.05, 0]} r={0.03} color={'#2a7a8a'} />
        <Box size={[0.3, 0.06, 0.12]} position={[-0.12, 1.1, 0]} color={'#111216'} radius={0.03} />
        <Stick from={[0.35, 1.2, -0.25]} to={[0.5, 1.15, 0.25]} r={0.02} color={'#111216'} />
      </group>

      {/* spill of warm light on the wet ground */}
      <Pool p={[0, 0.02, WZ + 1.6]} w={4.4} l={3.2} color={'#ffa040'} o={0.4} />
      <Pool p={[0.2, 0.021, 1.5]} w={1.4} l={5} color={'#ffb050'} o={0.28} />

      {/* lights (max 4) */}
      <pointLight position={[0.3, OT - 0.7, WZ - 1.2]} color={'#ffb060'} intensity={14} distance={6} decay={2} />
      <pointLight position={[0, 2.6, WZ + 1.2]} color={'#ffa850'} intensity={14} distance={8} decay={2} />
      <pointLight position={[-5, 3, 1]} color={'#4a6ad0'} intensity={14} distance={10} decay={2} />
      <pointLight position={[-0.95, OT - 0.9, WZ + 0.4]} color={a} intensity={2 * neon} distance={3} decay={2} />
    </group>
  );
}
