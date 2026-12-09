import {travel} from './motion';
import React, {useLayoutEffect} from 'react';
import {useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {Person} from './characters/Person';
import {ease, palette, Sky, Stars, V3, FitBox, ClearZone} from './kit';
import {CinematicLights, SpaceDepth, GroundContact} from './CinematicLights';
import {Safe} from './Safe';
import {fitDistance} from './cameraFit';
import {resolveObject} from './objects/lookup';
import type {CameraMove, Scene, Slot} from './types';

// max footprint (world units, width × depth × height) a prop/hero may take in its slot — FitBox shrinks anything bigger
const FOOT: Record<Slot, [number, number, number]> = {
  left: [1.9, 1.9, 3.2], right: [1.9, 1.9, 3.2], center: [2.2, 2.2, 3.2], table: [1.4, 1.2, 1.4],
  back: [6, 2.5, 5], hero: [4, 4, 5.8], sky: [3, 3, 3],
};
const SLOT: Record<Slot, {pos: V3; scale: number}> = {
  left: {pos: [-1.9, 0, -1.0], scale: 0.85}, // behind the characters (z < 0), never in front of them
  right: {pos: [1.9, 0, -1.0], scale: 0.85},
  center: {pos: [0, 0, 0.9], scale: 1},
  table: {pos: [0, 0, 1.3], scale: 0.8},
  back: {pos: [0, 0, -2.4], scale: 1.4},
  hero: {pos: [0, 0, -0.6], scale: 1.25},
  sky: {pos: [0, 3.4, -3], scale: 1},
};

const charX = (n: number, i: number, hasSide: {left: boolean; right: boolean}) => {
  const layouts: Record<number, number[]> = {1: [0], 2: [-0.8, 0.8], 3: [-1.3, 0, 1.3], 4: [-1.6, -0.55, 0.55, 1.6]};
  let xs = layouts[Math.min(4, n)] ?? [0];
  if (n === 1 && hasSide.left && !hasSide.right) xs = [0.75];
  if (n === 1 && hasSide.right && !hasSide.left) xs = [-0.75];
  if (n === 2 && (hasSide.left || hasSide.right)) xs = hasSide.left ? [0.1, 1.2] : [-1.2, -0.1];
  return xs[i] ?? 0;
};

type Focus = {x: number; headY: number};
type SubjectBounds = {min: V3; max: V3};

/** Shot grammar (from reference videos): establishing (wide/corridor/street_low) → medium → close_up /
 *  over_shoulder → reaction (extreme_close_up). Every move drifts a little so no shot is ever frozen. */
const CameraRig: React.FC<{move: CameraMove; t: number; dur: number; heroOnly: boolean; focus: Focus; other?: Focus; targetX?: number; bounds: SubjectBounds[]; aspect: number}> = ({move, t, dur, heroOnly, focus, other, targetX, bounds, aspect}) => {
  const {camera} = useThree();
  useLayoutEffect(() => {
    const p = ease(t, 0, dur);
    const lin = Math.min(1, t / Math.max(0.1, dur));
    let fov = 42;
    // character frame ke neeche-beech mein, upar ka ~55% background (user feedback 2026-11-29: character bahut bada tha)
    let pos = new THREE.Vector3(0, heroOnly ? 2.8 : 2.9, heroOnly ? 14 : 12.5);
    let look = new THREE.Vector3(0, heroOnly ? 2.6 : 2.6, -1);
    const fx = focus.x;
    const hy = focus.headY;
    let roll = 0;
    switch (move) {
      case 'static':
        pos.x += Math.sin(t * 0.4) * 0.15;
        pos.z -= lin * 0.35;
        break;
      case 'push_in':
        pos.z -= 3.2 * p;
        pos.y -= 0.3 * p;
        look.x = fx * p;
        look.y += (hy - 0.5 - look.y) * p * 0.5;
        break;
      case 'pull_out':
        pos.z += 2.5 * p - 0.8;
        break;
      case 'orbit': {
        const a = (p - 0.5) * 0.8;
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
      case 'dolly_left':
      case 'dolly_right': {
        const d = move === 'dolly_left' ? -1 : 1;
        pos = new THREE.Vector3(d * (-2.2 + 4.4 * lin), 2.4, 9.5);
        look = new THREE.Vector3(fx + d * (-0.5 + 1.0 * lin), 2.2, -2);
        fov = 44;
        break;
      }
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
      case 'wide':
        pos.z += 3.5 - p * 0.6;
        pos.y += 1.2;
        look.y += 0.6;
        fov = 46;
        break;
      case 'medium':
        // rule of thirds: character ek side, doosri side background
        pos = new THREE.Vector3(fx + 0.9 + Math.sin(t * 0.5) * 0.1, hy + 0.35, 8.4 - 0.6 * lin);
        look = new THREE.Vector3(fx + 0.9, hy + 0.1, -2);
        fov = 40;
        break;
      case 'close_up':
        pos = new THREE.Vector3(fx + 0.6, hy + 0.3, 7.2 - 0.5 * lin);
        look = new THREE.Vector3(fx + 0.5, hy - 0.05, -1);
        fov = 36;
        break;
      case 'extreme_close_up':
        pos = new THREE.Vector3(fx + 0.25, hy + 0.1, 3.6 - 0.3 * lin);
        look = new THREE.Vector3(fx + 0.15, hy - 0.05, 0);
        fov = 32;
        break;
      case 'over_shoulder':
        if (other) {
          const sd = other.x < fx ? -1 : 1;
          pos = new THREE.Vector3(other.x + sd * 1.5, other.headY + 0.9, 6.8 - 0.3 * lin);
          look = new THREE.Vector3(fx, hy - 0.2, 0);
        } else {
          pos = new THREE.Vector3(fx + 1.4, hy + 0.9, 5.2 - 0.25 * lin);
          look = new THREE.Vector3(fx - 0.7, 1.7, -6);
        }
        fov = 40;
        break;
      case 'corridor':
        pos = new THREE.Vector3(Math.sin(t * 0.3) * 0.1, 1.75, 7.8 - 1.4 * lin);
        look = new THREE.Vector3(0, 1.6, -25);
        fov = 52;
        break;
      case 'street_low':
        pos = new THREE.Vector3(1.3 - 0.3 * lin, 0.35, 7.6 - 0.9 * lin);
        look = new THREE.Vector3(-0.3, 2.9, -6);
        fov = 56;
        break;
      case 'crane_up': // rises from the ground to a high view while keeping the subject
        pos = new THREE.Vector3(fx * 0.5, 0.9 + 5.2 * p, 11 - 1.5 * p);
        look = new THREE.Vector3(fx, 1.6 + 0.8 * p, -1);
        fov = 44;
        break;
      case 'whip_pan': { // fast pan that settles on the subject
        const w = Math.min(1, t / 0.4);
        const e = 1 - Math.pow(1 - w, 3);
        pos = new THREE.Vector3(fx * 0.5 - (1 - e) * 3.4, 2.7, 10.5 - 0.5 * lin);
        look = new THREE.Vector3(fx - (1 - e) * 3.4, 2.4, -1);
        fov = 44;
        break;
      }
      case 'drone': // forward fly-through over the world, descending toward the action
        pos = new THREE.Vector3(Math.sin(p * 1.2) * 1.2, 5.6 - 2.8 * p, 19 - 9 * p);
        look = new THREE.Vector3(0, 1.3, -12);
        fov = 50;
        break;
      case 'orbit_close': { // arcs around the subject at close range with a slight dutch tilt
        const a = -0.9 + 1.8 * p;
        pos = new THREE.Vector3(fx + Math.sin(a) * 6.2, hy + 0.2, Math.cos(a) * 6.2 - 0.4);
        look = new THREE.Vector3(fx, hy - 0.1, 0);
        fov = 38;
        roll = (0.5 - p) * 0.06;
        break;
      }
      case 'follow':
        pos = new THREE.Vector3(fx * 0.9, 2.6, 9.0);
        look = new THREE.Vector3(fx, 2.0, -3);
        fov = 46;
        break;
          }
    // never a frozen frame: tiny hand-held drift on every move + lean toward what the sentence is about
    if (move !== 'shake') {
      pos.x += Math.sin(t * 0.7) * 0.07;
      pos.y += Math.cos(t * 0.9) * 0.04;
      look.x += Math.sin(t * 0.5) * 0.06;
    }
    if (targetX !== undefined && move !== 'extreme_close_up') {
      look.x += (targetX - look.x) * 0.5;
      pos.x += (targetX - pos.x) * 0.2;
    }
    // Keep deliberate portrait shots and environment fly-throughs intact. For subject shots,
    // center the actual occupied layout and solve the perspective fit for every box corner.
    const deliberate = ['close_up', 'extreme_close_up', 'over_shoulder', 'corridor', 'street_low', 'drone'].includes(move);
    if (!deliberate && bounds.length) {
      const box = new THREE.Box3();
      for (const b of bounds) { box.expandByPoint(new THREE.Vector3(...b.min)); box.expandByPoint(new THREE.Vector3(...b.max)); }
      const center = box.getCenter(new THREE.Vector3());
      const direction = pos.clone().sub(look).normalize();
      // Preserve shot direction and movement, but remove excess empty space.
      const drift = move === 'pan_left' || move === 'pan_right' || move === 'whip_pan' ? (look.x - center.x) * 0.18 : 0;
      look = center.clone().add(new THREE.Vector3(drift, 0.15, 0));
      const distance = move === 'wide' ? 7.5 : move === 'push_in' ? 5.8 - 1.4 * p : move === 'pull_out' ? 4.5 + 1.8 * p : 5.5;
      pos = look.clone().addScaledVector(direction, distance);
      const view = new THREE.Matrix4().lookAt(pos, look, new THREE.Vector3(0, 1, 0));
      const inverse = view.clone().transpose();
      const points = bounds.flatMap(b => [b.min[0], b.max[0]].flatMap(x => [b.min[1], b.max[1]].flatMap(y => [b.min[2], b.max[2]].map(z => {
        const v = new THREE.Vector3(x, y, z).sub(pos).applyMatrix4(inverse);
        return {x: v.x, y: v.y, depth: -v.z};
      }))));
      pos.addScaledVector(direction, fitDistance(points, fov, aspect));
      roll = 0; // avoid rotating fitted corners outside the safe frame
    }
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov = fov;
    camera.position.copy(pos);
    camera.lookAt(look);
    if (roll) camera.rotateZ(roll);
    cam.updateProjectionMatrix();
  }, [camera, move, t, dur, heroOnly, focus.x, focus.headY, other?.x, other?.headY, targetX, bounds, aspect]);
  return null;
};

const SIZE: Record<string, number> = {kid: 0.72, big: 1.12};
const walkX = (from: number | undefined, t: number) => travel(t, from).x;

export const Scene3D: React.FC<{scene: Scene; width: number; height: number; flat?: boolean}> = ({scene, width, height, flat = false}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const dur = scene.duration / fps;
  const Set = scene.set ? resolveObject(scene.set.name, scene.set.design) : null;
  const props0 = (scene.props ?? []).slice(0, 3);
  const chars = (scene.characters ?? []).slice(0, 4);
  // two props must never share a slot (they overlapped): the second one takes the next free slot
  const taken: string[] = [];
  const props = props0.map((p, i) => {
    let sl: Slot = p.slot ?? (props0.length === 1 ? 'center' : i === 0 ? 'left' : 'right');
    if (taken.includes(sl)) sl = (['left', 'right', 'back', 'center', 'table'] as Slot[]).find((c) => !taken.includes(c)) ?? sl;
    taken.push(sl);
    return {...p, slot: sl};
  });
  const sideOf = (p: {slot?: Slot}, i: number): Slot => {
    const sl = p.slot ?? (props.length === 1 ? 'center' : i === 0 ? 'left' : 'right');
    return chars.length > 0 && (sl === 'center' || sl === 'table') ? (i === 0 ? 'right' : 'left') : sl;
  };
  const side = {left: props.some((p, i) => sideOf(p, i) === 'left'), right: props.some((p, i) => sideOf(p, i) === 'right')};
  const heroOnly = chars.length === 0 && props.some((p) => p.slot === 'hero');
  const mood = scene.mood ?? (Set ? undefined : 'space');
  const placed = chars.map((c, i) => {
    const walkFrom = c.action === 'walk' || c.action === 'run' ? (i % 2 ? 3 : -3) : undefined;
    const x0 = charX(chars.length, i, side);
    const sc = SIZE[c.look?.size ?? ''] ?? 1;
    return {walkFrom, x0, focus: {x: x0 + walkX(walkFrom, t), headY: 2.05 * sc}};
  });
  const fi = Math.min(Math.max(0, scene.focus ?? 0), Math.max(0, chars.length - 1));
  const focus = placed[fi]?.focus ?? {x: 0, headY: 2.05};
  const other = placed.length > 1 ? placed[fi === 0 ? 1 : 0].focus : undefined;

  // Conservative slot envelopes, not environment geometry: backgrounds must not drive zoom.
  const bounds: SubjectBounds[] = props.flatMap((p, i) => {
    if (!resolveObject(p.name, p.design)) return [];
    const slot = sideOf(p, i);
    const {pos, scale} = SLOT[slot];
    const [w, d, h] = p.name === 'rocket' && slot === 'hero' ? [2.6, 2.6, 5.8] : FOOT[slot];
    return [{min: [pos[0]-w*scale/2, pos[1], pos[2]-d*scale/2], max: [pos[0]+w*scale/2, pos[1]+h*scale, pos[2]+d*scale/2]} as SubjectBounds];
  });
  placed.forEach(({focus: f}, i) => {
    const sc = SIZE[chars[i].look?.size ?? ''] ?? 1;
    bounds.push({min: [f.x-1.05*sc, -0.1, -0.8*sc], max: [f.x+1.05*sc, 3.1*sc, 0.8*sc]});
  });
  return (
    <ThreeCanvas width={width} height={height} camera={{fov: 42, near: 0.1, far: 200, position: [0, 2.3, 9.2]}} gl={{antialias: true, preserveDrawingBuffer: true}}>
      <CameraRig bounds={bounds} aspect={width / height} move={scene.camera ?? 'static'} t={t} dur={dur} heroOnly={heroOnly} focus={focus} other={other} targetX={scene.target ? SLOT[scene.target].pos[0] : undefined} />
      {!Set && (
        <>
          <color attach="background" args={[scene.background ?? '#070b1d']} />
          {mood === 'space' && <SpaceDepth t={t} background={scene.background} />}
          {mood === 'night' && <Stars t={t} />}
          {mood !== 'space' && mood !== 'night' && <Sky top={scene.background ?? '#9fd4ff'} bottom={palette.offWhite} />}
          <CinematicLights mood={mood ?? 'studio'} t={t} />
        </>
      )}
      {Set && (
        <ClearZone active={chars.length > 0}>
          <Safe name={scene.set!.name}>
            <Set t={t} text={scene.screen_text} accent={scene.accent} />
          </Safe>
        </ClearZone>
      )}
      {Set && scene.mood && <CinematicLights mood={scene.mood} t={t} />}
      {props.map((p, i) => {
        const Obj = resolveObject(p.name, p.design);
        if (!Obj) return null;
        let slot: Slot = p.slot ?? (props.length === 1 ? 'center' : i === 0 ? 'left' : 'right');
        // character ke aage prop na aaye: center/table → side (character dusri taraf khisakta hai)
        if (chars.length > 0 && (slot === 'center' || slot === 'table')) slot = i === 0 ? 'right' : 'left';
        const s = SLOT[slot];
        return (
          <group key={i} position={s.pos} scale={s.scale}>
            <FitBox maxW={FOOT[slot][0]} maxD={FOOT[slot][1]} maxH={FOOT[slot][2]}>
              <Safe name={p.name}>
                <Obj t={t} text={p.text ?? scene.screen_text} accent={scene.accent} />
              </Safe>
            </FitBox>
          </group>
        );
      })}
      {Set && mood !== 'space' && placed.map((c,i) => <GroundContact key={`contact-${i}`} x={c.focus.x} z={0} r={0.65}/>)}
      {/* characters hamesha roshan rahein (dark sets mein bhi) */}
      {chars.length > 0 && <directionalLight position={[0, 3, 10]} intensity={1.1} color={'#ffffff'} />}
      {chars.map((c, i) => (
        <Person
          key={c.identity ? `${c.identity}-${i}` : i}
          t={t}
          seed={c.seed ?? i + scene.id * 3}
          look={c.look}
          expression={c.expression}
          action={c.action}
          facing={c.facing ?? (chars.length > 1 ? (i < chars.length / 2 ? 0.25 : -0.25) : 0)}
          position={[placed[i].x0, 0, 0]}
          walkFrom={placed[i].walkFrom}
          flat={flat}
        />
      ))}
    </ThreeCanvas>
  );
};
