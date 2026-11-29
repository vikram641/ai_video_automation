import React from 'react';
import {Box, Cone, Cyl, Floor, Label, Lights, ObjectMeta, ObjectProps, palette, Particles, rand, Sky, Sphere, Stick} from '../../kit';

export const meta: ObjectMeta = {
  name: 'parade_route',
  kind: 'set',
  description: 'Festive city boulevard on parade day: blue barricades, cheering crowd, bunting flags overhead, colourful buildings, falling confetti',
};

const BUILD = [palette.pink, palette.sky, palette.yellow, palette.teal, palette.orange, palette.offWhite, palette.purple];
const FLAGS = [palette.red, palette.yellow, palette.blue, palette.green, palette.pink, palette.orange];
const SHIRTS = [palette.red, palette.blue, palette.yellow, palette.green, palette.purple, palette.orange, palette.pink, palette.teal];
const SKIN = ['#f2c9a0', '#c98b5e', '#8a5a3b', '#f5d6b8'];

export default function ParadeRoute({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.red;
  // bunting rope: sagging curve between x=-7 and x=7 at z
  const bunting = (z: number, y0: number, sag: number, seed: number) => {
    const n = 22;
    return Array.from({length: n}).map((_, i) => {
      const u = i / (n - 1);
      const x = -7 + u * 14;
      const y = y0 - sag * 4 * u * (1 - u);
      const sway = Math.sin(t * 2 + i * 0.7 + seed) * 0.12;
      return (
        <Cone
          key={i}
          r={0.2}
          h={0.42}
          sides={3}
          position={[x, y - 0.22, z]}
          rotation={[Math.PI + sway, 0, 0]}
          color={FLAGS[(i + seed) % FLAGS.length]}
        />
      );
    });
  };
  return (
    <group>
      <Sky top={'#5aaeff'} bottom={'#fbe9ff'} />
      <Lights mood="day" t={t} />
      <Floor color={'#4a4f5c'} />
      {/* street markings */}
      {Array.from({length: 10}).map((_, i) => (
        <Box key={i} size={[1.1, 0.02, 0.14]} position={[-12 + i * 2.7, 0.011, 1.6]} color={palette.yellow} radius={0} />
      ))}
      {/* sidewalk */}
      <Box size={[40, 0.14, 4]} position={[0, 0.07, -4.4]} color={'#c9c2b4'} radius={0} />
      {/* buildings */}
      {Array.from({length: 7}).map((_, i) => {
        const x = -9 + i * 3;
        const h = 5 + rand(i + 11) * 3;
        return (
          <group key={i} position={[x, 0, -7.6]}>
            <Box size={[2.9, h, 2]} position={[0, h / 2, 0]} color={BUILD[i % BUILD.length]} radius={0.05} />
            <Box size={[3.1, 0.25, 2.2]} position={[0, h, 0]} color={palette.offWhite} radius={0.05} />
            {Array.from({length: Math.floor((h - 1.4) / 1.1)}).map((__, r) =>
              [-0.8, 0, 0.8].map((wx, k) => (
                <Box key={`${r}-${k}`} size={[0.45, 0.6, 0.04]} position={[wx, 1.9 + r * 1.1, 1.01]} color={'#cfe9ff'} radius={0.02} />
              )),
            )}
            <Box size={[1.6, 0.4, 0.5]} position={[0, 1.3, 1.1]} rotation={[0.4, 0, 0]} color={i % 2 ? palette.red : palette.green} radius={0.04} />
          </group>
        );
      })}
      {/* banner across street */}
      <group position={[0, 4.2, -5.6]}>
        <Box size={[4.4, 0.95, 0.1]} color={a} radius={0.06} />
        <Label text={text || 'PARADE DAY'} w={4.1} h={0.8} position={[0, 0, 0.06]} color={palette.white} />
        <Stick from={[-2.2, 0.3, 0]} to={[-6, 1.1, -1.5]} r={0.02} color={palette.ink} />
        <Stick from={[2.2, 0.3, 0]} to={[6, 1.1, -1.5]} r={0.02} color={palette.ink} />
      </group>
      {/* bunting */}
      {bunting(-6.2, 6.4, 0.9, 0)}
      {bunting(-3.2, 5.6, 0.6, 3)}
      {/* lamp posts holding the bunting */}
      {[-3.4, 3.4].map((x) => (
        <group key={x} position={[x, 0, -3.2]}>
          <Cyl r={0.07} h={4.5} position={[0, 2.25, 0]} color={palette.dark} />
          <Sphere r={0.18} position={[0, 4.6, 0]} color={'#fff2c4'} emissive={palette.yellow} emissiveIntensity={0.5} />
          <Box size={[0.5, 0.8, 0.04]} position={[0.3, 3.4, 0]} color={x < 0 ? palette.blue : palette.yellow} radius={0.03} />
        </group>
      ))}
      {/* crowd behind barricades */}
      {Array.from({length: 34}).map((_, i) => {
        const row = i % 2;
        const x = -7 + (i / 34) * 14 + rand(i + 3) * 0.3;
        const z = -3.6 - row * 0.55;
        const hop = Math.max(0, Math.sin(t * 5 + i * 1.7)) * 0.12;
        const s = 0.85 + rand(i + 50) * 0.3;
        return (
          <group key={i} position={[x, hop, z]} scale={s}>
            <Cyl rTop={0.16} rBottom={0.2} h={0.75} position={[0, 0.5, 0]} color={SHIRTS[i % SHIRTS.length]} />
            <Sphere r={0.19} position={[0, 1.08, 0]} color={SKIN[i % SKIN.length]} />
            {rand(i + 9) > 0.55 && <Stick from={[0.12, 0.75, 0]} to={[0.28, 1.35 + hop, 0.05]} r={0.04} color={SHIRTS[i % SHIRTS.length]} />}
          </group>
        );
      })}
      {/* barricades */}
      {Array.from({length: 6}).map((_, i) => (
        <group key={i} position={[-6.25 + i * 2.5, 0, -2.7]}>
          <Box size={[2.2, 0.22, 0.08]} position={[0, 0.82, 0]} color={palette.blue} radius={0.04} />
          <Box size={[2.2, 0.12, 0.08]} position={[0, 0.5, 0]} color={palette.white} radius={0.03} />
          {[-0.95, 0.95].map((x) => (
            <group key={x}>
              <Box size={[0.08, 0.95, 0.08]} position={[x, 0.48, 0]} color={palette.steel} radius={0.02} />
              <Box size={[0.1, 0.05, 0.5]} position={[x, 0.03, 0]} color={palette.steel} radius={0.02} />
            </group>
          ))}
        </group>
      ))}
      {/* confetti */}
      {[palette.red, palette.yellow, palette.blue, palette.pink, palette.green, palette.white].map((c, k) => (
        <group key={k} position={[0, 0.2, -1]}>
          <Particles t={t} count={45} area={[12, 7, 7]} color={c} size={0.09} fall={0.45} seed={k + 3} />
        </group>
      ))}
    </group>
  );
}
