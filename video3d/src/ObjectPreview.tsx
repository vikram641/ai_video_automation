import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Person} from './characters/Person';
import {FONT, Floor, Lights, palette} from './kit';
import {useFont} from './font';
import {Safe} from './Safe';
import {resolveObject} from './objects/lookup';
import {META} from './objects/registry';
import {PENDING_META} from './objects_pending/registry';
import type {PreviewProps} from './types';

/** Still/preview of one object design (bot sends these for approval). A character stands next to it for scale. */
export const ObjectPreview: React.FC<PreviewProps> = ({object, design, pending, text}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const ready = useFont();
  const t = frame / fps + 1.2;
  const Obj = resolveObject(object, design, pending);
  const meta = ((pending ? PENDING_META : META) as Record<string, {kind?: string}>)[object] ?? {};
  const kind = meta.kind ?? 'prop';
  if (!ready) return null;
  const cam: [number, number, number] = kind === 'set' ? [0, 2.4, 9.5] : kind === 'hero' ? [2.5, 3, 11] : [2.2, 2.4, 7.5];
  return (
    <AbsoluteFill style={{background: '#20263a'}}>
      <ThreeCanvas width={width} height={height} camera={{fov: 42, position: cam}} onCreated={({camera}) => camera.lookAt(0, kind === 'hero' ? 2.2 : 1.3, 0)}>
        {kind !== 'set' && (
          <>
            <color attach="background" args={['#2a3350']} />
            <Floor color={'#3a4566'} color2={'#323b5a'} pattern="grid" repeat={30} />
            <Lights mood="studio" />
          </>
        )}
        {Obj && (
          <Safe name={object}>
            <Obj t={t} text={text ?? 'BREAKING NEWS'} accent={palette.orange} />
          </Safe>
        )}
        <Person t={t} position={kind === 'set' ? [0, 0, 0.5] : kind === 'hero' ? [-2.6, 0, 1.5] : [-1.7, 0, 0.4]} expression="happy" look={{body: palette.yellow}} />
      </ThreeCanvas>
      <div style={{position: 'absolute', left: 30, top: 24, fontFamily: FONT, fontWeight: 800, fontSize: 44, color: 'white', textShadow: '0 3px 8px #000'}}>
        {object} · {design} {Obj ? '' : '— NOT FOUND'}
      </div>
    </AbsoluteFill>
  );
};
