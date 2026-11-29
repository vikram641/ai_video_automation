import React from 'react';
import * as THREE from 'three';
import {Box, Cyl, Floor, Label, Lights, ObjectMeta, ObjectProps, palette, rand, Sphere} from '../../kit';

export const meta: ObjectMeta = {
  name: 'hallway',
  kind: 'set',
  description: 'Long government office corridor receding into the distance: numbered doors on both sides, fluorescent ceiling panels (one flickering), polished floor, benches, end door glowing with a headline sign',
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

const HW = 2.7; // half width (wall line)
const LEN = 34; // corridor length
const CEIL = 5.2;

const Door: React.FC<{s: 1 | -1; z: number; n: number; lit: boolean}> = ({s, z, n, lit}) => (
  <group position={[s * (HW - 0.02), 0, z]} rotation={[0, (-s * Math.PI) / 2, 0]}>
    {/* local frame: door faces +z (into the corridor) */}
    <Box size={[1.5, 3.25, 0.1]} position={[0, 1.62, 0]} color={'#3a3226'} radius={0.02} />
    <Box size={[1.25, 3.05, 0.1]} position={[0, 1.53, 0.04]} color={'#7a5a3a'} radius={0.02} />
    <Box size={[0.6, 0.8, 0.04]} position={[0, 2.25, 0.1]} color={lit ? '#fff0c8' : '#2a3038'} emissive={lit ? '#ffd890' : undefined} emissiveIntensity={0.9} radius={0} />
    <Sphere r={0.06} position={[0.45, 1.45, 0.14]} color={palette.yellow} metal />
    <Label text={`${n}`} w={0.4} h={0.2} bg={'#e8e0c8'} color={'#1b1f2a'} position={[0, 3.4, 0.06]} glow={false} />
  </group>
);

export default function Hallway({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.orange;
  const flick = rand(Math.floor(t * 12) + 5) > 0.3 ? 1 : 0.15;
  const doorZ = [-2.2, -6.4, -10.6, -14.8, -19, -23.2, -27.4];
  return (
    <group>
      <color attach="background" args={['#0c0e12']} />
      <fog attach="fog" args={['#14161a', 12, 46]} />
      <Lights mood="night" t={t} />
      <hemisphereLight args={['#dfe8e0', '#202418', 0.35]} />

      {/* polished floor */}
      <Floor color={'#6a6658'} color2={'#55524a'} pattern="checker" size={60} repeat={30} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, -LEN / 2 + 3]}>
        <planeGeometry args={[HW * 2, LEN + 6]} />
        <meshStandardMaterial color={'#7c7766'} roughness={0.15} metalness={0.25} transparent opacity={0.55} />
      </mesh>
      {/* walls: pale upper, dark wainscot, baseboard */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box size={[0.3, CEIL, LEN + 6]} position={[s * (HW + 0.15), CEIL / 2, -LEN / 2 + 3]} color={'#b9c2ac'} radius={0} />
          <Box size={[0.06, 1.3, LEN + 6]} position={[s * (HW - 0.01), 0.65, -LEN / 2 + 3]} color={'#4f5f50'} radius={0} />
          <Box size={[0.08, 0.06, LEN + 6]} position={[s * (HW - 0.02), 1.32, -LEN / 2 + 3]} color={'#2c342c'} radius={0} />
        </group>
      ))}
      {/* ceiling */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, CEIL, -LEN / 2 + 3]}>
        <planeGeometry args={[HW * 2 + 0.6, LEN + 6]} />
        <meshStandardMaterial color={'#9aa094'} roughness={0.9} />
      </mesh>
      {/* fluorescent panels (one flickers) */}
      {Array.from({length: 11}).map((_, i) => {
        const z = 2 - i * 3.2;
        const f = i === 2 ? flick : 1;
        return <Box key={i} size={[1.2, 0.05, 0.6]} position={[0, CEIL - 0.03, z]} color={'#f4fbff'} emissive={'#eaf6ff'} emissiveIntensity={1.6 * f} radius={0} />;
      })}
      {/* reflections of the panels on the polished floor */}
      {Array.from({length: 7}).map((_, i) => (
        <Pool key={i} p={[0, 0.02, 0.6 - i * 3.2]} w={1.1} l={2.2} color={'#d8ecff'} o={i === 2 ? 0.22 * flick : 0.22} />
      ))}

      {/* doors both sides */}
      {doorZ.map((z, i) => (
        <group key={z}>
          <Door s={-1} z={z} n={101 + i * 2} lit={rand(i + 3) > 0.45} />
          <Door s={1} z={z - 1.6} n={102 + i * 2} lit={rand(i + 13) > 0.5} />
        </group>
      ))}

      {/* end of corridor: double door with warm frosted glass + headline sign */}
      <group position={[0, 0, -LEN + 3]}>
        <Box size={[HW * 2 + 0.6, CEIL, 0.3]} position={[0, CEIL / 2, -0.2]} color={'#a9b29c'} radius={0} />
        <Box size={[2.4, 3.4, 0.1]} position={[0, 1.7, 0]} color={'#3a3226'} radius={0.02} />
        {[-0.55, 0.55].map((x) => (
          <group key={x}>
            <Box size={[1.0, 3.2, 0.08]} position={[x, 1.6, 0.06]} color={'#6a4a30'} radius={0.02} />
            <Box size={[0.7, 1.6, 0.04]} position={[x, 2.1, 0.12]} color={'#ffe2b0'} emissive={'#ffb860'} emissiveIntensity={1.4} radius={0} />
          </group>
        ))}
        <Box size={[3.2, 0.7, 0.08]} position={[0, 3.95, 0.05]} color={'#1d2b4a'} radius={0.04} />
        <Label text={text || 'RECORDS'} w={3.0} h={0.52} color={'#ffffff'} position={[0, 3.95, 0.1]} />
      </group>
      <Pool p={[0, 0.02, -LEN + 6]} w={2.4} l={5} color={'#ffb860'} o={0.4} />

      {/* exit sign + clock */}
      <group position={[0, CEIL - 0.45, -8.5]}>
        <Box size={[0.9, 0.35, 0.08]} color={'#0e3a1e'} radius={0.03} />
        <Label text="EXIT" w={0.7} h={0.26} color={'#5cff8a'} position={[0, 0, 0.05]} />
      </group>
      <group position={[-HW + 0.05, 3.6, -4.3]} rotation={[0, Math.PI / 2, 0]}>
        <Cyl r={0.3} h={0.06} rotation={[Math.PI / 2, 0, 0]} color={palette.white} />
        <Box size={[0.03, 0.22, 0.02]} position={[0, 0.08, 0.04]} rotation={[0, 0, -t * 0.3]} color={palette.ink} radius={0} />
      </group>

      {/* benches, water cooler, plant, extinguisher, notice board */}
      {[
        [-1, -4.3],
        [1, -12.7],
      ].map(([s, z], i) => (
        <group key={i} position={[s * (HW - 0.35), 0, z]}>
          <Box size={[0.5, 0.1, 1.8]} position={[0, 0.75, 0]} color={'#6a4a30'} radius={0.03} />
          {[-0.75, 0.75].map((dz) => (
            <Box key={dz} size={[0.4, 0.7, 0.06]} position={[0, 0.37, dz]} color={'#2a2a2a'} radius={0.01} />
          ))}
        </group>
      ))}
      <group position={[HW - 0.4, 0, -4.6]}>
        <Box size={[0.5, 1.1, 0.5]} position={[0, 0.55, 0]} color={palette.white} radius={0.05} />
        <Cyl r={0.2} h={0.55} position={[0, 1.38, 0]} color={'#8fd0ff'} opacity={0.7} />
      </group>
      <group position={[-HW + 0.4, 0, -9.2]}>
        <Cyl r={0.25} rTop={0.28} rBottom={0.2} h={0.5} position={[0, 0.25, 0]} color={'#7a4a30'} />
        <Sphere r={0.38} position={[0, 0.9, 0]} color={'#2f6a3a'} />
        <Sphere r={0.26} position={[0.05, 1.3, 0]} color={'#3a7a44'} />
      </group>
      <group position={[HW - 0.12, 0, -9.8]}>
        <Cyl r={0.11} h={0.55} position={[0, 1.1, 0]} color={palette.red} />
        <Box size={[0.04, 1.0, 1.4]} position={[0.02, 2.4, -1.4]} color={'#a87a4a'} radius={0} />
        <Box size={[0.03, 0.35, 0.3]} position={[-0.01, 2.6, -1.7]} color={palette.white} radius={0} />
        <Box size={[0.03, 0.3, 0.35]} position={[-0.01, 2.3, -1.2]} color={palette.yellow} radius={0} />
      </group>
      {/* lights (max 4) */}
      <pointLight position={[0, CEIL - 0.4, -0.5]} color={'#eaf6ff'} intensity={18} distance={10} decay={2} />
      <pointLight position={[0, CEIL - 0.4, -4.4]} color={'#eaf6ff'} intensity={16 * flick} distance={8} decay={2} />
      <pointLight position={[0, CEIL - 0.4, -13]} color={'#eaf6ff'} intensity={16} distance={10} decay={2} />
      <pointLight position={[0, 2.4, -LEN + 4.5]} color={a === palette.orange ? '#ffb860' : a} intensity={18} distance={9} decay={2} />
    </group>
  );
}
