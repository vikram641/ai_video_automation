import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Person, Look} from './characters/Person';
import {FONT, Floor, Lights} from './kit';
import {useFont} from './font';
import presets from '../characters.json';

/** Check sheet: 5 character presets side by side (start = index into characters.json). */
export const Lineup: React.FC<{start: number}> = ({start}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const ready = useFont();
  const names = Object.keys(presets).filter((k) => !k.startsWith('_')).slice(start, start + 5);
  if (!ready) return null;
  return (
    <AbsoluteFill style={{background: '#2a3350'}}>
      <ThreeCanvas width={width} height={height} camera={{fov: 40, position: [0, 2.2, 10.5]}} onCreated={({camera}) => camera.lookAt(0, 1.4, 0)}>
        <color attach="background" args={['#2a3350']} />
        <Floor color={'#3a4566'} color2={'#323b5a'} pattern="grid" repeat={30} />
        <Lights mood="studio" />
        <directionalLight position={[0, 3, 10]} intensity={1.1} />
        {names.map((n, i) => (
          <Person key={n} t={frame / fps + i} position={[(i - 2) * 1.75, 0, 0]} look={(presets as Record<string, Look>)[n]} expression="happy" action="idle" seed={i} />
        ))}
      </ThreeCanvas>
      {names.map((n, i) => (
        <div key={n} style={{position: 'absolute', bottom: 40, left: `${10 + i * 16.5}%`, width: '14%', textAlign: 'center', fontFamily: FONT, fontWeight: 800, fontSize: 26, color: 'white'}}>{n}</div>
      ))}
    </AbsoluteFill>
  );
};
