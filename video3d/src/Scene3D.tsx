import React, {useLayoutEffect} from 'react';
import {useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {Person} from './characters/Person';
import {ease, Lights, palette, Sky, Stars, V3} from './kit';
import {Safe} from './Safe';
import {resolveObject} from './objects/lookup';
import type {CameraMove, Scene, Slot} from './types';

const SLOT: Record<Slot, {pos: V3; scale: number}> = {
  left: {pos: [-1.55, 0, 0.5], scale: 1},
  right: {pos: [1.55, 0, 0.5], scale: 1},
  center: {pos: [0, 0, 0.9], scale: 1},
  table: {pos: [0, 0, 1.3], scale: 0.8},
  back: {pos: [0, 0, -2.4], scale: 1.4},
  hero: {pos: [0, 0, -0.6], scale: 1.25},
  sky: {pos: [0, 3.4, -3], scale: 1},
};

const charX = (n: number, i: number, hasSide: {left: boolean; right: boolean}) => {
  const layouts: Record<number, number[]> = {1: [0], 2: [-0.8, 0.8], 3: [-1.3, 0, 1.3], 4: [-1.6, -0.55, 0.55, 1.6]};
  let xs = layouts[Math.min(4, n)] ?? [0];
  if (n === 1 && hasSide.left && !hasSide.right) xs = [0.6];
  if (n === 1 && hasSide.right && !hasSide.left) xs = [-0.6];
  return xs[i] ?? 0;
};

const CameraRig: React.FC<{move: CameraMove; t: number; dur: number; heroOnly: boolean}> = ({move, t, dur, heroOnly}) => {
  const {camera} = useThree();
  useLayoutEffect(() => {
    const p = ease(t, 0, dur);
    let pos = new THREE.Vector3(0, heroOnly ? 2.8 : 2.3, heroOnly ? 14 : 9.2);
    let look = new THREE.Vector3(0, heroOnly ? 2.6 : 1.55, 0);
    switch (move) {
      case 'push_in':
        pos.z -= 2.2 * p;
        pos.y -= 0.2 * p;
        break;
      case 'pull_out':
        pos.z += 2.5 * p - 0.8;
        break;
      case 'orbit': {
        const a = (p - 0.5) * 0.7;
        const r = pos.z;
        pos = new THREE.Vector3(Math.sin(a) * r, pos.y, Math.cos(a) * r);
        break;
      }
      case 'pan_left':
        pos.x += 1.2 - 2.4 * p;
        look.x += 0.8 - 1.6 * p;
        break;
      case 'pan_right':
        pos.x += -1.2 + 2.4 * p;
        look.x += -0.8 + 1.6 * p;
        break;
      case 'low_angle':
        pos.y = 0.5;
        pos.z -= (heroOnly ? 0.5 : 1.2) + 0.6 * p;
        look.y = heroOnly ? 3 : 2.1;
        break;
      case 'high_angle':
        pos.y = 6.5 - p * 0.8;
        pos.z -= 1;
        look.y = 0.6;
        break;
      case 'shake':
        pos.x += Math.sin(t * 37) * 0.06;
        pos.y += Math.cos(t * 29) * 0.06;
        pos.z -= 1;
        break;
      case 'close_up':
        pos.z = 4.6 - p * 0.5;
        pos.y = 2.15;
        look.y = 1.95;
        break;
      case 'wide':
        pos.z += 3.5 - p * 0.6;
        pos.y += 1.2;
        look.y += 0.6;
        break;
    }
    camera.position.copy(pos);
    camera.lookAt(look);
    camera.updateProjectionMatrix();
  }, [camera, move, t, dur, heroOnly]);
  return null;
};

export const Scene3D: React.FC<{scene: Scene; width: number; height: number}> = ({scene, width, height}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const dur = scene.duration / fps;
  const Set = scene.set ? resolveObject(scene.set.name, scene.set.design) : null;
  const props = (scene.props ?? []).slice(0, 3);
  const chars = (scene.characters ?? []).slice(0, 4);
  const sideOf = (p: {slot?: Slot}, i: number): Slot => {
    const sl = p.slot ?? (props.length === 1 ? 'center' : i === 0 ? 'left' : 'right');
    return chars.length > 0 && (sl === 'center' || sl === 'table') ? (i === 0 ? 'right' : 'left') : sl;
  };
  const side = {left: props.some((p, i) => sideOf(p, i) === 'left'), right: props.some((p, i) => sideOf(p, i) === 'right')};
  const heroOnly = chars.length === 0 && props.some((p) => p.slot === 'hero');
  const mood = scene.mood ?? (Set ? undefined : 'space');

  return (
    <ThreeCanvas width={width} height={height} camera={{fov: 42, near: 0.1, far: 200, position: [0, 2.3, 9.2]}} gl={{antialias: true, preserveDrawingBuffer: true}}>
      <CameraRig move={scene.camera ?? 'static'} t={t} dur={dur} heroOnly={heroOnly} />
      {!Set && (
        <>
          <color attach="background" args={[scene.background ?? '#070b1d']} />
          {(mood === 'space' || mood === 'night') && <Stars t={t} />}
          {mood !== 'space' && mood !== 'night' && <Sky top={scene.background ?? '#9fd4ff'} bottom={palette.offWhite} />}
          <Lights mood={mood ?? 'studio'} t={t} />
        </>
      )}
      {Set && (
        <Safe name={scene.set!.name}>
          <Set t={t} text={scene.screen_text} accent={scene.accent} />
        </Safe>
      )}
      {Set && scene.mood && <Lights mood={scene.mood} t={t} />}
      {props.map((p, i) => {
        const Obj = resolveObject(p.name, p.design);
        if (!Obj) return null;
        let slot: Slot = p.slot ?? (props.length === 1 ? 'center' : i === 0 ? 'left' : 'right');
        // character ke aage prop na aaye: center/table → side (character dusri taraf khisakta hai)
        if (chars.length > 0 && (slot === 'center' || slot === 'table')) slot = i === 0 ? 'right' : 'left';
        const s = SLOT[slot];
        return (
          <group key={i} position={s.pos} scale={s.scale}>
            <Safe name={p.name}>
              <Obj t={t} text={p.text ?? scene.screen_text} accent={scene.accent} />
            </Safe>
          </group>
        );
      })}
      {/* characters hamesha roshan rahein (dark sets mein bhi) */}
      {chars.length > 0 && <directionalLight position={[0, 3, 10]} intensity={1.1} color={'#ffffff'} />}
      {chars.map((c, i) => (
        <Person
          key={i}
          t={t}
          seed={i + scene.id * 3}
          look={c.look}
          expression={c.expression}
          action={c.action}
          facing={c.facing ?? (chars.length > 1 ? (i < chars.length / 2 ? 0.25 : -0.25) : 0)}
          position={[charX(chars.length, i, side), 0, 0]}
          walkFrom={c.action === 'walk' || c.action === 'run' ? (i % 2 ? 3 : -3) : undefined}
        />
      ))}
    </ThreeCanvas>
  );
};
