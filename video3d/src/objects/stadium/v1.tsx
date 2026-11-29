import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Box, Cyl, Floor, Glow, Lights, ObjectMeta, ObjectProps, palette, rand, Screen, Sky, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'stadium', kind: 'set', description: 'Sports stadium at dusk: striped green pitch with white lines, packed stands of colourful crowd dots, floodlights, big scoreboard showing the headline'};

const CROWD = ['#e63946', '#ffd23f', '#2f6fe0', '#f5f5f0', '#ff8a1f', '#22b5a5', '#ff6fae', '#1b1f2a'];
const TIERS = 6;

const Crowd = ({t}: {t: number}) => {
  const {pos, col, n} = useMemo(() => {
    const p: number[] = [];
    const c: number[] = [];
    const tmp = new THREE.Color();
    for (let r = 0; r < TIERS; r++) {
      for (let i = 0; i < 70; i++) {
        const x = -10.5 + i * 0.3 + (r % 2) * 0.15;
        p.push(x, 0.85 + r * 0.6, -6.6 - r * 0.7);
        tmp.set(CROWD[Math.floor(rand(r * 100 + i) * CROWD.length)]);
        c.push(tmp.r, tmp.g, tmp.b);
      }
    }
    return {pos: new Float32Array(p), col: new Float32Array(c), n: p.length / 3};
  }, []);
  // little "wave" of jumping fans
  const live = new Float32Array(pos);
  for (let k = 0; k < n; k++) {
    const x = pos[k * 3];
    live[k * 3 + 1] = pos[k * 3 + 1] + Math.max(0, Math.sin(x * 0.5 - t * 3)) * 0.12 + rand(k) * 0.04;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(live, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return (
    <points geometry={g}>
      <pointsMaterial vertexColors size={0.24} sizeAttenuation toneMapped={false} />
    </points>
  );
};

export default function Stadium({t, text}: ObjectProps) {
  return (
    <group>
      <Sky top={'#203a7a'} bottom={'#ff9e6a'} />
      <Lights mood="day" t={t} />
      <Floor color={'#3aa24a'} />
      {/* mowing stripes */}
      {Array.from({length: 8}).map((_, i) => (
        <Box key={i} size={[30, 0.01, 1.2]} position={[0, 0.006, 3 - i * 2.4]} color={'#47b556'} radius={0} />
      ))}
      {/* pitch lines */}
      <Box size={[30, 0.02, 0.08]} position={[0, 0.015, -4.6]} color={palette.white} radius={0} />
      <Box size={[0.08, 0.02, 12]} position={[0, 0.015, 1.4]} color={palette.white} radius={0} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.016, -0.4]}>
        <ringGeometry args={[1.75, 1.85, 48]} />
        <meshBasicMaterial color={palette.white} />
      </mesh>
      {/* ad boards */}
      <Box size={[30, 0.45, 0.1]} position={[0, 0.25, -5.3]} color={palette.navy} radius={0.02} />
      {[-6, -3, 0, 3, 6].map((x, i) => (
        <Box key={x} size={[2.2, 0.28, 0.02]} position={[x, 0.25, -5.24]} color={[palette.yellow, palette.teal, palette.red, palette.orange, palette.white][i]} emissive={palette.white} emissiveIntensity={0.15} radius={0.01} />
      ))}
      {/* stands */}
      {Array.from({length: TIERS}).map((_, r) => (
        <Box key={r} size={[22, 0.6, 0.72]} position={[0, 0.3 + r * 0.6, -6.6 - r * 0.7]} color={r % 2 ? '#5a6478' : '#4a5468'} radius={0.03} />
      ))}
      <Box size={[22, 4.4, 0.6]} position={[0, 2.2, -11]} color={'#3a4356'} radius={0.05} />
      <Crowd t={t} />
      {/* scoreboard */}
      <group position={[0, 5.3, -10.4]}>
        <Cyl r={0.12} h={1.4} position={[-1.6, -1.0, -0.2]} color={palette.dark} />
        <Cyl r={0.12} h={1.4} position={[1.6, -1.0, -0.2]} color={palette.dark} />
        <Screen w={4.4} h={1.6} text={text || 'GOAL!'} bg={palette.screen} fg={palette.yellow} frame={palette.dark} flicker={0.04 * (1 + wave(t, 2, 1))} />
      </group>
      {/* floodlights */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 5.0, 0, -7.2]}>
          <Cyl r={0.12} h={6.0} position={[0, 3.0, 0]} color={palette.gray} metal />
          <Box size={[1.6, 0.9, 0.2]} position={[0, 6.1, 0.1]} rotation={[0.3, -s * 0.3, 0]} color={palette.dark} radius={0.05} />
          {[-0.5, 0, 0.5].map((x) =>
            [-0.2, 0.2].map((y) => (
              <Glow key={`${x}${y}`} r={0.14} position={[x, 6.1 + y, 0.25]} color={'#fffbe0'} intensity={0.9} />
            )),
          )}
          <Glow r={1.1} position={[0, 6.1, 0.4]} color={'#fff6c8'} intensity={0.22} />
        </group>
      ))}
      {/* corner flag */}
      <group position={[-3.2, 0, -4.2]}>
        <Cyl r={0.025} h={1.1} position={[0, 0.55, 0]} color={palette.white} />
        <Box size={[0.35, 0.22, 0.01]} position={[0.18, 1.0, 0]} rotation={[0, wave(t, 0.6, 0.3), 0]} color={palette.yellow} radius={0} />
      </group>
    </group>
  );
}
