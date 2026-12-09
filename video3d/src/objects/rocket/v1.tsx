import {exhaustParticle} from '../../motion';
import React from 'react';
import {Box, Cone, Cyl, Glow, Label, ObjectMeta, ObjectProps, palette, Sphere, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'rocket', kind: 'hero', description: 'Classic white-and-orange rocket with fins, round window and a flickering engine flame (launching)'};

export default function Rocket({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.orange;
  const rise = Math.max(0, t - 1.2) ** 2 * 0.25;
  const f = 0.85 + 0.15 * wave(t, 6, 1);
  return (
    <group position={[0, 0.9 + rise, 0]}>
      <Cyl r={0.75} h={3.4} position={[0, 2.2, 0]} color={palette.white} />
      <Cone r={0.75} h={1.4} position={[0, 4.6, 0]} color={a} />
      <Cyl r={0.77} h={0.25} position={[0, 3.2, 0]} color={a} />
      <Sphere r={0.32} position={[0, 3.0, 0.62]} scale={[1, 1, 0.5]} color={palette.sky} emissive={palette.sky} emissiveIntensity={0.3} />
      <Label text={text && text.length < 10 ? text : 'USA'} w={0.9} h={0.3} position={[0, 1.6, 0.77]} color={palette.navy} glow={false} />
      {[0, 1, 2, 3].map((i) => (
        <Box key={i} size={[0.12, 1.1, 0.8]} position={[Math.sin((i * Math.PI) / 2) * 0.85, 0.75, Math.cos((i * Math.PI) / 2) * 0.85]} rotation={[0, (i * Math.PI) / 2, 0]} color={a} radius={0.05} />
      ))}
      <Cyl rTop={0.55} rBottom={0.7} h={0.4} position={[0, 0.3, 0]} color={palette.gray} metal />
      {/* flame */}
      <group position={[0, -0.2, 0]} scale={[f, f * (1 + rise * 0.1), f]}>
        <Cone r={0.55} h={1.6} position={[0, -0.7, 0]} rotation={[Math.PI, 0, 0]} color={palette.yellow} flat />
        <Cone r={0.32} h={1.1} position={[0, -0.5, 0]} rotation={[Math.PI, 0, 0]} color={'#ffffff'} flat />
        <Glow r={0.7} position={[0, -0.4, 0]} color={palette.orange} intensity={0.5} />
      </group>
      <group position={[0, -0.8, 0]}>
        {Array.from({length: 28}, (_, i) => {
          const p = exhaustParticle(i, t, 28);
          return <mesh key={i} position={[p.x, p.y, p.z]} scale={p.radius}>
            <sphereGeometry args={[1, 10, 8]} />
            <meshBasicMaterial color={i % 3 === 0 ? "#ffd1a0" : "#c5cbd5"} transparent opacity={p.opacity} depthWrite={false} />
          </mesh>;
        })}
      </group>
    </group>
  );
}
