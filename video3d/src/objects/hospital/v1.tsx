import React from 'react';
import {Box, Cyl, Floor, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, Plane, Sphere, Stick, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'hospital', kind: 'set', description: 'Hospital room: bed with rails, heart monitor with beeping green ECG line, IV stand, blue curtain'};

// ECG waveform 0..1 → height
const ecg = (u: number) => {
  const p = u % 0.5 / 0.5;
  if (p < 0.38) return 0;
  if (p < 0.42) return -0.18;
  if (p < 0.47) return 1;
  if (p < 0.52) return -0.45;
  if (p < 0.58) return 0;
  if (p < 0.72) return 0.22 * Math.sin(((p - 0.58) / 0.14) * Math.PI);
  return 0;
};

const Segment: React.FC<{a: [number, number]; b: [number, number]; color: string; z?: number; th?: number}> = ({a, b, color, z = 0, th = 0.035}) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  return <Box size={[len + th * 0.6, th, 0.01]} radius={0} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z]} rotation={[0, 0, Math.atan2(dy, dx)]} color={color} flat />;
};

export default function Hospital({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.teal;
  const W = 1.5;
  const N = 28;
  const pts: [number, number][] = Array.from({length: N + 1}).map((_, i) => [-W / 2 + (i / N) * W, ecg(i / N) * 0.3 - 0.05]);
  const scan = (t * 0.45) % 1;
  const beep = Math.max(0, 1 - (((t * 0.9) % 1) * 6));
  const pleats = Array.from({length: 7});
  return (
    <group>
      <color attach="background" args={['#d9f1ee']} />
      <Lights mood="studio" t={t} />
      <Floor color={'#e8eef0'} color2={'#cdd8dc'} pattern="checker" repeat={16} />
      {/* back wall: two-tone */}
      <Plane size={[30, 14]} position={[0, 6, -6]} color={'#e7f6f3'} />
      <Box size={[30, 1.3, 0.06]} position={[0, 0.65, -5.95]} color={'#9fd8cf'} radius={0} />
      <Box size={[30, 0.08, 0.08]} position={[0, 1.32, -5.92]} color={a} radius={0} />
      {/* window */}
      <group position={[-1.9, 4.3, -5.9]}>
        <Box size={[2.6, 2.2, 0.1]} color={palette.white} radius={0.05} />
        <Plane size={[2.35, 1.95]} position={[0, 0, 0.06]} color={'#a9dcff'} />
        <Sphere r={0.35} position={[0.6, 0.4, 0.07]} scale={[1, 1, 0.1]} color={palette.white} />
        <Sphere r={0.25} position={[0.25, 0.35, 0.07]} scale={[1, 1, 0.1]} color={palette.white} />
        <Box size={[0.07, 2.0, 0.04]} position={[0, 0, 0.09]} color={palette.white} radius={0} />
      </group>
      {/* wall sign with headline */}
      <group position={[0.9, 5.4, -5.88]}>
        <Box size={[2.5, 0.8, 0.06]} color={palette.white} radius={0.08} />
        <Label text={text || 'ROOM 204'} w={2.2} h={0.55} position={[0, 0, 0.05]} color={palette.navy} glow={false} />
      </group>
      <group position={[2.6, 5.4, -5.85]}>
        <Box size={[0.6, 0.6, 0.06]} color={palette.white} radius={0.1} />
        <Box size={[0.42, 0.12, 0.02]} position={[0, 0, 0.04]} color={palette.red} radius={0} />
        <Box size={[0.12, 0.42, 0.02]} position={[0, 0, 0.04]} color={palette.red} radius={0} />
      </group>

      {/* bed against the back wall */}
      <group position={[-0.7, 0, -4.5]}>
        {/* frame + legs */}
        <Box size={[3.4, 0.22, 1.5]} position={[0, 0.85, 0]} color={palette.steel} radius={0.06} metal />
        {[-1.55, 1.55].map((x) => [-0.6, 0.6].map((z) => (
          <group key={`${x}${z}`}>
            <Cyl r={0.04} h={0.75} position={[x, 0.42, z]} color={palette.gray} />
            <Sphere r={0.07} position={[x, 0.07, z]} color={palette.ink} />
          </group>
        )))}
        {/* mattress, sheet, pillow */}
        <Box size={[3.2, 0.3, 1.36]} position={[0, 1.1, 0]} color={palette.white} radius={0.12} />
        <Box size={[2.2, 0.34, 1.4]} position={[0.5, 1.13, 0]} color={'#8fd0f0'} radius={0.12} />
        <Box size={[0.25, 0.04, 1.42]} position={[-0.55, 1.29, 0]} color={palette.white} radius={0.02} />
        <Box size={[0.7, 0.28, 1.0]} position={[-1.2, 1.38, 0]} rotation={[0, 0, 0.25]} color={palette.white} radius={0.13} />
        {/* head- and footboard */}
        <Box size={[0.14, 1.5, 1.5]} position={[-1.68, 1.2, 0]} color={a} radius={0.07} />
        <Box size={[0.14, 0.95, 1.5]} position={[1.68, 0.95, 0]} color={a} radius={0.07} />
        {/* side rail (front) */}
        <Stick from={[-1.1, 1.55, 0.74]} to={[0.6, 1.55, 0.74]} r={0.04} color={palette.steel} />
        <Stick from={[-1.1, 1.0, 0.74]} to={[-1.1, 1.55, 0.74]} r={0.03} color={palette.steel} />
        <Stick from={[0.6, 1.0, 0.74]} to={[0.6, 1.55, 0.74]} r={0.03} color={palette.steel} />
        <Stick from={[-0.25, 1.0, 0.74]} to={[-0.25, 1.55, 0.74]} r={0.025} color={palette.steel} />
      </group>

      {/* heart monitor on a rolling stand */}
      <group position={[1.75, 0, -5.0]}>
        <Cyl r={0.05} h={2.7} position={[0, 1.35, 0]} color={palette.gray} metal />
        <Cyl r={0.35} h={0.06} position={[0, 0.06, 0]} color={palette.dark} sides={5} />
        <Box size={[1.85, 1.25, 0.3]} position={[0, 3.3, 0]} color={palette.offWhite} radius={0.12} />
        <Box size={[1.62, 1.0, 0.02]} position={[0, 3.32, 0.16]} color={'#04140c'} radius={0} flat />
        <group position={[0, 3.42, 0.18]}>
          {pts.slice(0, -1).map((p, i) => {
            const u = i / N;
            const d = (scan - u + 1) % 1; // how long ago the scanline passed
            const fade = d < 0.85 ? 1 - d * 0.75 : 0.05;
            const c = fade > 0.5 ? '#3dff7a' : fade > 0.25 ? '#21b553' : '#0e5a2b';
            return <Segment key={i} a={p} b={pts[i + 1]} color={c} />;
          })}
          <Glow r={0.07} position={[-W / 2 + scan * W, ecg(scan) * 0.3 - 0.05, 0.01]} color={'#7dff9e'} />
        </group>
        <Label text={'BPM 72'} w={0.6} h={0.22} position={[-0.45, 2.97, 0.18]} color={'#3dff7a'} />
        <Label text={'98%'} w={0.45} h={0.2} position={[0.5, 2.97, 0.18]} color={palette.sky} />
        <Glow r={0.06 + beep * 0.05} position={[0.75, 3.82, 0.17]} color={palette.red} intensity={0.3 + beep * 0.7} />
      </group>

      {/* IV stand */}
      <group position={[-2.3, 0, -3.6]}>
        <Cyl r={0.03} h={3.4} position={[0, 1.7, 0]} color={palette.steel} metal />
        {[0, 1.25, 2.5, 3.75, 5].map((r) => (
          <Stick key={r} from={[0, 0.12, 0]} to={[Math.cos(r) * 0.35, 0.04, Math.sin(r) * 0.35]} r={0.025} color={palette.gray} />
        ))}
        <Stick from={[-0.3, 3.35, 0]} to={[0.3, 3.35, 0]} r={0.025} color={palette.steel} />
        <Box size={[0.42, 0.62, 0.14]} position={[0.28, 2.95, 0]} color={'#dff3ff'} opacity={0.7} radius={0.08} />
        <Box size={[0.36, 0.34 + wave(t, 0.1, 0.01), 0.1]} position={[0.28, 2.82, 0]} color={palette.sky} emissive={palette.sky} emissiveIntensity={0.25} radius={0.05} />
        <Stick from={[0.28, 2.6, 0]} to={[0.6, 1.6, -0.4]} r={0.012} color={'#cfe9f5'} />
        <Glow r={0.03} position={[0.28, 2.5 - ((t * 0.7) % 1) * 0.3, 0.02]} color={palette.sky} intensity={0.8} />
      </group>

      {/* privacy curtain on the right */}
      <group position={[2.9, 0, -2.9]}>
        <Cyl r={0.03} h={2.6} position={[0, 5.6, -0.8]} rotation={[Math.PI / 2, 0, 0]} color={palette.steel} />
        {pleats.map((_, i) => (
          <Cyl key={i} r={0.16} h={5.2} position={[(i % 2) * 0.12, 2.95, 0.2 - i * 0.28]} color={i % 2 ? '#7fc4e8' : '#94d3f2'} sides={10} />
        ))}
      </group>

      {/* ceiling lamp glow */}
      <Glow r={0.25} position={[-0.2, 6.9, -4]} color={'#fffbe8'} />
    </group>
  );
}
