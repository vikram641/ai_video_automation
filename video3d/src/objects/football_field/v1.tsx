import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Box, Cyl, Glow, Lights, ObjectMeta, ObjectProps, palette, rand, Screen, Sky, Stars, wave} from '../../kit';

export const meta: ObjectMeta = {
  name: 'football_field',
  kind: 'set',
  description: 'American football stadium at night: striped green field with white yard lines and numbers leading to a coloured end zone, yellow goal post, packed stands of crowd, tall floodlights, big scoreboard showing the headline',
};

const CROWD = ['#e63946', '#ffd23f', '#2f6fe0', '#f5f5f0', '#ff8a1f', '#22b5a5', '#1b1f2a', '#f5f5f0'];

// field: world x ∈ [-9, 9], z ∈ [-14, 6]  → 1024 × 1138 canvas (top = far)
const fieldCache: Record<string, THREE.CanvasTexture> = {};
const fieldTex = (endzone: string) => {
  if (fieldCache[endzone]) return fieldCache[endzone];
  const W = 1024;
  const H = 1138;
  const px = (x: number) => ((x + 9) / 18) * W;
  const pz = (z: number) => ((z + 14) / 20) * H;
  const u = W / 18;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#2f8f3a';
  g.fillRect(0, 0, W, H);
  // mowing stripes every 5 yards (1.2 units)
  for (let k = 0; k < 20; k++) {
    if (k % 2) continue;
    g.fillStyle = '#3aa346';
    g.fillRect(0, pz(-9.6 + k * 1.2), W, 1.2 * u);
  }
  // end zone
  g.fillStyle = endzone;
  g.fillRect(px(-7), pz(-12.6), px(7) - px(-7), pz(-9.6) - pz(-12.6));
  g.fillStyle = 'rgba(255,255,255,0.18)';
  for (let k = -8; k < 8; k++) {
    g.beginPath();
    g.moveTo(px(k), pz(-12.6));
    g.lineTo(px(k + 0.8), pz(-12.6));
    g.lineTo(px(k + 3.8), pz(-9.6));
    g.lineTo(px(k + 3), pz(-9.6));
    g.fill();
  }
  g.fillStyle = '#2f8f3a';
  g.fillRect(0, 0, px(-7), H);
  g.fillRect(px(7), 0, W - px(7), H);
  g.fillRect(0, 0, W, pz(-12.6));
  g.strokeStyle = '#ffffff';
  g.fillStyle = '#ffffff';
  g.lineWidth = u * 0.12;
  // sidelines + end line
  g.strokeRect(px(-7), pz(-12.6), px(7) - px(-7), H);
  // yard lines (goal line thicker)
  for (let k = 0; k < 14; k++) {
    const z = -9.6 + k * 1.2;
    g.lineWidth = k === 0 ? u * 0.22 : u * 0.1;
    g.beginPath();
    g.moveTo(px(-7), pz(z));
    g.lineTo(px(7), pz(z));
    g.stroke();
    // hash marks
    g.lineWidth = u * 0.06;
    for (let j = 1; j < 5; j++) {
      const zz = z + j * 0.24;
      for (const hx of [-1.4, 1.4, -6.8, 6.6]) {
        g.beginPath();
        g.moveTo(px(hx), pz(zz));
        g.lineTo(px(hx + 0.2), pz(zz));
        g.stroke();
      }
    }
  }
  // numbers every 10 yards
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 ${u * 0.95}px Arial, sans-serif`;
  const nums = ['10', '20', '30', '40', '50'];
  nums.forEach((n, i) => {
    const z = -9.6 + (i + 1) * 2.4;
    for (const x of [-5.2, 5.2]) g.fillText(n, px(x), pz(z));
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  fieldCache[endzone] = tex;
  return tex;
};

const TIERS = 9;
const Crowd = ({t}: {t: number}) => {
  const {pos, col, n} = useMemo(() => {
    const p: number[] = [];
    const c: number[] = [];
    const tmp = new THREE.Color();
    for (let r = 0; r < TIERS; r++) {
      for (let i = 0; i < 80; i++) {
        p.push(-14 + i * 0.35 + (r % 2) * 0.17, 1.35 + r * 0.7, -15.4 - r * 0.75);
        tmp.set(CROWD[Math.floor(rand(r * 131 + i + 3) * CROWD.length)]);
        c.push(tmp.r, tmp.g, tmp.b);
      }
    }
    return {pos: new Float32Array(p), col: new Float32Array(c), n: p.length / 3};
  }, []);
  const live = new Float32Array(pos);
  for (let k = 0; k < n; k++) live[k * 3 + 1] = pos[k * 3 + 1] + Math.max(0, Math.sin(pos[k * 3] * 0.45 - t * 3.2)) * 0.16;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(live, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return (
    <points geometry={g}>
      <pointsMaterial vertexColors size={0.32} sizeAttenuation toneMapped={false} />
    </points>
  );
};

const GP = '#ffd400';

export default function FootballField({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.blue;
  return (
    <group>
      <Sky top={'#0b1236'} bottom={'#3a4a8a'} />
      <Stars count={300} radius={50} size={0.2} t={t} />
      <Lights mood="day" t={t} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <planeGeometry args={[80, 80]} />
        <meshStandardMaterial color={'#2a7f34'} roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -4]}>
        <planeGeometry args={[18, 20]} />
        <meshStandardMaterial map={fieldTex(a)} roughness={0.85} />
      </mesh>

      {/* end-zone pylons */}
      {[-7, 7].map((x) =>
        [-9.6, -12.6].map((z) => <Box key={`${x}${z}`} size={[0.18, 0.5, 0.18]} position={[x, 0.25, z]} color={palette.orange} radius={0.03} />),
      )}

      {/* goal post */}
      <group position={[0, 0, -12.9]}>
        <Box size={[0.6, 0.5, 0.6]} position={[0, 0.25, -0.9]} color={'#2a3350'} radius={0.06} />
        <Cyl r={0.14} h={2.8} position={[0, 1.4, -0.9]} color={GP} />
        <Cyl r={0.12} h={1.0} position={[0, 2.85, -0.45]} rotation={[Math.PI / 2, 0, 0]} color={GP} />
        <Cyl r={0.12} h={6.2} position={[0, 2.85, 0]} rotation={[0, 0, Math.PI / 2]} color={GP} />
        {[-3.05, 3.05].map((x) => (
          <group key={x}>
            <Cyl r={0.1} h={5.6} position={[x, 5.65, 0]} color={GP} />
            <Box size={[0.08, 0.6, 0.02]} position={[x + 0.05, 8.25, 0]} rotation={[0, 0, wave(t, 0.7, 0.15)]} color={palette.red} radius={0} />
          </group>
        ))}
      </group>

      {/* wall + ad boards */}
      <Box size={[30, 0.9, 0.2]} position={[0, 0.45, -14.6]} color={palette.navy} radius={0.03} />
      {[-7.5, -2.5, 2.5, 7.5].map((x, i) => (
        <Box key={x} size={[4.2, 0.55, 0.03]} position={[x, 0.45, -14.48]} color={[palette.yellow, palette.white, palette.red, palette.teal][i]} emissive={palette.white} emissiveIntensity={0.2} radius={0.01} />
      ))}
      {/* stands */}
      {Array.from({length: TIERS}).map((_, r) => (
        <Box key={r} size={[30, 0.7, 0.8]} position={[0, 0.7 + r * 0.7, -15.4 - r * 0.75]} color={r % 2 ? '#505a70' : '#424c62'} radius={0.03} />
      ))}
      <Crowd t={t} />
      <Box size={[30, 7.6, 0.6]} position={[0, 3.8, -22.4]} color={'#323a4e'} radius={0.05} />
      {/* upper ring / roof edge */}
      <Box size={[30, 0.6, 2]} position={[0, 7.9, -21.6]} color={'#262d40'} radius={0.05} />
      {Array.from({length: 14}).map((_, i) => (
        <Glow key={i} r={0.14} position={[-13 + i * 2, 7.6, -20.55]} color={'#fffbe0'} intensity={0.8} />
      ))}

      {/* scoreboard */}
      <group position={[0, 11.2, -21.8]}>
        {[-2, 2].map((x) => (
          <Cyl key={x} r={0.18} h={3.4} position={[x, -2.6, -0.3]} color={palette.dark} />
        ))}
        <Box size={[7.2, 3.2, 0.5]} position={[0, 0, -0.3]} color={'#1b1f2a'} radius={0.08} />
        <Screen w={6.6} h={2.6} text={text || 'TOUCHDOWN!'} bg={palette.screen} fg={palette.yellow} frame={'#1b1f2a'} flicker={0.04 * (1 + wave(t, 2, 1))} />
        <Box size={[7.4, 0.3, 0.6]} position={[0, 1.75, -0.3]} color={a} emissive={a} emissiveIntensity={0.6} radius={0.05} />
      </group>

      {/* floodlights */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 9.5, 0, -18]}>
          <Cyl r={0.2} rTop={0.14} h={13} position={[0, 6.5, 0]} color={palette.gray} metal />
          <Box size={[2.6, 1.6, 0.3]} position={[0, 13.2, 0.2]} rotation={[0.35, -s * 0.35, 0]} color={palette.dark} radius={0.06} />
          {[-0.85, 0, 0.85].map((x) =>
            [-0.4, 0.4].map((y) => <Glow key={`${x}${y}`} r={0.22} position={[x, 13.2 + y, 0.55]} color={'#fffbe0'} intensity={0.95} />),
          )}
          <Glow r={2.2} position={[0, 13.2, 0.8]} color={'#fff6c8'} intensity={0.2} />
        </group>
      ))}

      {/* sideline benches */}
      {[-1, 1].map((s) => (
        <Box key={s} size={[0.6, 0.5, 4]} position={[s * 8.2, 0.25, -5]} color={s < 0 ? a : palette.red} radius={0.08} />
      ))}

      <pointLight position={[-6, 10, -8]} color={'#fff8e0'} intensity={60} distance={22} decay={2} />
      <pointLight position={[6, 10, -8]} color={'#fff8e0'} intensity={60} distance={22} decay={2} />
    </group>
  );
}
