import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Box, Cyl, Floor, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, Particles, Plane, rand, Screen, Sphere, V3, wave} from '../../kit';

export const meta: ObjectMeta = {
  name: 'movie_theater',
  kind: 'set',
  description: 'Cosy cinema hall in the dark: huge glowing screen with the headline framed by red velvet curtains, rows of plush red seats (backs to camera) with a few audience heads, aisle lights, dusty projector beam overhead, starry ceiling',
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
  gr.addColorStop(0.6, '#777777');
  gr.addColorStop(1, '#333333');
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
        <coneGeometry args={[r, len, 4, 1, true, Math.PI / 4]} />
        <meshBasicMaterial map={getBeamTex()} color={color} transparent opacity={o} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  );
};

/** ceiling with tiny twinkling star lights (one points object) */
const Ceiling: React.FC<{t: number}> = ({t}) => {
  const base = useMemo(() => {
    const p: number[] = [];
    for (let i = 0; i < 160; i++) p.push((rand(i + 1) - 0.5) * 15, 9.45, -12 + rand(i + 300) * 14);
    return p;
  }, []);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(base), 3));
  return (
    <points geometry={g}>
      <pointsMaterial color={'#ffe9b0'} size={0.09 + 0.02 * wave(t, 0.5, 1)} sizeAttenuation toneMapped={false} />
    </points>
  );
};

const SEAT = '#c4203a';
const SEAT_DARK = '#8e1428';
const ROWS = [-2.0, -3.4, -4.8, -6.2, -7.6];
const XS = [-5.4, -4.5, -3.6, -2.7, -1.8, 1.8, 2.7, 3.6, 4.5, 5.4];

const Seat: React.FC<{position: V3; head?: string}> = ({position, head}) => (
  <group position={position}>
    <Box size={[0.82, 0.22, 0.66]} position={[0, 0.5, -0.05]} color={SEAT_DARK} radius={0.08} />
    <Box size={[0.8, 1.0, 0.2]} position={[0, 0.98, 0.3]} color={SEAT} radius={0.1} />
    {head && <Sphere r={0.3} position={[0, 1.62, 0.12]} color={head} />}
  </group>
);

export default function MovieTheater({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.yellow;
  const flick = 0.06 * (1 + wave(t, 1.7, 1)) + (rand(Math.floor(t * 5)) > 0.85 ? 0.06 : 0);
  const heads: Record<string, string> = {'1-2': '#3a2b2e', '2-7': '#2b2a3a', '3-1': '#3a3030', '3-6': '#2e2a36', '4-3': '#332833', '4-8': '#2a2f3a', '2-4': '#30282c'};
  return (
    <group>
      <color attach="background" args={['#0d0610']} />
      <Lights mood="night" t={t} />
      <Floor color={'#5a1a30'} color2={'#6a2238'} pattern="tiles" repeat={22} />
      {/* aisle runner */}
      <Box size={[2.6, 0.012, 11]} position={[0, 0.006, -6.5]} color={'#5a1a2c'} radius={0} />

      {/* back wall + screen */}
      <Plane size={[18, 11]} position={[0, 5.0, -11.2]} color={'#2a0d18'} />
      <Box size={[10.2, 5.2, 0.2]} position={[0, 4.9, -11.05]} color={palette.black} radius={0.04} />
      <Screen w={9.6} h={4.6} text={text || 'NOW SHOWING'} position={[0, 4.9, -10.9]} bg={'#e9f0ff'} fg={'#1b2a5a'} frame={palette.black} flicker={flick} />
      <Glow r={4.5} position={[0, 4.9, -10.4]} color={'#9fbfff'} intensity={0.12} />
      {/* curtains */}
      {[-1, 1].map((s) =>
        [0, 1, 2, 3, 4].map((k) => (
          <Cyl key={`${s}${k}`} r={0.24} h={7.6} position={[s * (5.0 + k * 0.38), 3.8, -10.7 + k * 0.03]} color={k % 2 ? '#a3122c' : '#c41a36'} sides={12} />
        )),
      )}
      <Box size={[13, 1.0, 0.5]} position={[0, 7.85, -10.6]} color={'#b0142e'} radius={0.1} />
      <Box size={[13, 0.14, 0.55]} position={[0, 7.3, -10.58]} color={'#f2b632'} metal radius={0.04} />
      {/* stage lip under the screen */}
      <Box size={[12, 0.6, 1.2]} position={[0, 0.3, -10.4]} color={'#2a0d18'} radius={0.04} />
      <Box size={[12, 0.06, 0.06]} position={[0, 0.58, -9.8]} color={a} emissive={a} emissiveIntensity={1.2} radius={0} />

      {/* side walls with sconces */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Plane size={[16, 10]} position={[s * 6.8, 5, -4]} rotation={[0, (-s * Math.PI) / 2, 0]} color={'#3a1222'} />
          {[-1.5, -5.5, -9].map((z) => (
            <group key={z}>
              <Box size={[0.1, 9.8, 0.8]} position={[s * 6.74, 4.9, z - 1.8]} color={'#2a0d18'} radius={0.02} />
              <Box size={[0.12, 0.6, 0.35]} position={[s * 6.7, 3.6, z]} color={'#ffcf8a'} emissive={'#ffb85c'} emissiveIntensity={1.4} radius={0.05} />
              <Glow r={0.75} position={[s * 6.55, 3.75, z]} color={'#ffb85c'} intensity={0.3} />
            </group>
          ))}
        </group>
      ))}
      {/* exit sign */}
      <group position={[-6.7, 6.2, -8.2]} rotation={[0, Math.PI / 2, 0]}>
        <Box size={[1.1, 0.42, 0.08]} color={'#0f3a1c'} radius={0.03} />
        <Label text="EXIT" w={0.9} h={0.32} color={'#5cff8a'} position={[0, 0, 0.05]} />
      </group>

      {/* ceiling */}
      <Plane size={[16, 16]} position={[0, 9.5, -4]} rotation={[Math.PI / 2, 0, 0]} color={'#14070d'} />
      <Ceiling t={t} />

      {/* seats */}
      {ROWS.map((z, r) =>
        XS.map((x, i) => <Seat key={`${r}-${i}`} position={[x, 0, z]} head={heads[`${r}-${i}`]} />),
      )}
      {/* aisle step lights */}
      {ROWS.map((z) =>
        [-1, 1].map((s) => <Box key={`${z}${s}`} size={[0.16, 0.08, 0.1]} position={[s * 1.25, 0.06, z + 0.3]} color={'#fff1c4'} emissive={a} emissiveIntensity={2.2} radius={0.02} />),
      )}
      {ROWS.map((z) => (
        <Glow key={z} r={0.35} position={[0, 0.04, z + 0.3]} color={a} intensity={0.25} />
      ))}

      {/* projector beam from the booth behind/above the camera */}
      <Beam from={[0, 8.6, 7]} to={[0, 4.9, -10.9]} r={6.4} color={'#bcd2ff'} o={0.2} />
      <Glow r={0.6} position={[0, 8.6, 7]} color={'#ffffff'} intensity={0.9} />
      <group position={[0, 0, -2]}>
        <Particles count={110} area={[5, 9, 14]} color={'#dfe8ff'} size={0.035} t={t} fall={0.05} seed={4} />
      </group>

      <pointLight position={[0, 4.5, -8]} color={'#a8c4ff'} intensity={45} distance={14} decay={2} />
      <pointLight position={[0, 3.5, 1]} color={'#ffb070'} intensity={12} distance={9} decay={2} />
    </group>
  );
}
