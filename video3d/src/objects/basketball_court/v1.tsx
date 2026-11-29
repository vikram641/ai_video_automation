import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Box, Cyl, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, rand, Screen, Sphere, Torus, wave} from '../../kit';

export const meta: ObjectMeta = {
  name: 'basketball_court',
  kind: 'set',
  description: 'Indoor basketball arena: glossy wooden court with painted key and three-point arc, hoop with glass backboard at the back, packed stands of colourful crowd, hanging four-sided scoreboard showing the headline, bright ceiling lights',
};

const CROWD = ['#e63946', '#ffd23f', '#2f6fe0', '#f5f5f0', '#ff8a1f', '#22b5a5', '#ff6fae', '#1b1f2a', '#7b4fd6'];

// court texture: world x ∈ [-8, 8], z ∈ [-12, 4]  → 1024 × 1024 canvas (top = far)
const courtCache: Record<string, THREE.CanvasTexture> = {};
const courtTex = (paint: string) => {
  if (courtCache[paint]) return courtCache[paint];
  const S = 1024;
  const px = (x: number) => ((x + 8) / 16) * S;
  const pz = (z: number) => ((z + 12) / 16) * S;
  const u = S / 16;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = '#d9a066';
  g.fillRect(0, 0, S, S);
  // planks
  for (let i = 0; i < 64; i++) {
    const x = i * 16;
    for (let k = 0; k < 6; k++) {
      const shade = rand(i * 17 + k);
      g.fillStyle = shade > 0.66 ? '#cf9459' : shade > 0.33 ? '#e2ab72' : '#d69c62';
      const y0 = ((k * 190 + i * 53) % S) - 100;
      g.fillRect(x, y0, 16, 190);
    }
    g.fillStyle = 'rgba(90,50,20,0.25)';
    g.fillRect(x, 0, 1, S);
  }
  // out of bounds band
  g.fillStyle = '#2a4a8a';
  g.fillRect(0, 0, S, pz(-9.2));
  g.fillRect(0, 0, px(-7), S);
  g.fillRect(px(7), 0, S - px(7), S);
  // paint (key)
  g.fillStyle = paint;
  g.fillRect(px(-2.2), pz(-9.2), px(2.2) - px(-2.2), pz(-4.2) - pz(-9.2));
  g.strokeStyle = '#ffffff';
  g.lineWidth = u * 0.12;
  g.strokeRect(px(-7), pz(-9.2), px(7) - px(-7), S);
  g.strokeRect(px(-2.2), pz(-9.2), px(2.2) - px(-2.2), pz(-4.2) - pz(-9.2));
  // free-throw circle
  g.beginPath();
  g.arc(px(0), pz(-4.2), 2.2 * u, 0, Math.PI);
  g.stroke();
  g.setLineDash([u * 0.5, u * 0.4]);
  g.beginPath();
  g.arc(px(0), pz(-4.2), 2.2 * u, Math.PI, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  // three-point line
  g.beginPath();
  g.moveTo(px(-6.4), pz(-9.2));
  g.lineTo(px(-6.4), pz(-7.6));
  g.arc(px(0), pz(-8.3), 6.47 * u, Math.PI - 0.14, 0.14, true);
  g.lineTo(px(6.4), pz(-9.2));
  g.stroke();
  // half-court line + centre circle
  g.beginPath();
  g.moveTo(px(-7), pz(3.4));
  g.lineTo(px(7), pz(3.4));
  g.stroke();
  g.beginPath();
  g.arc(px(0), pz(3.4), 2 * u, Math.PI, Math.PI * 2);
  g.stroke();
  g.fillStyle = paint;
  g.beginPath();
  g.arc(px(0), pz(3.4), 1.9 * u, Math.PI, Math.PI * 2);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  courtCache[paint] = tex;
  return tex;
};

const TIERS = 9;
const Crowd = ({t}: {t: number}) => {
  const {pos, col, n} = useMemo(() => {
    const p: number[] = [];
    const c: number[] = [];
    const tmp = new THREE.Color();
    for (let r = 0; r < TIERS; r++) {
      for (let i = 0; i < 64; i++) {
        p.push(-11 + i * 0.35 + (r % 2) * 0.17, 0.95 + r * 0.6, -11.4 - r * 0.62);
        tmp.set(CROWD[Math.floor(rand(r * 100 + i + 7) * CROWD.length)]);
        c.push(tmp.r, tmp.g, tmp.b);
      }
    }
    return {pos: new Float32Array(p), col: new Float32Array(c), n: p.length / 3};
  }, []);
  const live = new Float32Array(pos);
  for (let k = 0; k < n; k++) live[k * 3 + 1] = pos[k * 3 + 1] + Math.max(0, Math.sin(pos[k * 3] * 0.6 - t * 4)) * 0.14;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(live, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return (
    <points geometry={g}>
      <pointsMaterial vertexColors size={0.3} sizeAttenuation toneMapped={false} />
    </points>
  );
};

export default function BasketballCourt({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.orange;
  const paint = '#c0392b';
  const netMat = useMemo(() => new THREE.MeshBasicMaterial({color: '#ffffff', wireframe: true}), []);
  return (
    <group>
      <color attach="background" args={['#141a2e']} />
      <Lights mood="studio" t={t} />
      {/* surrounding dark floor + court */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, -4]}>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color={'#1d2440'} roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -4]}>
        <planeGeometry args={[16, 16]} />
        <meshStandardMaterial map={courtTex(paint)} roughness={0.25} metalness={0.1} />
      </mesh>

      {/* hoop */}
      <group position={[0, 0, -9.0]}>
        <Box size={[1.4, 1.2, 1.2]} position={[0, 0.6, -1.6]} color={a} radius={0.12} />
        <Box size={[0.3, 4.2, 0.3]} position={[0, 3.0, -1.6]} color={'#2a2f3e'} radius={0.06} />
        <Box size={[0.25, 0.25, 1.5]} position={[0, 4.9, -0.85]} color={'#2a2f3e'} radius={0.05} />
        <Box size={[3.0, 1.85, 0.08]} position={[0, 4.75, -0.1]} color={'#dff4ff'} opacity={0.55} radius={0.03} />
        {/* white frame + target square */}
        {[
          [0, 5.64, 3.0, 0.08],
          [0, 3.86, 3.0, 0.08],
        ].map(([x, y, w, h], i) => (
          <Box key={i} size={[w, h, 0.1]} position={[x, y, -0.1]} color={palette.white} radius={0.02} />
        ))}
        {[-1.48, 1.48].map((x) => (
          <Box key={x} size={[0.08, 1.85, 0.1]} position={[x, 4.75, -0.1]} color={palette.white} radius={0.02} />
        ))}
        <Torus r={0.42} tube={0.03} position={[0, 4.35, -0.04]} rotation={[0, 0, 0]} scale={[1.2, 0.78, 1]} color={palette.white} />
        {/* rim + net */}
        <Box size={[0.2, 0.06, 0.25]} position={[0, 4.0, 0.06]} color={a} radius={0.02} />
        <Torus r={0.45} tube={0.04} position={[0, 4.0, 0.62]} rotation={[Math.PI / 2, 0, 0]} color={palette.orange} />
        <mesh position={[0, 3.66, 0.62]} material={netMat}>
          <cylinderGeometry args={[0.44, 0.28, 0.66, 12, 3, true]} />
        </mesh>
      </group>
      {/* resting ball */}
      <Sphere r={0.32} position={[3.4, 0.32, -6.5]} color={'#e8742a'} />
      <Torus r={0.32} tube={0.015} position={[3.4, 0.32, -6.5]} color={palette.ink} />

      {/* courtside: bench + ad board */}
      <Box size={[22, 0.7, 0.14]} position={[0, 0.35, -10.7]} color={palette.navy} radius={0.03} />
      {[-6.5, -3.2, 3.2, 6.5].map((x, i) => (
        <Box key={x} size={[2.8, 0.45, 0.03]} position={[x, 0.36, -10.62]} color={[palette.yellow, palette.teal, palette.pink, palette.green][i]} emissive={palette.white} emissiveIntensity={0.25} radius={0.01} />
      ))}

      {/* stands */}
      {Array.from({length: TIERS}).map((_, r) => (
        <Box key={r} size={[24, 0.6, 0.66]} position={[0, 0.3 + r * 0.6, -11.4 - r * 0.62]} color={r % 2 ? '#3d2f5c' : '#4a3a6e'} radius={0.03} />
      ))}
      <Crowd t={t} />
      <Box size={[26, 0.3, 0.6]} position={[0, 5.9, -16.6]} color={a} emissive={a} emissiveIntensity={0.6} radius={0.05} />
      <Box size={[30, 14, 0.5]} position={[0, 7, -17.2]} color={'#1a2038'} radius={0} />
      {/* hanging banners */}
      {[-6, -3.6, 3.6, 6].map((x, i) => (
        <group key={x} position={[x, 9.2, -16.8]}>
          <Box size={[1.4, 2.4, 0.04]} color={[palette.red, palette.yellow, palette.blue, palette.teal][i]} radius={0.02} />
          <Label text={['20', '21', '22', '23'][i]} w={1} h={0.6} color={palette.white} position={[0, 0.3, 0.03]} glow={false} />
        </group>
      ))}

      {/* hanging jumbotron */}
      <group position={[0, 7.9, -8.4]}>
        {[-1.2, 1.2].map((x) => (
          <Cyl key={x} r={0.03} h={4} position={[x, 3.2, 0]} color={palette.gray} />
        ))}
        <Box size={[4.6, 2.5, 3.2]} color={'#1b1f2a'} radius={0.12} />
        <Screen w={4.2} h={2.0} text={text || 'GAME TIME'} position={[0, 0, 1.62]} bg={palette.screen} fg={palette.yellow} frame={'#1b1f2a'} flicker={0.04 * (1 + wave(t, 2, 1))} />
        <Box size={[4.8, 0.3, 3.4]} position={[0, -1.35, 0]} color={a} emissive={a} emissiveIntensity={0.7} radius={0.08} />
        <Box size={[3.2, 0.5, 2.2]} position={[0, 1.45, 0]} color={'#2a2f3e'} radius={0.08} />
      </group>

      {/* ceiling light rigs */}
      {[-9, -4].map((z) =>
        [-5, -2.5, 0, 2.5, 5].map((x) => (
          <group key={`${x}${z}`}>
            <Box size={[0.9, 0.3, 0.6]} position={[x, 11.5, z]} color={'#2a2f3e'} radius={0.05} />
            <Glow r={0.35} position={[x, 11.3, z]} color={'#fffbe8'} intensity={0.95} />
          </group>
        )),
      )}

      <pointLight position={[0, 9, -5]} color={'#fff6e0'} intensity={70} distance={18} decay={2} />
      <pointLight position={[0, 6, 2]} color={'#ffffff'} intensity={25} distance={12} decay={2} />
    </group>
  );
}
