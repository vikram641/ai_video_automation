import React from 'react';
import {Cone, Glow, ObjectMeta, ObjectProps, palette, Particles, rand, Sphere, wave} from '../../kit';

export const meta: ObjectMeta = {
  name: 'asteroid',
  kind: 'hero',
  description: 'Flaming meteor diving diagonally through the atmosphere: glowing hot rock with a long orange fire tail and sparks',
};

export default function Meteor({t, accent}: ObjectProps) {
  const fire = accent ?? palette.orange;
  const lumps = Array.from({length: 6}).map((_, i) => {
    const th = rand(i + 5) * Math.PI * 2;
    const ph = Math.acos(rand(i + 15) * 2 - 1);
    return {p: [Math.sin(ph) * Math.cos(th) * 0.5, Math.cos(ph) * 0.5, Math.sin(ph) * Math.sin(th) * 0.5] as [number, number, number], r: 0.35 + rand(i + 25) * 0.15};
  });
  const ang = -0.8; // tail direction (up-right)
  return (
    <group position={[-0.5 - wave(t, 0.2, 0.12), 2.2 + wave(t, 0.2, 0.12), 0]}>
      <group rotation={[0, 0, ang]}>
        {/* fire tail: chain of flickering flame blobs getting thinner */}
        {Array.from({length: 12}).map((_, i) => {
          const u = i / 11;
          const fl = 1 + wave(t, 4, 0.08, i * 1.3);
          const col = u < 0.2 ? '#fff3c4' : u < 0.45 ? palette.yellow : u < 0.75 ? fire : palette.red;
          return (
            <Sphere
              key={i}
              r={(0.78 - u * 0.62) * fl}
              position={[wave(t, 3, 0.04, i), 0.25 + u * 3.4, 0]}
              scale={[1, 1.5, 1]}
              color={col}
              flat
              opacity={0.95 - u * 0.55}
            />
          );
        })}
        {/* outer flame licks */}
        {[-1, 1].map((s) => (
          <Cone key={s} r={0.22} h={1.8} position={[s * 0.45, 1.3, -0.1]} rotation={[0, 0, -s * 0.18]} color={palette.red} flat opacity={0.7} />
        ))}
        <Glow r={0.95} position={[0, 0.3, 0]} color={palette.orange} intensity={0.25} />
        
        <group position={[0, 1.3, 0]}>
          <Particles t={t} count={60} area={[1.8, 3.6, 1.2]} color={palette.yellow} size={0.1} fall={-1.4} seed={11} />
          <Particles t={t} count={30} area={[1.4, 3.0, 1.0]} color={'#ffffff'} size={0.06} fall={-1.8} seed={12} />
        </group>
      </group>
      {/* the hot rock (in front of the tail) */}
      <group position={[0, 0, 0.35]} rotation={[t * 0.8, t * 0.5, 0]}>
        <Sphere r={0.62} color={'#5a3a2a'} emissive={palette.orange} emissiveIntensity={0.15} />
        {lumps.map((l, i) => (
          <Sphere key={i} r={l.r} position={l.p} color={i % 2 ? '#4a2f22' : '#6b4532'} emissive={palette.orange} emissiveIntensity={0.12} />
        ))}
        {[[0.3, 0.55, 0.45], [-0.5, 0.1, 0.55], [0.2, -0.45, 0.6], [0.55, -0.1, -0.4]].map((p, i) => (
          <Sphere key={i} r={0.12} position={p as [number, number, number]} color={palette.yellow} emissive={palette.yellow} emissiveIntensity={1.2} />
        ))}
      </group>
    </group>
  );
}
