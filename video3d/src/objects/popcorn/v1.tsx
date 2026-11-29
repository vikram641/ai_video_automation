import React from 'react';
import * as THREE from 'three';
import {Box, Cyl, ObjectMeta, ObjectProps, palette, rand, Shadow, Sphere, Torus, V3} from '../../kit';

export const meta: ObjectMeta = {name: 'popcorn', kind: 'prop', description: 'Big red-and-white striped popcorn bucket overflowing with fluffy popcorn (kernels popping out), next to a tall soda cup with lid and striped straw'};

const bucketCache: Record<string, THREE.CanvasTexture> = {};
const bucketTex = (stripe: string, label: string) => {
  const key = stripe + label;
  if (bucketCache[key]) return bucketCache[key];
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff8ee';
  g.fillRect(0, 0, 1024, 512);
  g.fillStyle = stripe;
  for (let i = 0; i < 16; i++) if (i % 2 === 0) g.fillRect(i * 64, 0, 64, 512);
  // badge centred at u = 0.5 (rotated to face the camera)
  g.fillStyle = '#ffd23f';
  g.beginPath();
  g.ellipse(512, 250, 150, 110, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = stripe;
  g.lineWidth = 12;
  g.stroke();
  g.fillStyle = stripe;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = 64;
  g.font = `900 ${size}px Brand, Arial, sans-serif`;
  const w = g.measureText(label).width;
  if (w > 250) size = (size * 250) / w;
  g.font = `900 ${size}px Brand, Arial, sans-serif`;
  g.fillText(label, 512, 250);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  bucketCache[key] = tex;
  return tex;
};

const PUFF = ['#fff6dc', '#fff1c8', '#ffe9a8', '#fffaf0', '#ffe08a'];

/** popcorn heap: puffs on a dome above the rim */
const puffs: {p: V3; r: number; c: string}[] = (() => {
  const out: {p: V3; r: number; c: string}[] = [];
  for (let i = 0; i < 46; i++) {
    const ang = rand(i + 1) * Math.PI * 2;
    const rr = Math.sqrt(rand(i + 50)) * 0.5;
    const y = 0.03 + Math.sqrt(Math.max(0, 0.36 - rr * rr)) * 0.7 + rand(i + 90) * 0.06;
    out.push({p: [Math.cos(ang) * rr, y, Math.sin(ang) * rr], r: 0.08 + rand(i + 130) * 0.05, c: PUFF[i % PUFF.length]});
  }
  return out;
})();

export default function Popcorn({t, text, accent}: ObjectProps) {
  const stripe = accent ?? palette.red;
  const label = text && text.length <= 9 ? text : 'POPCORN';
  return (
    <group scale={1.25}>
      <Shadow r={0.9} position={[0.1, 0.01, 0]} />
      {/* bucket */}
      <group position={[-0.22, 0, 0]}>
        <mesh position={[0, 0.55, 0]} rotation={[0, Math.PI, 0]}>
          <cylinderGeometry args={[0.5, 0.36, 1.1, 40, 1, true]} />
          <meshStandardMaterial map={bucketTex(stripe, label)} roughness={0.6} side={THREE.DoubleSide} />
        </mesh>
        <Cyl r={0.36} h={0.02} position={[0, 0.01, 0]} color={stripe} />
        <Torus r={0.5} tube={0.03} position={[0, 1.1, 0]} rotation={[Math.PI / 2, 0, 0]} color={'#fff8ee'} />
        <Cyl r={0.48} h={0.04} position={[0, 1.05, 0]} color={'#ffe9a8'} />
        <group position={[0, 1.08, 0]}>
          {puffs.map((q, i) => (
            <Sphere key={i} r={q.r} position={q.p} color={q.c} />
          ))}
        </group>
        {/* kernels popping up out of the heap */}
        {[0, 1, 2].map((k) => {
          const ph = ((t * 0.9 + k * 0.33) % 1 + 1) % 1;
          const y = 1.55 + Math.sin(ph * Math.PI) * 0.55;
          const x = (k - 1) * 0.28 * ph;
          return <Sphere key={k} r={0.08} position={[x, y, 0.15 * k - 0.1]} scale={[1, 0.85, 1]} color={PUFF[k]} />;
        })}
      </group>
      {/* spilled popcorn on the ground */}
      {[[0.35, 0.55], [-0.75, 0.35], [0.1, 0.6], [-0.4, 0.62]].map(([x, z], i) => (
        <Sphere key={i} r={0.07} position={[x, 0.06, z]} scale={[1, 0.8, 1]} color={PUFF[i]} />
      ))}

      {/* soda cup */}
      <group position={[0.55, 0, 0.18]}>
        <Cyl rTop={0.24} rBottom={0.18} h={0.9} position={[0, 0.45, 0]} color={palette.blue} />
        <Cyl rTop={0.245} rBottom={0.22} h={0.22} position={[0, 0.5, 0]} color={palette.white} />
        <Box size={[0.2, 0.08, 0.02]} position={[0, 0.5, 0.235]} color={palette.blue} radius={0.02} />
        <Cyl r={0.26} h={0.06} position={[0, 0.92, 0]} color={palette.white} />
        <Cyl r={0.2} rTop={0.14} h={0.06} position={[0, 0.97, 0]} color={'#eef2f8'} />
        {/* striped straw */}
        <group position={[0.04, 1.2, 0]} rotation={[0, 0, -0.18]}>
          {[0, 1, 2, 3, 4].map((k) => (
            <Cyl key={k} r={0.03} h={0.1} position={[0, -0.2 + k * 0.1, 0]} color={k % 2 ? palette.red : palette.white} sides={10} />
          ))}
        </group>
        {/* condensation drops */}
        {[[0.1, 0.32], [-0.12, 0.7], [0.05, 0.78]].map(([x, y], i) => (
          <Sphere key={i} r={0.022} position={[x, y, 0.2 - Math.abs(x) * 0.3]} color={'#cfe8ff'} opacity={0.8} />
        ))}
      </group>
    </group>
  );
}
