import React from 'react';
import {Box, Cyl, Floor, Glow, Label, Lights, ObjectMeta, ObjectProps, palette, Plane, rand, Sphere} from '../../kit';

export const meta: ObjectMeta = {
  name: 'shop_counter',
  kind: 'set',
  description: 'Bright prize shop: glass display counter with clerk area and register, wall shelves packed with colourful prizes and plushies, big headline sign, THANK YOU sign over the side door',
};

const PRODUCTS = [palette.red, palette.yellow, palette.blue, palette.green, palette.orange, palette.pink, palette.purple, palette.teal, palette.white, palette.sky];

/** one shelf board packed with products (boxes, cans, plush balls) */
const ShelfRow: React.FC<{seed: number; y: number; x0: number; len: number; z: number; rotY?: number; ox?: number}> = ({seed, y, x0, len, z, rotY = 0, ox = 0}) => {
  const items: React.ReactNode[] = [];
  let x = 0.2;
  let k = 0;
  while (x < len - 0.2) {
    const s = seed * 101 + k * 7;
    const c = PRODUCTS[Math.floor(rand(s) * PRODUCTS.length)];
    const kind = Math.floor(rand(s + 3) * 4);
    const w = kind === 2 ? 0.5 : 0.32 + rand(s + 1) * 0.18;
    const cx = x + w / 2;
    if (kind === 0) {
      const h = 0.45 + rand(s + 2) * 0.35;
      items.push(<Box key={k} size={[w, h, 0.42]} position={[cx, h / 2, 0]} color={c} radius={0.04} />);
    } else if (kind === 1) {
      const h = 0.4 + rand(s + 2) * 0.25;
      items.push(<Cyl key={k} r={w / 2.3} h={h} position={[cx, h / 2, 0]} color={c} sides={16} />);
    } else if (kind === 2) {
      items.push(<Sphere key={k} r={0.25} position={[cx, 0.25, 0]} color={c} />);
    } else {
      items.push(<Box key={k} size={[w, 0.3, 0.42]} position={[cx, 0.15, 0]} rotation={[0, 0, 0.0]} color={c} radius={0.1} />);
    }
    x += w + 0.06;
    k++;
  }
  return (
    <group position={[ox, 0, 0]}>
      <group position={[x0, y, z]} rotation={[0, rotY, 0]}>
        <Box size={[len, 0.07, 0.6]} position={[len / 2, -0.035, 0]} color={'#f2ece0'} radius={0.01} />
        {items}
      </group>
    </group>
  );
};

export default function ShopCounter({t, text, accent}: ObjectProps) {
  const a = accent ?? palette.red;
  const blink = Math.sin(t * 4) > 0;
  return (
    <group>
      <color attach="background" args={['#f7e9d2']} />
      <Lights mood="studio" t={t} />
      <Floor color={'#e9dcc6'} color2={'#d8c8ae'} pattern="checker" repeat={16} />

      {/* walls */}
      <Plane size={[14, 9]} position={[0, 4.5, -6.6]} color={'#ffe6b8'} />
      <Box size={[14, 1.2, 0.1]} position={[0, 0.6, -6.5]} color={'#c94a3a'} radius={0} />
      {[-1, 1].map((s) => (
        <Plane key={s} size={[12, 9]} position={[s * 4.9, 4.5, -1]} rotation={[0, (-s * Math.PI) / 2, 0]} color={'#ffdca6'} />
      ))}

      {/* back wall shelving packed with prizes */}
      <Box size={[5.8, 4.3, 0.3]} position={[-0.75, 2.65, -6.45]} color={'#8a5a3b'} radius={0.04} />
      {[0.95, 1.95, 2.95, 3.95].map((y, i) => (
        <ShelfRow key={y} seed={i + 1} y={y} x0={-3.55} len={5.6} z={-6.05} />
      ))}
      {/* side wall shelves (depth) */}
      {[-1, 1].map((s) =>
        [1.3, 2.35, 3.4, 4.45].map((y, i) => (
          <ShelfRow key={`${s}${y}`} seed={20 + i + (s > 0 ? 10 : 0)} y={y} x0={0} len={4.2} z={0} rotY={(-s * Math.PI) / 2} ox={0} />
        )),
      ).map((rows, si) => (
        <group key={si} position={[si === 0 ? -4.55 : 4.55, 0, si === 0 ? -1.6 : -5.8]}>
          {rows}
        </group>
      ))}

      {/* headline sign over the shelves */}
      <group position={[-0.4, 5.45, -6.3]}>
        <Box size={[6.8, 1.3, 0.16]} position={[0, 0, -0.05]} color={a} radius={0.14} />
        <Box size={[6.5, 1.05, 0.2]} color={'#3a0e1c'} radius={0.1} />
        <Label text={text || 'PRIZE COUNTER'} w={6.0} h={0.85} color={palette.yellow} position={[0, 0, 0.11]} />
        {Array.from({length: 12}).map((_, i) => (
          <Glow key={i} r={0.07} position={[-3.15 + i * 0.573, -0.62, 0.12]} color={(i % 2 === 0) === blink ? '#fff2a0' : '#ffb040'} intensity={0.95} />
        ))}
      </group>

      {/* side door + THANK YOU sign */}
      <group position={[3.25, 0, -6.5]}>
        <Box size={[1.5, 3.2, 0.12]} position={[0, 1.6, 0]} color={'#6b4a32'} radius={0.03} />
        <Box size={[1.2, 2.9, 0.06]} position={[0, 1.5, 0.07]} color={'#5a9ad0'} opacity={0.75} radius={0.02} />
        <Sphere r={0.06} position={[-0.45, 1.5, 0.14]} color={palette.yellow} metal />
        <Box size={[1.8, 0.5, 0.08]} position={[0, 3.6, 0.05]} color={palette.green} emissive={palette.green} emissiveIntensity={0.5} radius={0.06} />
        <Label text="THANK YOU" w={1.6} h={0.36} color={palette.white} position={[0, 3.6, 0.1]} />
      </group>

      {/* glass display counter */}
      <group position={[-0.5, 0, -3.9]}>
        <Box size={[5.4, 1.0, 1.0]} position={[0, 0.5, 0]} color={'#ffffff'} radius={0.06} />
        {Array.from({length: 6}).map((_, i) => (
          <Box key={i} size={[0.42, 0.9, 0.02]} position={[-2.25 + i * 0.9, 0.5, 0.51]} color={a} radius={0} />
        ))}
        <Box size={[5.4, 0.7, 1.0]} position={[0, 1.36, 0]} color={'#cfeeff'} opacity={0.35} radius={0.04} />
        <Box size={[5.2, 0.05, 0.9]} position={[0, 1.03, 0]} color={'#fffbe8'} emissive={'#fff4c0'} emissiveIntensity={0.8} radius={0} />
        {Array.from({length: 7}).map((_, i) => {
          const c = PRODUCTS[(i * 3 + 1) % PRODUCTS.length];
          return i % 2 ? (
            <Sphere key={i} r={0.18} position={[-2.1 + i * 0.7, 1.25, 0.05]} color={c} />
          ) : (
            <Box key={i} size={[0.3, 0.32, 0.3]} position={[-2.1 + i * 0.7, 1.22, 0.05]} color={c} radius={0.05} />
          );
        })}
        <Box size={[5.6, 0.1, 1.15]} position={[0, 1.76, 0]} color={palette.wood} radius={0.04} />
        {/* register + bell */}
        <Box size={[0.8, 0.45, 0.6]} position={[1.9, 2.04, -0.1]} color={palette.dark} radius={0.06} />
        <Box size={[0.6, 0.32, 0.05]} position={[1.9, 2.42, -0.25]} rotation={[-0.3, 0, 0]} color={'#0b1a33'} emissive={'#3dff8a'} emissiveIntensity={0.5} radius={0.02} />
        <Cyl r={0.12} rTop={0.03} rBottom={0.12} h={0.12} position={[-1.8, 1.87, 0.2]} color={palette.yellow} metal />
        {/* prize tickets jar */}
        <Cyl r={0.2} h={0.42} position={[-1.2, 2.02, 0.1]} color={'#dff3ff'} opacity={0.6} />
        <Cyl r={0.17} h={0.25} position={[-1.2, 1.94, 0.1]} color={palette.orange} />
      </group>
      {/* clerk stool behind the counter */}
      <Cyl r={0.3} h={0.12} position={[0.6, 1.1, -5.0]} color={palette.red} />

      {/* hanging plushies on the left side wall area */}
      {[-3.6, -2.6].map((x, i) => (
        <group key={x} position={[x, 5.4, -4.2 + i * 0.4]}>
          <Cyl r={0.01} h={1.0} position={[0, 0.9, 0]} color={palette.ink} />
          <Sphere r={0.35} color={i ? palette.pink : palette.sky} />
          <Sphere r={0.12} position={[-0.22, 0.3, 0]} color={i ? palette.pink : palette.sky} />
          <Sphere r={0.12} position={[0.22, 0.3, 0]} color={i ? palette.pink : palette.sky} />
        </group>
      ))}

      {/* ceiling lights */}
      {[-4.5, -1.5, 1.5].map((z) => (
        <Box key={z} size={[3.4, 0.08, 0.5]} position={[0, 7.9, z]} color={'#ffffff'} emissive={'#ffffff'} emissiveIntensity={1.2} radius={0} />
      ))}
      <pointLight position={[0, 5.5, -3]} color={'#fff0d0'} intensity={30} distance={12} decay={2} />
      <pointLight position={[-0.5, 2.2, -3.2]} color={'#fff4c0'} intensity={6} distance={4} decay={2} />
    </group>
  );
}
