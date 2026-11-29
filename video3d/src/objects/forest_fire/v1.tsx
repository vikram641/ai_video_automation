import React from 'react';
import {Cone, Cyl, Floor, Glow, Lights, ObjectMeta, ObjectProps, palette, Particles, rand, Sky, Sphere, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'forest_fire', kind: 'set', description: 'Wildfire: pine forest burning with flickering flames and glow, rising smoke, orange sky and floating embers'};

const TREES: [number, number, number, boolean][] = [
  // x, z, scale, burning
  [-3.4, -3.2, 1.0, true], [-2.4, -4.6, 1.2, true], [-0.9, -5.6, 1.3, true], [0.8, -4.4, 1.1, false],
  [2.2, -5.4, 1.35, true], [3.4, -3.4, 1.05, true], [-4.6, -6.5, 1.4, false], [4.8, -6.8, 1.5, true],
  [0.0, -8.0, 1.6, true], [-2.8, -8.6, 1.5, true], [2.9, -9.0, 1.6, false],
];

const Pine = ({s, burning, t, k}: {s: number; burning: boolean; t: number; k: number}) => {
  const green = burning ? '#3d3a2c' : '#2f6b3a';
  return (
    <group scale={s}>
      <Cyl r={0.12} h={0.8} position={[0, 0.4, 0]} color={'#4a2e1e'} />
      <Cone r={0.85} h={1.2} position={[0, 1.2, 0]} color={green} sides={10} />
      <Cone r={0.65} h={1.0} position={[0, 1.85, 0]} color={green} sides={10} />
      <Cone r={0.45} h={0.85} position={[0, 2.45, 0]} color={green} sides={10} />
      {burning &&
        [0, 1, 2].map((i) => {
          const f = 0.8 + 0.25 * wave(t, 2.2 + i * 0.4, 1, k * 1.7 + i * 2);
          const ang = k * 1.3 + i * 2.1;
          return (
            <group key={i} position={[Math.cos(ang) * 0.35, 1.3 + i * 0.6, Math.sin(ang) * 0.35 + 0.3]} scale={[f, f * (1.1 + 0.2 * wave(t, 3, 1, i + k)), f]}>
              <Cone r={0.32} h={0.9} position={[0, 0.35, 0]} color={palette.orange} flat />
              <Cone r={0.18} h={0.55} position={[0, 0.25, 0.08]} color={palette.yellow} flat />
            </group>
          );
        })}
      {burning && <Glow r={1.0} position={[0, 1.8, 0.2]} color={palette.orange} intensity={0.35 + 0.1 * wave(t, 2, 1, k)} />}
    </group>
  );
};

export default function ForestFire({t}: ObjectProps) {
  return (
    <group>
      <Sky top={'#7a2d1a'} bottom={'#ffae4a'} />
      <Lights mood="day" t={t} />
      <pointLight position={[0, 3, -3]} intensity={18 + 4 * wave(t, 2, 1)} distance={14} color={'#ff7a2a'} />
      <Floor color={'#5a3f2c'} />
      {/* scorched patches + glowing ground embers */}
      {Array.from({length: 7}).map((_, i) => (
        <Sphere key={i} r={0.5 + rand(i + 3) * 0.6} position={[(rand(i) - 0.5) * 10, 0.0, -3 - rand(i + 9) * 5]} scale={[1, 0.04, 0.7]} color={'#2a1c14'} />
      ))}
      {/* hazy hills */}
      <Sphere r={10} position={[-8, -7, -24]} color={'#8a3a22'} />
      <Sphere r={12} position={[9, -9, -26]} color={'#7a321e'} />
      {/* big sun disc through smoke */}
      <Sphere r={1.2} position={[3.5, 7.5, -22]} color={'#ffd27a'} emissive={'#ff9a3a'} emissiveIntensity={1} />
      {TREES.map(([x, z, s, b], k) => (
        <group key={k} position={[x, 0, z]}>
          <Pine s={s} burning={b} t={t} k={k} />
        </group>
      ))}
      {/* smoke columns: puffs rising and growing on a loop */}
      {Array.from({length: 9}).map((_, i) => {
        const col = i % 3;
        const ph = ((t * 0.12 + i / 9) % 1);
        const x0 = [-2.4, 0.6, 2.8][col];
        return (
          <Sphere key={i} r={0.6 + ph * 1.4} position={[x0 + ph * 1.5 + wave(t, 0.2, 0.2, i), 3.6 + ph * 3.6, -6 - col * 0.8]}
            color={i % 2 ? '#8a7470' : '#a08a84'} opacity={0.55 * (1 - ph * 0.8)} />
        );
      })}
      {/* embers */}
      <group position={[0, 0.3, -2]}>
        <Particles t={t} count={90} area={[10, 7, 6]} color={'#ffb347'} size={0.07} fall={-0.7} seed={11} />
      </group>
    </group>
  );
}
