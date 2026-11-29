import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Box, Cyl, Floor, Glow, Lights, ObjectMeta, ObjectProps, palette, Particles, rand, Screen, V3, wave} from '../../kit';

export const meta: ObjectMeta = {
  name: 'concert_stage',
  kind: 'set',
  description: 'Big music concert at night: raised stage with a giant LED wall showing the headline, lighting truss with coloured moving spotlights sweeping, speaker stacks, bouncing crowd silhouettes with raised hands, falling confetti',
};

const BEAMS = ['#ff3d8b', '#3df2ff', '#ffd23f', '#b46bff', '#5cffa0', '#ff8a1f'];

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

const crowdCache: Record<number, THREE.CanvasTexture> = {};
/** row of fan silhouettes with raised hands (transparent background) */
const crowdTex = (seed: number) => {
  if (crowdCache[seed]) return crowdCache[seed];
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 200;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#ffffff';
  g.lineCap = 'round';
  for (let i = 0; i < 30; i++) {
    const x = 10 + i * 34 + rand(seed * 50 + i) * 14;
    const top = 70 + rand(seed * 50 + i + 7) * 40;
    g.beginPath();
    g.arc(x, top, 14, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(x - 18, 200);
    g.lineTo(x - 16, top + 22);
    g.quadraticCurveTo(x, top + 12, x + 16, top + 22);
    g.lineTo(x + 18, 200);
    g.fill();
    const k = rand(seed * 50 + i + 13);
    g.lineWidth = 8;
    if (k > 0.25) {
      g.beginPath();
      g.moveTo(x + 12, top + 26);
      g.lineTo(x + 24 + k * 6, top - 34);
      g.stroke();
    }
    if (k > 0.6) {
      g.beginPath();
      g.moveTo(x - 12, top + 26);
      g.lineTo(x - 24, top - 30);
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  crowdCache[seed] = tex;
  return tex;
};

const CrowdRow: React.FC<{seed: number; position: V3; w: number; h: number; color: string; t: number}> = ({seed, position, w, h, color, t}) => (
  <group position={position}>
    {[-1, 1].map((s, i) => (
      <mesh key={s} position={[(s * w) / 4, Math.abs(Math.sin(t * Math.PI * 2.1 + seed + i * 1.6)) * 0.14, 0]}>
        <planeGeometry args={[w / 2, h]} />
        <meshBasicMaterial map={crowdTex(seed * 2 + i)} color={color} transparent alphaTest={0.4} toneMapped={false} />
      </mesh>
    ))}
  </group>
);

let trussTex: THREE.CanvasTexture | null = null;
const getTrussTex = () => {
  if (trussTex) return trussTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 32;
  const g = c.getContext('2d')!;
  g.strokeStyle = '#c9ced8';
  g.lineWidth = 3;
  g.strokeRect(1, 2, 254, 28);
  g.beginPath();
  for (let x = 0; x < 256; x += 32) {
    g.moveTo(x, 2);
    g.lineTo(x + 16, 30);
    g.lineTo(x + 32, 2);
  }
  g.stroke();
  trussTex = new THREE.CanvasTexture(c);
  trussTex.wrapS = THREE.RepeatWrapping;
  return trussTex;
};

const Truss: React.FC<{len: number; position: V3; rotation?: V3}> = ({len, position, rotation}) => {
  const tex = useMemo(() => {
    const tx = getTrussTex().clone();
    tx.repeat.set(len / 2.4, 1);
    tx.needsUpdate = true;
    return tx;
  }, [len]);
  return (
    <group position={position} rotation={rotation}>
      {[0.2, -0.2].map((z) => (
        <mesh key={z} position={[0, 0, z]}>
          <planeGeometry args={[len, 0.4]} />
          <meshBasicMaterial map={tex} transparent alphaTest={0.3} side={THREE.DoubleSide} color={'#9aa2b2'} />
        </mesh>
      ))}
    </group>
  );
};

const Speaker: React.FC<{position: V3; t: number}> = ({position, t}) => {
  const pump = 1 + Math.max(0, Math.sin(t * Math.PI * 4)) * 0.08;
  return (
    <group position={position}>
      {[0, 1, 2].map((k) => (
        <group key={k} position={[0, 0.6 + k * 1.15, 0]}>
          <Box size={[1.5, 1.1, 1.0]} color={'#1a1c24'} radius={0.06} />
          <Cyl r={0.36} h={0.06} position={[0, -0.05, 0.5]} rotation={[Math.PI / 2, 0, 0]} scale={[pump, 1, pump]} color={'#3a3f4e'} />
          <Cyl r={0.12} h={0.07} position={[0, -0.05, 0.52]} rotation={[Math.PI / 2, 0, 0]} color={'#6a7080'} />
        </group>
      ))}
    </group>
  );
};

export default function ConcertStage({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.pink;
  const beat = Math.max(0, Math.sin(t * Math.PI * 4));
  const heads = [-5, -3, -1, 1, 3, 5];
  return (
    <group>
      <color attach="background" args={['#0a0618']} />
      <fog attach="fog" args={['#0a0618', 22, 60]} />
      <Lights mood="night" t={t} />
      <Floor color={'#1a1626'} />

      {/* stage */}
      <Box size={[15, 1.1, 6.5]} position={[0, 0.55, -8.0]} color={'#1e1b2a'} radius={0.05} />
      <Box size={[15, 0.12, 0.08]} position={[0, 1.0, -4.74]} color={a} emissive={a} emissiveIntensity={1.5 + beat} radius={0} />
      <Box size={[15, 0.06, 0.08]} position={[0, 0.25, -4.74]} color={palette.glow} emissive={palette.glow} emissiveIntensity={1.2} radius={0} />
      {/* drum riser + mic stand silhouettes */}
      <Box size={[3.2, 0.6, 2]} position={[0, 1.4, -9.6]} color={'#2a2638'} radius={0.05} />
      <Cyl r={0.55} h={0.55} position={[0, 2.0, -9.6]} rotation={[Math.PI / 2, 0, 0]} color={a} />
      <Cyl r={0.42} h={0.08} position={[-1.0, 2.5, -9.4]} rotation={[0.3, 0, 0]} color={'#f2b632'} metal />
      <Cyl r={0.42} h={0.08} position={[1.0, 2.5, -9.4]} rotation={[0.3, 0, 0]} color={'#f2b632'} metal />
      <Cyl r={0.03} h={1.6} position={[0, 1.9, -6.0]} color={palette.steel} metal />
      <Cyl r={0.06} h={0.18} position={[0, 2.75, -5.95]} rotation={[0.4, 0, 0]} color={palette.dark} />

      {/* LED wall */}
      <group position={[0, 5.0, -10.9]}>
        <Box size={[9.4, 4.8, 0.3]} position={[0, 0, -0.2]} color={'#111018'} radius={0.05} />
        <Screen w={9} h={4.4} text={text || 'LIVE TONIGHT'} bg={'#2a0a4a'} fg={'#ffffff'} frame={'#111018'} flicker={0.18 * beat} />
        {/* animated colour bars */}
        {Array.from({length: 12}).map((_, i) => {
          const hgt = 0.2 + Math.abs(Math.sin(t * 5 + i * 0.9)) * 0.9;
          return <Box key={i} size={[0.55, hgt, 0.02]} position={[-4.1 + i * 0.745, -2.15 + hgt / 2, 0.03]} color={BEAMS[i % BEAMS.length]} flat radius={0} />;
        })}
      </group>
      {/* side LED towers */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 6.1, 4.4, -10.4]}>
          <Box size={[1.6, 6.6, 0.3]} color={'#111018'} radius={0.04} />
          {Array.from({length: 6}).map((_, k) => {
            const on = (k + Math.floor(t * 8)) % 6;
            const col = BEAMS[(on + (s > 0 ? 3 : 0)) % BEAMS.length];
            return <Box key={k} size={[1.3, 0.9, 0.04]} position={[0, -2.6 + k * 1.05, 0.16]} color={col} emissive={col} emissiveIntensity={0.9} radius={0.02} />;
          })}
        </group>
      ))}

      {/* truss: two towers + top span */}
      {[-1, 1].map((s) => (
        <Truss key={s} len={8.6} position={[s * 7.4, 4.3, -7.6]} rotation={[0, 0, Math.PI / 2]} />
      ))}
      <Truss len={15.2} position={[0, 8.5, -7.6]} />
      <Truss len={15.2} position={[0, 8.5, -7.6]} rotation={[Math.PI / 2, 0, 0]} />

      {/* moving heads + beams */}
      {heads.map((x, i) => {
        const col = BEAMS[(i + Math.floor(t / 2)) % BEAMS.length];
        const tx = x * 0.4 + wave(t, 0.35, 4, i * 1.3);
        const tz = -3 + wave(t, 0.27, 2.5, i * 0.7);
        return (
          <group key={i}>
            <Box size={[0.42, 0.5, 0.42]} position={[x, 8.0, -7.6]} color={'#22252e'} radius={0.08} />
            <Glow r={0.22} position={[x, 7.75, -7.45]} color={col} intensity={1} />
            <Beam from={[x, 7.75, -7.5]} to={[tx, 0, tz]} r={1.1} color={col} o={0.32} />
          </group>
        );
      })}
      {/* two big beams up into the sky from behind the wall */}
      {[-1, 1].map((s, i) => (
        <Beam key={s} from={[s * 4, 7.6, -11.6]} to={[s * 5 + wave(t, 0.2, 5, i * 2), 26, -20]} r={2} color={i ? '#3df2ff' : '#ff3d8b'} o={0.22} />
      ))}

      {/* speaker stacks */}
      <Speaker position={[-5.6, 1.1, -5.6]} t={t} />
      <Speaker position={[5.6, 1.1, -5.6]} t={t} />
      {/* hanging line arrays */}
      {[-1, 1].map((s) =>
        [0, 1, 2, 3].map((k) => <Box key={`${s}${k}`} size={[1.1, 0.42, 0.8]} position={[s * 5.2, 7.6 - k * 0.46, -6.6]} rotation={[0.06 * k, 0, 0]} color={'#16181f'} radius={0.05} />),
      )}

      {/* crowd (back to front, darker in front) */}
      <CrowdRow seed={1} position={[0, 1.15, -4.2]} w={15} h={2.3} color={'#4a3a7a'} t={t} />
      <CrowdRow seed={2} position={[0, 1.0, -3.2]} w={15} h={2.0} color={'#2e2450'} t={t + 0.13} />
      <CrowdRow seed={3} position={[0, 0.9, -2.2]} w={15} h={1.8} color={'#1a1430'} t={t + 0.27} />
      {[-1, 1].map((s) => (
        <CrowdRow key={s} seed={4 + s} position={[s * 4.4, 0.85, 1.2]} w={4.4} h={1.8} color={'#130e24'} t={t + 0.4} />
      ))}

      {/* confetti */}
      {[palette.pink, palette.yellow, palette.glow, palette.green, palette.white].map((c, i) => (
        <group key={c} position={[0, 0.5, -4]}>
          <Particles count={60} area={[13, 9, 9]} color={c} size={0.09} t={t} fall={0.9} seed={i + 7} />
        </group>
      ))}

      <pointLight position={[-3, 6, -5]} color={'#ff3d8b'} intensity={40 + beat * 20} distance={14} decay={2} />
      <pointLight position={[3, 6, -5]} color={'#3df2ff'} intensity={40} distance={14} decay={2} />
      <pointLight position={[0, 4, -8.5]} color={'#b46bff'} intensity={30} distance={10} decay={2} />
      <pointLight position={[0, 4, 3]} color={'#ffd8b0'} intensity={14} distance={10} decay={2} />
    </group>
  );
}
