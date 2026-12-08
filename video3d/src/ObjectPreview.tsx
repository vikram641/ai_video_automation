import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Person} from './characters/Person';
import {FONT, FitBox, Floor, Lights, palette} from './kit';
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
  if (!Obj) throw new Error(`[object-error] ${object}: missing preview component`);
  // same view as the real video (camera 0,2.9,12.5) so the review sees what the viewer sees: flat 2D characters in front, props behind
  const isolated = Boolean(pending);
  const cam: [number, number, number] = kind === 'set' ? [0, 2.9, 12.5] : kind === 'hero' ? [0, 3.2, 14] : [0, 2.9, 12.5];
  return (
    <AbsoluteFill style={{background: '#20263a'}}>
      <ThreeCanvas width={width} height={height} camera={{fov: 42, position: cam}} onCreated={({camera}) => camera.lookAt(0, 2.6, -1)}>
        {kind !== 'set' && (
          <>
            <color attach="background" args={['#2a3350']} />
            <Floor color={'#3a4566'} color2={'#323b5a'} pattern="grid" repeat={30} />
            <Lights mood="studio" />
          </>
        )}
        {Obj && kind === 'set' && (
          <React.Fragment>
            <Safe name={object}>
              <Obj t={t} text={text ?? 'WELCOME'} accent={palette.orange} />
            </Safe>
          </React.Fragment>
        )}
        {Obj && kind !== 'set' && (
          <group position={isolated ? [0, 0, 0] : kind === 'hero' ? [0, 0, -0.6] : [1.9, 0, -1.0]} scale={kind === 'hero' ? 1.25 : 0.85}>
            <FitBox maxW={kind === 'hero' ? 4 : 1.9} maxD={kind === 'hero' ? 4 : 1.9} maxH={kind === 'hero' ? 5.8 : 3.2}>
              <Safe name={object}>
                <Obj t={t} text={text ?? 'WELCOME'} accent={palette.orange} />
              </Safe>
            </FitBox>
          </group>
        )}
        {!isolated && <Person flat t={t} position={kind === 'hero' ? [-2.2, 0, 1.5] : [-0.7, 0, 0.3]} expression="happy" look={{body: palette.yellow}} />}
        {!isolated && kind === 'set' && <Person flat t={t} seed={2} position={[1.0, 0, 0.3]} expression="neutral" look={{body: '#2f6fe0', hat: 'cap'}} />}
      </ThreeCanvas>
      <div style={{position: 'absolute', left: 30, top: 24, fontFamily: FONT, fontWeight: 800, fontSize: 44, color: 'white', textShadow: '0 3px 8px #000'}}>
        {object} · {design} {Obj ? '' : '— NOT FOUND'}
      </div>
    </AbsoluteFill>
  );
};
