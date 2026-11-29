import React from 'react';
import * as THREE from 'three';
import {Box, Capsule, Cyl, Floor, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, rand, Sky, Sphere, Stars, Stick, V3, wave} from '../../kit';

export const meta: ObjectMeta = {
  name: 'red_carpet',
  kind: 'set',
  description: 'Movie premiere at night: red carpet runway between velvet ropes to a glowing theatre entrance with a bulb marquee showing the headline, star photo wall, flashing paparazzi cameras, searchlights sweeping the sky',
};

const GOLD = '#f2b632';

// ── local helpers ──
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

/** additive light cone from `from` toward `to` (apex at `from`) */
const Beam: React.FC<{from: V3; to: V3; r: number; color: string; o?: number}> = ({from, to, r, color, o = 0.3}) => {
  const a = new THREE.Vector3(...from);
  const dir = new THREE.Vector3(...to).sub(a);
  const len = dir.length();
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize()));
  return (
    <group position={from} rotation={[e.x, e.y, e.z]}>
      <mesh position={[0, -len / 2, 0]}>
        <coneGeometry args={[r, len, 24, 1, true]} />
        <meshBasicMaterial map={getBeamTex()} color={color} transparent opacity={o} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  );
};

const starShape = (() => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.42 : 1;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return s;
})();

const Star: React.FC<{position?: V3; rotation?: V3; scale?: number; color?: string; glow?: number}> = ({position, rotation, scale = 1, color = GOLD, glow = 0.4}) => (
  <mesh position={position} rotation={rotation} scale={scale}>
    <extrudeGeometry args={[starShape, {depth: 0.15, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2}]} />
    <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow} roughness={0.35} metalness={0.4} />
  </mesh>
);

let wallTex: THREE.CanvasTexture | null = null;
/** step-and-repeat photo wall: navy with gold stars + small words */
const getWallTex = () => {
  if (wallTex) return wallTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 416;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1c2556';
  g.fillRect(0, 0, 512, 416);
  const star = (x: number, y: number, r: number, col: string) => {
    g.fillStyle = col;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? r * 0.42 : r;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
  };
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let r = 0; r < 6; r++) {
    for (let k = 0; k < 5; k++) {
      const x = 52 + k * 102 + (r % 2) * 51;
      const y = 36 + r * 70;
      if ((r + k) % 2 === 0) star(x, y, 22, '#ffd23f');
      else {
        g.fillStyle = '#ffffff';
        g.font = '800 20px Arial, sans-serif';
        g.fillText('PREMIERE', x, y);
      }
    }
  }
  wallTex = new THREE.CanvasTexture(c);
  wallTex.colorSpace = THREE.SRGBColorSpace;
  return wallTex;
};

let fanTex: THREE.CanvasTexture | null = null;
/** silhouettes of fans with raised arms (transparent background) */
const getFanTex = () => {
  if (fanTex) return fanTex;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const g = c.getContext('2d')!;
  const cols = ['#3b2a5c', '#4a2f66', '#33264f', '#55357a'];
  for (let i = 0; i < 34; i++) {
    const x = 12 + i * 30 + rand(i + 3) * 10;
    const h = 120 + rand(i + 9) * 50;
    g.fillStyle = cols[i % cols.length];
    g.beginPath();
    g.arc(x, 192 - h, 13, 0, Math.PI * 2);
    g.fill();
    g.fillRect(x - 15, 192 - h + 12, 30, h);
    if (rand(i + 20) > 0.45) {
      g.lineWidth = 7;
      g.strokeStyle = g.fillStyle as string;
      g.beginPath();
      g.moveTo(x + 12, 192 - h + 22);
      g.lineTo(x + 22, 192 - h - 22);
      g.stroke();
      // phone screen glow
      g.fillStyle = '#e8f4ff';
      g.fillRect(x + 17, 192 - h - 34, 10, 14);
    }
  }
  fanTex = new THREE.CanvasTexture(c);
  fanTex.colorSpace = THREE.SRGBColorSpace;
  return fanTex;
};

const Fans: React.FC<{position: V3; rotation?: V3; w: number; h: number; t: number; phase: number}> = ({position, rotation, w, h, t, phase}) => (
  <mesh position={[position[0], position[1] + Math.abs(Math.sin(t * 4 + phase)) * 0.06, position[2]]} rotation={rotation}>
    <planeGeometry args={[w, h]} />
    <meshBasicMaterial map={getFanTex()} transparent alphaTest={0.4} toneMapped={false} />
  </mesh>
);

const Post: React.FC<{position: V3}> = ({position}) => (
  <group position={position}>
    <Cyl r={0.2} rTop={0.12} h={0.08} position={[0, 0.04, 0]} color={GOLD} metal />
    <Cyl r={0.045} h={1.0} position={[0, 0.55, 0]} color={GOLD} metal />
    <Sphere r={0.09} position={[0, 1.08, 0]} color={GOLD} metal />
  </group>
);

/** sagging velvet rope between two post tops */
const Rope: React.FC<{a: V3; b: V3}> = ({a, b}) => {
  const m: V3 = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 0.28, (a[2] + b[2]) / 2];
  return (
    <>
      <Stick from={a} to={m} r={0.04} color={'#9e1030'} />
      <Stick from={m} to={b} r={0.04} color={'#9e1030'} />
    </>
  );
};

const Photographer: React.FC<{position: V3; rotY: number; t: number; i: number; body: string}> = ({position, rotY, t, i, body}) => {
  const flash = rand(Math.floor(t * 7) + i * 37) > 0.72 ? 1 : 0;
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <Capsule r={0.32} h={0.9} position={[0, 0.78, 0]} color={body} />
      <Sphere r={0.27} position={[0, 1.72, 0]} color={'#2a2238'} />
      <Box size={[0.36, 0.26, 0.24]} position={[0, 1.62, 0.36]} color={palette.ink} radius={0.04} />
      <Cyl r={0.08} h={0.2} position={[0, 1.6, 0.52]} rotation={[Math.PI / 2, 0, 0]} color={palette.dark} />
      <Box size={[0.2, 0.12, 0.08]} position={[0, 1.86, 0.38]} color={flash ? '#ffffff' : palette.gray} emissive={'#ffffff'} emissiveIntensity={flash * 3} radius={0.02} />
      {flash > 0 && <Glow r={0.45} position={[0, 1.86, 0.5]} color={'#f4f8ff'} intensity={0.85} />}
    </group>
  );
};

export default function RedCarpet({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.yellow;
  const bulbs: V3[] = [];
  for (let i = 0; i < 13; i++) {
    const x = -3.0 + i * 0.5;
    bulbs.push([x, 0.95, 0.12], [x, -0.95, 0.12]);
  }
  for (let j = 0; j < 3; j++) bulbs.push([-3.25, -0.5 + j * 0.5, 0.12], [3.25, -0.5 + j * 0.5, 0.12]);
  const posts: [number, number][] = [];
  for (const s of [-1, 1]) for (const z of [-1.6, -3.6, -5.6, -7.6]) posts.push([s * 1.75, z]);
  return (
    <group>
      <color attach="background" args={['#120a2a']} />
      <Sky top={'#0a0620'} bottom={'#4a1d5c'} />
      <Stars count={500} radius={50} size={0.22} t={t} />
      <Lights mood="night" t={t} />
      <Floor color={'#2c2338'} />

      {/* searchlights sweeping the sky (behind the theatre) */}
      {[-1, 1].map((s, i) => {
        const sx = s * 4.3;
        const tx = sx + s * 3 + wave(t, 0.18, 7, i * 2.1);
        return (
          <group key={s}>
            <Beam from={[sx, 9.6, -12.5]} to={[tx, 30, -24]} r={2.4} color={'#cfe4ff'} o={0.28} />
            <Glow r={0.55} position={[sx, 9.6, -12.3]} color={'#eaf4ff'} intensity={0.9} />
          </group>
        );
      })}
      <Beam from={[0, 10.4, -13]} to={[wave(t, 0.13, 9, 1), 30, -26]} r={2.2} color={'#ffd9a8'} o={0.22} />

      {/* theatre facade */}
      <Box size={[13, 9.4, 1]} position={[0, 4.7, -12]} color={'#3a2754'} radius={0.05} />
      <Box size={[13.4, 0.5, 1.3]} position={[0, 9.45, -11.9]} color={'#2a1a40'} radius={0.05} />
      <Box size={[13.2, 0.18, 0.2]} position={[0, 9.0, -11.42]} color={GOLD} emissive={GOLD} emissiveIntensity={0.6} radius={0.03} />
      {/* rooftop star */}
      <Star position={[0, 10.9, -12.1]} scale={1.05} glow={0.7} />
      <Glow r={1.6} position={[0, 10.9, -11.7]} color={'#ffe08a'} intensity={0.22} />
      {/* columns */}
      {[-5.2, -3.9, 3.9, 5.2].map((x) => (
        <group key={x}>
          <Cyl r={0.32} h={6.4} position={[x, 3.4, -11.2]} color={'#efe6d2'} />
          <Box size={[0.9, 0.3, 0.9]} position={[x, 6.7, -11.2]} color={GOLD} radius={0.05} />
          <Box size={[0.9, 0.3, 0.9]} position={[x, 0.15, -11.2]} color={'#d9cdb4'} radius={0.05} />
        </group>
      ))}
      {/* glowing entrance */}
      <Box size={[3.6, 4.2, 0.1]} position={[0, 2.1, -11.46]} color={'#fff1c4'} emissive={'#ffcf6a'} emissiveIntensity={1.6} radius={0.05} />
      <Box size={[0.1, 4.0, 0.12]} position={[0, 2.0, -11.38]} color={'#c08a2a'} radius={0.02} />
      <Glow r={2.6} position={[0, 2.2, -10.9]} color={'#ffcf6a'} intensity={0.3} />
      {/* steps */}
      <Box size={[5, 0.18, 1.2]} position={[0, 0.09, -10.6]} color={'#d9cdb4'} radius={0.03} />
      <Box size={[4.4, 0.18, 0.8]} position={[0, 0.27, -10.9]} color={'#e8dec8'} radius={0.03} />
      {/* poster boxes */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 4.55, 2.6, -11.42]}>
          <Box size={[0.95, 1.5, 0.1]} color={GOLD} radius={0.03} />
          <Box size={[0.78, 1.32, 0.04]} position={[0, 0, 0.05]} color={s < 0 ? palette.navy : '#7a1f3a'} emissive={s < 0 ? palette.blue : palette.red} emissiveIntensity={0.5} radius={0.02} />
          <Star position={[0, 0.15, 0.08]} scale={0.25} color={palette.white} glow={0.8} />
        </group>
      ))}

      {/* marquee with chasing bulbs */}
      <group position={[0, 5.6, -11.1]}>
        <Box size={[7, 2.3, 0.3]} color={palette.ink} radius={0.08} />
        <Box size={[6.2, 1.5, 0.04]} position={[0, 0, 0.15]} color={'#fff6dc'} emissive={'#fff1c4'} emissiveIntensity={0.9} radius={0.03} />
        <Label text={text || 'PREMIERE'} w={5.8} h={1.25} color={'#c8102e'} position={[0, 0, 0.18]} glow={false} />
        {bulbs.map((p, i) => {
          const on = (i + Math.floor(t * 6)) % 3 === 0 ? 1 : 0.35;
          return <Glow key={i} r={0.1} position={p} color={a} intensity={on} />;
        })}
        <Box size={[7.6, 0.25, 1.4]} position={[0, -1.3, 0.5]} color={'#2a1a40'} radius={0.05} />
      </group>

      {/* red carpet runway */}
      <Box size={[2.6, 0.03, 15]} position={[0, 0.015, -3.3]} color={'#c8102e'} radius={0} />
      {[-1, 1].map((s) => (
        <Box key={s} size={[0.08, 0.035, 15]} position={[s * 1.3, 0.018, -3.3]} color={GOLD} radius={0} />
      ))}
      {/* walk-of-fame stars beside the carpet */}
      {[[-2.6, -2.2], [2.6, -3.4], [-2.7, -6.2], [2.6, -7.6]].map(([x, z], i) => (
        <Star key={i} position={[x, 0.02, z]} rotation={[-Math.PI / 2, 0, 0]} scale={0.38} color={'#ff6fae'} glow={0.5} />
      ))}

      {/* velvet rope posts */}
      {posts.map(([x, z], i) => (
        <Post key={i} position={[x, 0, z]} />
      ))}
      {[-1, 1].map((s) =>
        [-1.6, -3.6, -5.6].map((z) => <Rope key={`${s}${z}`} a={[s * 1.75, 1.05, z]} b={[s * 1.75, 1.05, z - 2]} />),
      )}

      {/* fans behind the ropes */}
      <Fans position={[-3.4, 1.1, -8.4]} w={4.2} h={2.0} t={t} phase={0} />
      <Fans position={[3.4, 1.1, -8.6]} w={4.2} h={2.0} t={t} phase={1.3} />

      {/* star photo wall (left) */}
      <group position={[-3.7, 0, -4.3]} rotation={[0, 0.55, 0]}>
        <Box size={[3.4, 2.9, 0.12]} position={[0, 1.55, -0.07]} color={palette.ink} radius={0.03} />
        <mesh position={[0, 1.55, 0]}>
          <planeGeometry args={[3.2, 2.7]} />
          <meshStandardMaterial map={getWallTex()} emissive={'#ffffff'} emissiveMap={getWallTex()} emissiveIntensity={0.35} />
        </mesh>
        {[-1.5, 1.5].map((x) => (
          <Cyl key={x} r={0.05} h={3.0} position={[x, 1.5, -0.1]} color={palette.steel} metal />
        ))}
      </group>

      {/* paparazzi with blinking flashes */}
      <Photographer position={[3.3, 0, -2.4]} rotY={-1.2} t={t} i={0} body={'#2c3550'} />
      <Photographer position={[3.9, 0, -3.9]} rotY={-1.0} t={t} i={1} body={'#3c2a48'} />
      <Photographer position={[3.4, 0, -5.4]} rotY={-0.8} t={t} i={2} body={'#26304a'} />
      <Photographer position={[-3.0, 0, -6.8]} rotY={0.7} t={t} i={3} body={'#3a2f45'} />

      {/* floor light pools */}
      <Glow r={1.4} position={[0, 0.05, -9.6]} color={'#ffcf6a'} intensity={0.25} />

      <pointLight position={[0, 3.2, -9.2]} color={'#ffcf8a'} intensity={40} distance={12} decay={2} />
      <pointLight position={[-3.0, 3.5, -2.5]} color={'#ff7ac0'} intensity={18} distance={9} decay={2} />
      <pointLight position={[3.0, 3.5, -3.0]} color={'#9fc4ff'} intensity={18} distance={9} decay={2} />
    </group>
  );
}
