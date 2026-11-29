import React from 'react';
import * as THREE from 'three';
import {Box, Cyl, ease, Glow, Label, ObjectMeta, ObjectProps, palette, Shadow, Sphere, Stick} from '../../kit';

export const meta: ObjectMeta = {name: 'clapperboard', kind: 'prop', description: 'Big movie clapperboard on a stand: black chalk slate with the headline, SCENE / TAKE boxes, striped clapper stick that slowly opens and snaps shut with a little flash'};

const stripeCache: Record<string, THREE.CanvasTexture> = {};
const stripeTex = (col: string) => {
  if (stripeCache[col]) return stripeCache[col];
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1b1f2a';
  g.fillRect(0, 0, 512, 64);
  g.fillStyle = col;
  for (let i = -1; i < 8; i++) {
    g.beginPath();
    g.moveTo(i * 72, 64);
    g.lineTo(i * 72 + 36, 64);
    g.lineTo(i * 72 + 72, 0);
    g.lineTo(i * 72 + 36, 0);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  stripeCache[col] = tex;
  return tex;
};

const W = 1.4;

const StripeStick: React.FC<{col: string}> = ({col}) => (
  <group>
    <Box size={[W, 0.2, 0.08]} color={'#1b1f2a'} radius={0.02} />
    <mesh position={[0, 0, 0.041]}>
      <planeGeometry args={[W - 0.02, 0.18]} />
      <meshStandardMaterial map={stripeTex(col)} />
    </mesh>
  </group>
);

const CHALK = '#f2f0e8';

export default function Clapperboard({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.white;
  const ph = ((t % 2.4) + 2.4) % 2.4 / 2.4;
  const open = ph < 0.72 ? 0.6 * ease(ph, 0.05, 0.45) : 0.6 * (1 - ease(ph, 0.72, 0.77));
  const snap = ph > 0.77 && ph < 0.9 ? 1 - (ph - 0.77) / 0.13 : 0;
  const title = text || 'TAKE ONE';
  return (
    <group rotation={[0, -0.25, 0]} scale={1.3}>
      <Shadow r={0.6} />
      {/* stand */}
      {[0, 1, 2].map((i) => {
        const ang = (i / 3) * Math.PI * 2 + 0.5;
        return <Stick key={i} from={[0, 0.5, 0]} to={[Math.cos(ang) * 0.45, 0.02, Math.sin(ang) * 0.45]} r={0.025} color={palette.dark} />;
      })}
      <Cyl r={0.035} h={0.65} position={[0, 0.78, -0.05]} color={palette.steel} metal />
      <Box size={[0.3, 0.1, 0.12]} position={[0, 1.08, -0.05]} color={palette.dark} radius={0.03} />

      <group position={[0, 1.6, 0]} rotation={[-0.08, 0, 0]}>
        {/* slate */}
        <Box size={[W, 0.95, 0.07]} color={'#22262f'} radius={0.04} />
        {/* chalk grid lines */}
        <Box size={[W - 0.12, 0.018, 0.005]} position={[0, 0.06, 0.037]} color={CHALK} flat radius={0} />
        <Box size={[W - 0.12, 0.018, 0.005]} position={[0, -0.18, 0.037]} color={CHALK} flat radius={0} />
        <Box size={[0.018, 0.22, 0.005]} position={[0, -0.3, 0.037]} color={CHALK} flat radius={0} />
        <Box size={[0.018, 0.24, 0.005]} position={[0, -0.06, 0.037]} color={CHALK} flat radius={0} />
        <Label text={title} w={1.2} h={0.3} color={CHALK} position={[0, 0.25, 0.04]} glow={false} />
        <Label text="SCENE  12" w={0.58} h={0.16} color={CHALK} position={[-0.34, -0.06, 0.04]} glow={false} />
        <Label text="TAKE  3" w={0.5} h={0.16} color={CHALK} position={[0.34, -0.06, 0.04]} glow={false} />
        <Label text="ROLL  A" w={0.5} h={0.14} color={CHALK} position={[-0.34, -0.31, 0.04]} glow={false} />
        <Label text="DAY" w={0.4} h={0.14} color={CHALK} position={[0.34, -0.31, 0.04]} glow={false} />
        {/* fixed lower stick */}
        <group position={[0, 0.58, 0]}>
          <StripeStick col={a} />
        </group>
        {/* hinged clapper */}
        <group position={[-W / 2 + 0.04, 0.68, 0.0]} rotation={[0, 0, open]}>
          <group position={[W / 2 - 0.04, 0.1, 0.0]}>
            <StripeStick col={a} />
          </group>
        </group>
        <Sphere r={0.05} position={[-W / 2 + 0.04, 0.68, 0.06]} color={palette.steel} metal />
        {/* snap flash */}
        {snap > 0 && (
          <group position={[W / 2 - 0.1, 0.72, 0.1]}>
            <Glow r={0.15 + snap * 0.25} color={'#fff6c8'} intensity={snap} />
            {[-0.6, 0, 0.6].map((ang) => (
              <Box key={ang} size={[0.28 * snap + 0.01, 0.025, 0.02]} position={[0.22 * Math.cos(ang), 0.22 * Math.sin(ang) + 0.05, 0]} rotation={[0, 0, ang]} color={'#fff6c8'} flat radius={0} />
            ))}
          </group>
        )}
      </group>
    </group>
  );
}
