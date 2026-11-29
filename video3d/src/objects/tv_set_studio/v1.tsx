import React from 'react';
import * as THREE from 'three';
import {Box, Cyl, Floor, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, rand, Sphere, Torus, V3, wave} from '../../kit';

export const meta: ObjectMeta = {
  name: 'tv_set_studio',
  kind: 'set',
  description: 'Late-night talk-show stage: round riser with host desk and guest couch, giant night city-skyline backdrop with the show title in neon, lighting truss with stage lamps and soft beams, blinking APPLAUSE sign',
};

let beamTex: THREE.CanvasTexture | null = null;
const getBeamTex = () => {
  if (beamTex) return beamTex;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 128;
  const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, '#ffffff');
  gr.addColorStop(1, '#000000');
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 128);
  beamTex = new THREE.CanvasTexture(c);
  return beamTex;
};

const Beam: React.FC<{from: V3; to: V3; r: number; color: string; o?: number}> = ({from, to, r, color, o = 0.3}) => {
  const a = new THREE.Vector3(...from);
  const dir = new THREE.Vector3(...to).sub(a);
  const len = dir.length();
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize()));
  return (
    <group position={from} rotation={[e.x, e.y, e.z]}>
      <mesh position={[0, -len / 2, 0]}>
        <coneGeometry args={[r, len, 20, 1, true]} />
        <meshBasicMaterial map={getBeamTex()} color={color} transparent opacity={o} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  );
};

let skyTex: THREE.CanvasTexture | null = null;
/** night skyline backdrop: gradient sky, moon, layered buildings with lit windows, water reflection */
const getSkyline = () => {
  if (skyTex) return skyTex;
  const W = 1600;
  const H = 900;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#0d1446');
  gr.addColorStop(0.55, '#4a2a7a');
  gr.addColorStop(0.8, '#ff7a6a');
  gr.addColorStop(1, '#ffb070');
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.fillRect(rand(i + 1) * W, rand(i + 99) * H * 0.4, 3, 3);
  }
  g.fillStyle = '#fff4d6';
  g.beginPath();
  g.arc(W * 0.8, H * 0.18, 60, 0, Math.PI * 2);
  g.fill();
  const layer = (seed: number, base: number, minH: number, maxH: number, col: string, win: number) => {
    let x = -20;
    let i = 0;
    while (x < W) {
      const w = 60 + rand(seed + i) * 110;
      const h = minH + rand(seed + i + 50) * (maxH - minH);
      g.fillStyle = col;
      g.fillRect(x, base - h, w, h + 400);
      if (rand(seed + i + 7) > 0.7) {
        g.fillRect(x + w / 2 - 3, base - h - 50, 6, 50);
      }
      if (win > 0) {
        for (let wy = base - h + 14; wy < base - 10; wy += 22) {
          for (let wx = x + 10; wx < x + w - 14; wx += 18) {
            if (rand(wx * 3.1 + wy * 7.7 + seed) < win) {
              g.fillStyle = rand(wx + wy) > 0.5 ? '#ffd98a' : '#9fe0ff';
              g.fillRect(wx, wy, 9, 12);
            }
          }
        }
      }
      x += w + 6;
      i++;
    }
  };
  layer(10, H * 0.8, 120, 380, '#2a1d5a', 0.15);
  layer(40, H * 0.86, 80, 300, '#171236', 0.32);
  g.fillStyle = '#120e2c';
  g.fillRect(0, H * 0.86, W, H);
  for (let i = 0; i < 60; i++) {
    g.fillStyle = rand(i) > 0.5 ? 'rgba(255,217,138,0.5)' : 'rgba(159,224,255,0.45)';
    g.fillRect(rand(i + 3) * W, H * 0.88 + rand(i + 5) * H * 0.1, 30 + rand(i + 9) * 50, 3);
  }
  skyTex = new THREE.CanvasTexture(c);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  return skyTex;
};

const COUCH = '#e0533f';

export default function TvSetStudio({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.orange;
  const applause = Math.sin(t * Math.PI * 2.2) > -0.2 ? 1 : 0.25;
  const lampXs = [-5, -3, -1, 1, 3, 5];
  return (
    <group>
      <color attach="background" args={['#0b0e26']} />
      <Lights mood="studio" t={t} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]}>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color={'#1c2350'} roughness={0.25} metalness={0.35} />
      </mesh>
      <Floor color={'#1c2350'} color2={'#27306a'} pattern="grid" size={14} y={0.002} repeat={7} />

      {/* backdrop skyline (curved via 3 panels) */}
      <mesh position={[0, 4.8, -10]}>
        <planeGeometry args={[16, 9]} />
        <meshBasicMaterial map={getSkyline()} toneMapped={false} />
      </mesh>
      <Box size={[16.4, 0.4, 0.4]} position={[0, 9.3, -9.9]} color={'#141838'} radius={0.05} />
      {/* window mullions to read as a "big window" */}
      {[-5.3, -2.65, 2.65, 5.3].map((x) => (
        <Box key={x} size={[0.18, 9, 0.12]} position={[x, 4.8, -9.9]} color={'#141838'} radius={0.02} />
      ))}
      <Box size={[16, 0.14, 0.12]} position={[0, 3.6, -9.9]} color={'#141838'} radius={0.02} />

      {/* show title neon sign */}
      <group position={[0, 6.7, -9.6]}>
        <Box size={[6.8, 1.5, 0.15]} color={'#160c30'} radius={0.1} />
        <Label text={text || 'LATE NIGHT LIVE'} w={6.2} h={1.15} color={a} position={[0, 0, 0.09]} />
        <Box size={[6.8, 0.06, 0.06]} position={[0, -0.78, 0.08]} color={palette.glow} emissive={palette.glow} emissiveIntensity={2} radius={0} />
        <Box size={[6.8, 0.06, 0.06]} position={[0, 0.78, 0.08]} color={palette.glow} emissive={palette.glow} emissiveIntensity={2} radius={0} />
      </group>

      {/* side pillars with light strips */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 6.4, 0, -7.5]}>
          <Box size={[1.4, 9, 1.4]} position={[0, 4.5, 0]} color={'#232a5a'} radius={0.08} />
          {[-0.4, 0.4].map((x) => (
            <Box key={x} size={[0.08, 8.4, 0.05]} position={[x, 4.5, 0.72]} color={a} emissive={a} emissiveIntensity={1.4 + 0.6 * wave(t, 0.8, 1, x)} radius={0} />
          ))}
        </group>
      ))}

      {/* round stage riser */}
      <Cyl r={5} h={0.35} position={[0, 0.175, -7.2]} color={'#2c3470'} sides={48} />
      <Torus r={5} tube={0.04} position={[0, 0.3, -7.2]} rotation={[Math.PI / 2, 0, 0]} color={palette.glow} emissive={palette.glow} emissiveIntensity={1.6} />
      <Cyl r={4.7} h={0.02} position={[0, 0.36, -7.2]} color={'#6a3a2a'} sides={48} />

      {/* host desk (right) */}
      <group position={[2.9, 0.36, -5.8]} rotation={[0, -0.35, 0]}>
        <Box size={[2.6, 1.1, 1.0]} position={[0, 0.55, 0]} color={'#f2ece0'} radius={0.12} />
        <Box size={[2.8, 0.12, 1.2]} position={[0, 1.14, 0]} color={palette.wood} radius={0.05} />
        <Box size={[2.4, 0.16, 0.02]} position={[0, 0.55, 0.51]} color={a} emissive={a} emissiveIntensity={0.9} radius={0} />
        <Cyl r={0.12} h={0.22} position={[0.7, 1.31, 0.1]} color={palette.blue} />
        <Box size={[0.4, 0.04, 0.3]} position={[-0.5, 1.22, 0.1]} color={palette.white} radius={0.01} />
        <Cyl r={0.03} h={0.4} position={[-0.1, 1.4, 0.2]} rotation={[0.4, 0, 0]} color={palette.dark} />
        {/* host chair */}
        <Box size={[0.8, 1.3, 0.2]} position={[0, 1.2, -0.8]} color={palette.dark} radius={0.1} />
      </group>

      {/* guest couch (left) */}
      <group position={[-2.9, 0.36, -6.2]} rotation={[0, 0.4, 0]}>
        <Box size={[3.0, 0.5, 1.1]} position={[0, 0.35, 0]} color={COUCH} radius={0.15} />
        <Box size={[3.0, 0.9, 0.35]} position={[0, 0.85, -0.42]} color={COUCH} radius={0.15} />
        {[-1, 1].map((s) => (
          <Box key={s} size={[0.35, 0.75, 1.1]} position={[s * 1.4, 0.55, 0]} color={'#c9432f'} radius={0.14} />
        ))}
        {[-0.62, 0.62].map((x) => (
          <Box key={x} size={[1.2, 0.18, 0.9]} position={[x, 0.66, 0.05]} color={'#f06a52'} radius={0.08} />
        ))}
        <Box size={[0.45, 0.45, 0.15]} position={[-0.95, 0.95, -0.15]} rotation={[0, 0, 0.2]} color={palette.yellow} radius={0.1} />
      </group>
      {/* coffee table + plant */}
      <group position={[-0.4, 0.36, -4.9]}>
        <Cyl r={0.5} h={0.08} position={[0, 0.5, 0]} color={'#e8f4ff'} opacity={0.7} />
        <Cyl r={0.06} h={0.5} position={[0, 0.25, 0]} color={palette.steel} metal />
        <Cyl r={0.08} h={0.2} position={[0.15, 0.64, 0]} color={palette.white} />
      </group>
      <group position={[-5.2, 0, -5.2]}>
        <Cyl r={0.35} rBottom={0.28} h={0.7} position={[0, 0.35, 0]} color={palette.white} />
        {[0, 1, 2, 3, 4].map((k) => (
          <Sphere key={k} r={0.38} position={[Math.cos(k * 1.3) * 0.25, 1.0 + k * 0.2, Math.sin(k * 1.3) * 0.2]} color={k % 2 ? '#3fb950' : '#2e9a42'} />
        ))}
      </group>

      {/* lighting truss + lamps + soft beams */}
      <Box size={[13, 0.3, 0.3]} position={[0, 9.2, -6]} color={'#3a3f50'} radius={0.04} />
      <Box size={[13, 0.3, 0.3]} position={[0, 9.2, -4.2]} color={'#3a3f50'} radius={0.04} />
      {lampXs.map((x, i) => {
        const col = i % 3 === 1 ? '#ffd9a0' : i % 3 === 2 ? '#a8c8ff' : '#ffffff';
        return (
          <group key={x}>
            <Cyl r={0.22} rTop={0.16} h={0.5} position={[x, 8.85, -5.1]} rotation={[0.45, 0, 0]} color={palette.ink} />
            <Glow r={0.2} position={[x, 8.65, -4.95]} color={col} intensity={1} />
            <Beam from={[x, 8.65, -5]} to={[x * 0.6 + wave(t, 0.15, 0.4, i), 0.3, -6.5]} r={1.2} color={col} o={0.12} />
          </group>
        );
      })}

      {/* applause sign */}
      <group position={[0, 8.2, -7.5]}>
        <Box size={[2.6, 0.75, 0.25]} color={palette.ink} radius={0.08} />
        <Box size={[2.35, 0.55, 0.04]} position={[0, 0, 0.13]} color={'#3a0a10'} emissive={palette.red} emissiveIntensity={applause * 1.6} radius={0.04} />
        <Label text="APPLAUSE" w={2.1} h={0.42} color={applause > 0.5 ? '#ffffff' : '#7a3a40'} position={[0, 0, 0.16]} />
        {[-0.8, 0.8].map((x) => (
          <Cyl key={x} r={0.02} h={0.6} position={[x, 0.65, 0]} color={palette.gray} />
        ))}
      </group>

      <pointLight position={[0, 6, -4]} color={'#ffffff'} intensity={40} distance={14} decay={2} />
      <pointLight position={[-4, 4, -6]} color={'#ff9ad0'} intensity={20} distance={10} decay={2} />
      <pointLight position={[4, 4, -6]} color={'#8ad8ff'} intensity={20} distance={10} decay={2} />
    </group>
  );
}
