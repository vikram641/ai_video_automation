import React from 'react';
import {Box, Cyl, Floor, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, rand, Sky} from '../../kit';

export const meta: ObjectMeta = {name: 'city_street', kind: 'set', description: 'Daytime downtown street: road, sidewalks, colourful buildings with windows, street lamps, billboard'};

const COLORS = [palette.sky, palette.orange, palette.teal, palette.offWhite, palette.pink, palette.yellow, palette.steel];

export default function CityStreet({t, text}: ObjectProps) {
  return (
    <group>
      <Sky top={'#5fb4ff'} bottom={'#dff1ff'} />
      <Lights mood="day" t={t} />
      <Floor color={'#3a3f4b'} />
      {/* sidewalk + road markings */}
      <Box size={[40, 0.12, 3]} position={[0, 0.06, -3.2]} color={'#b9b4a8'} radius={0} />
      {Array.from({length: 10}).map((_, i) => (
        <Box key={i} size={[1.2, 0.02, 0.15]} position={[-12 + i * 2.8, 0.011, 2.4]} color={palette.white} radius={0} />
      ))}
      {/* buildings */}
      {Array.from({length: 9}).map((_, i) => {
        const x = -12 + i * 3;
        const h = 4 + rand(i + 3) * 6;
        const c = COLORS[i % COLORS.length];
        return (
          <group key={i} position={[x, 0, -6 - rand(i) * 1.5]}>
            <Box size={[2.8, h, 2.4]} position={[0, h / 2, 0]} color={c} radius={0.05} />
            {Array.from({length: Math.floor(h / 1.1)}).map((__, r) =>
              [-0.75, 0, 0.75].map((wx, k) => (
                <Box key={`${r}-${k}`} size={[0.45, 0.55, 0.04]} position={[wx, 1 + r * 1.05, 1.21]} color={'#bfe3ff'} emissive={rand(i * 9 + r * 3 + k) > 0.8 ? palette.yellow : undefined} emissiveIntensity={0.4} radius={0.02} />
              )),
            )}
          </group>
        );
      })}
      {/* street lamps */}
      {[-4.5, 4.5].map((x) => (
        <group key={x} position={[x, 0, -2.4]}>
          <Cyl r={0.06} h={3.6} position={[0, 1.8, 0]} color={palette.dark} />
          <Box size={[0.7, 0.14, 0.3]} position={[0.3, 3.6, 0]} color={palette.dark} />
          <Glow r={0.1} position={[0.45, 3.5, 0]} color={'#fff2c4'} />
        </group>
      ))}
      {/* billboard */}
      <group position={[3.5, 5.6, -4.6]}>
        <Box size={[3.2, 1.6, 0.15]} color={palette.white} radius={0.05} />
        <Label text={text || 'BIG NEWS'} w={3} h={1.2} position={[0, 0, 0.09]} color={palette.red} />
      </group>
    </group>
  );
}
