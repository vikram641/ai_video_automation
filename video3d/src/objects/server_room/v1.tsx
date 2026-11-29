import React from 'react';
import {Box, Floor, Label, Lights, ObjectMeta, ObjectProps, palette, Plane, rand, Screen, Torus} from '../../kit';

export const meta: ObjectMeta = {name: 'server_room', kind: 'set', description: 'Data center: rows of tall black server racks with blinking LEDs, overhead cables, cool blue light, raised floor tiles'};

const LED_COLORS = [palette.green, palette.glow, palette.green, palette.yellow, '#4da3ff'];

const Rack: React.FC<{t: number; seed: number; position: [number, number, number]; rotation?: [number, number, number]}> = ({t, seed, position, rotation}) => {
  const units = [0.7, 1.25, 1.8, 2.35, 2.9, 3.45];
  return (
    <group position={position} rotation={rotation}>
      <Box size={[1.05, 4.2, 1.2]} position={[0, 2.1, 0]} color={'#1a1f2e'} radius={0.06} />
      <Box size={[0.9, 0.1, 0.02]} position={[0, 4.0, 0.61]} color={'#4da3ff'} emissive={'#4da3ff'} emissiveIntensity={1.2} radius={0} />
      {units.map((y, i) => (
        <group key={i} position={[0, y, 0.6]}>
          <Box size={[0.9, 0.42, 0.04]} color={i % 3 === 1 ? '#2c3550' : '#252c40'} radius={0.03} />
          {[0, 1, 2].map((k) => {
            const s = seed * 31 + i * 7 + k;
            const on = Math.sin(t * (2 + rand(s) * 5) + rand(s + 3) * 10) > -0.2;
            const c = LED_COLORS[Math.floor(rand(s + 9) * LED_COLORS.length)];
            return <Box key={k} size={[0.07, 0.07, 0.02]} position={[0.22 + k * 0.12, 0.08, 0.03]} color={on ? c : '#203028'} flat radius={0} />;
          })}
          <Box size={[0.4, 0.04, 0.02]} position={[-0.2, -0.08, 0.03]} color={'#111520'} radius={0} />
        </group>
      ))}
    </group>
  );
};

export default function ServerRoom({t, text, accent}: ObjectProps) {
  const a = accent ?? '#4da3ff';
  return (
    <group>
      <color attach="background" args={['#0a1226']} />
      <Lights mood="night" t={t} />
      <hemisphereLight args={['#6fb4ff', '#0a1226', 0.6]} />
      <Floor color={'#4a5878'} color2={'#7fa6e0'} pattern="grid" repeat={20} />
      {/* back wall */}
      <Plane size={[30, 14]} position={[0, 6, -6.4]} color={'#16213f'} />
      {/* back row of racks */}
      {[-3.75, -2.65, -1.55, 1.55, 2.65, 3.75].map((x, i) => (
        <Rack key={x} t={t} seed={i + 1} position={[x, 0, -5.4]} />
      ))}
      {/* status screen between racks */}
      <Screen w={1.8} h={1.1} position={[0, 3.3, -5.7]} text={text || 'ONLINE'} sub="99.99% UPTIME" bg={'#071a33'} fg={palette.glow} />
      <Box size={[1.7, 2.2, 0.8]} position={[0, 1.1, -5.6]} color={'#222a3e'} radius={0.06} />
      <Box size={[1.3, 0.12, 0.02]} position={[0, 1.6, -5.19]} color={a} emissive={a} emissiveIntensity={1} radius={0} />
      {/* side rows (aisle) */}
      {[-3.3, -2.15].map((z, i) => (
        <Rack key={`l${z}`} t={t} seed={20 + i} position={[-2.75, 0, z]} rotation={[0, Math.PI / 2, 0]} />
      ))}
      {[-3.3, -2.15].map((z, i) => (
        <Rack key={`r${z}`} t={t} seed={40 + i} position={[2.75, 0, z]} rotation={[0, -Math.PI / 2, 0]} />
      ))}
      {/* overhead cable tray + drooping cables */}
      <Box size={[7.6, 0.12, 0.6]} position={[0, 4.75, -5.2]} color={palette.gray} radius={0.02} metal />
      {[
        [-2.8, palette.yellow],
        [-1.7, palette.blue],
        [1.7, palette.red],
        [2.8, palette.green],
      ].map(([x, c], i) => (
        <Torus key={i} r={0.45} tube={0.04} arc={Math.PI} position={[x as number, 4.7, -4.9]} rotation={[0, 0, Math.PI]} color={c as string} />
      ))}
      {/* blue ceiling light strips */}
      {[-1.6, 1.6].map((x) => (
        <group key={x}>
          <Box size={[0.25, 0.06, 6]} position={[x, 6.8, -3.2]} color={a} emissive={a} emissiveIntensity={1.5} radius={0} />
        </group>
      ))}
            {/* raised-floor vent tiles in the aisle */}
      {[-4.4, -3.6, -2.8].map((z) => (
        <Box key={z} size={[0.8, 0.02, 0.6]} position={[0, 0.01, z]} color={'#5e6b82'} radius={0} />
      ))}
      <Label text="DATA CENTER A" w={2.4} h={0.36} position={[0, 5.4, -6.35]} color={palette.sky} />
    </group>
  );
}
