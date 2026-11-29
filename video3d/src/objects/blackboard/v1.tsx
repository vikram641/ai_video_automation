import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Box, Cyl, ObjectMeta, ObjectProps, palette, Shadow, Stick, wave} from '../../kit';

export const meta: ObjectMeta = {name: 'blackboard', kind: 'prop', description: 'Green chalkboard on a wooden easel with hand-written chalk text, chalk and eraser on the tray'};

const BOARD = '#2f5f45';

function useChalkTexture(text: string) {
  return useMemo(() => {
    const w = 1024;
    const h = 700;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    g.fillStyle = BOARD;
    g.fillRect(0, 0, w, h);
    // faint smudges
    g.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 6; i++) g.fillRect(80 + i * 140, 90 + (i % 3) * 170, 220, 60);
    const lines = text.split('\n');
    let size = (h / Math.max(1, lines.length)) * 0.55;
    g.font = `700 ${size}px "Comic Sans MS", "Chalkboard SE", "Noto Sans", Arial, sans-serif`;
    const widest = Math.max(...lines.map((l) => g.measureText(l).width), 1);
    size = Math.min(size, (size * w * 0.86) / widest);
    g.font = `700 ${size}px "Comic Sans MS", "Chalkboard SE", "Noto Sans", Arial, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#f7f7ee';
    g.shadowColor = 'rgba(255,255,255,0.5)';
    g.shadowBlur = 6;
    lines.forEach((l, i) => g.fillText(l, w / 2, (h / (lines.length + 1)) * (i + 1), w * 0.9));
    // underline doodle
    g.strokeStyle = '#ffd23f';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(w * 0.22, h * 0.86);
    g.quadraticCurveTo(w * 0.5, h * 0.8, w * 0.78, h * 0.86);
    g.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, [text]);
}

export default function Blackboard({t, text}: ObjectProps) {
  const tex = useChalkTexture(text || 'E = mc²');
  const W = 1.55;
  const H = 1.06;
  return (
    <group rotation={[0, wave(t, 0.1, 0.03), 0]}>
      <Shadow r={0.95} />
      {/* easel legs (A-frame) */}
      <Stick from={[-0.62, 0, 0.25]} to={[-0.42, 2.45, 0.02]} r={0.04} color={palette.wood} />
      <Stick from={[0.62, 0, 0.25]} to={[0.42, 2.45, 0.02]} r={0.04} color={palette.wood} />
      <Stick from={[0, 0, -0.65]} to={[0, 2.35, -0.04]} r={0.035} color={palette.wood} />
      <Stick from={[-0.57, 0.6, 0.22]} to={[0.57, 0.6, 0.22]} r={0.03} color={palette.wood} />
      <Cyl r={0.06} h={0.1} position={[0, 2.42, 0.0]} rotation={[Math.PI / 2, 0, 0]} color={palette.brown} />
      {/* board */}
      <group position={[0, 1.65, 0.12]} rotation={[-0.1, 0, 0]}>
        <Box size={[W + 0.16, H + 0.16, 0.08]} color={'#a8703f'} radius={0.04} />
        <mesh position={[0, 0, 0.045]}>
          <planeGeometry args={[W, H]} />
          <meshStandardMaterial map={tex} roughness={0.9} emissive={'#ffffff'} emissiveMap={tex} emissiveIntensity={0.15} />
        </mesh>
        {/* chalk tray */}
        <Box size={[W + 0.1, 0.05, 0.16]} position={[0, -H / 2 - 0.1, 0.08]} color={'#8a5a3b'} radius={0.02} />
        <Box size={[0.26, 0.08, 0.1]} position={[0.5, -H / 2 - 0.03, 0.08]} color={palette.dark} radius={0.02} />
        <Box size={[0.24, 0.035, 0.08]} position={[0.5, -H / 2 + 0.02, 0.08]} color={palette.offWhite} radius={0.01} />
        <Cyl r={0.018} h={0.14} rotation={[0, 0, Math.PI / 2]} position={[-0.4, -H / 2 - 0.05, 0.1]} color={palette.white} />
        <Cyl r={0.018} h={0.1} rotation={[0, 0.4, Math.PI / 2]} position={[-0.2, -H / 2 - 0.05, 0.1]} color={palette.pink} />
        <Cyl r={0.018} h={0.1} rotation={[0, -0.3, Math.PI / 2]} position={[-0.6, -H / 2 - 0.05, 0.1]} color={palette.yellow} />
      </group>
    </group>
  );
}
