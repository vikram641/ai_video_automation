import {travel} from '../motion';
/**
 * The show's character: big round white head, coloured pill body, stick arms/legs (reference style).
 * Everything is driven by props so one component covers anchors, scientists, astronauts, workers…
 */
import React, {useLayoutEffect, useRef} from 'react';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Box, Capsule, Cone, Cyl, FlatCtx, Glow, Mat, palette, Shadow, Sphere, Stick, Torus, V3, wave, ease, Label} from '../kit';

export type Expression = 'neutral' | 'happy' | 'sad' | 'shocked' | 'angry' | 'worried' | 'smug' | 'excited';
export type Action = 'idle' | 'talk' | 'point' | 'wave' | 'walk' | 'run' | 'jump' | 'panic' | 'think' | 'celebrate' | 'shrug' | 'sit';
export type Extra = 'none' | 'tie' | 'glasses' | 'sunglasses' | 'labcoat' | 'badge' | 'mustache' | 'beard' | 'scarf' | 'stethoscope' | 'backpack' | 'medal' | 'bowtie' | 'goggles';
export type Look = {
  body?: string; // body colour
  hair?: 'none' | 'short' | 'spiky' | 'bun' | 'long' | 'bald' | 'curly' | 'ponytail';
  hairColor?: string;
  hat?: 'none' | 'cap' | 'helmet' | 'hardhat' | 'chef' | 'crown' | 'headset' | 'police' | 'cowboy' | 'grad' | 'firefighter' | 'pilot' | 'nurse' | 'beanie' | 'straw' | 'ranger' | 'sailor' | 'military' | 'hood';
  outfit?: 'none' | 'suit' | 'labcoat' | 'robe' | 'scrubs' | 'overalls' | 'hiviz' | 'apron' | 'uniform' | 'hoodie' | 'camo' | 'dress' | 'spacesuit';
  outfitColor?: string; // jacket / overalls / robe colour
  extra?: Extra;
  extra2?: Extra;
  hold?: 'none' | 'clipboard' | 'mic' | 'briefcase' | 'gavel' | 'phone' | 'book' | 'wrench' | 'sign' | 'coffee' | 'pointer' | 'ballot' | 'cane' | 'flag' | 'laptop';
  holdText?: string; // text on a sign / ballot
  size?: 'kid' | 'adult' | 'big';
  tag?: string; // name tag text on the chest, e.g. "NEW GUY"
};

export type PersonProps = {
  look?: Look;
  expression?: Expression;
  action?: Action;
  t: number;
  position?: V3;
  facing?: number; // y rotation (radians), 0 = camera
  seed?: number;
  walkFrom?: number; // for walk/run: start x offset
  flat?: boolean; // 2D paper-cutout style: unlit, ink outline, always faces the camera
};

const HEAD_Y = 2.05;
const HEAD_R = 0.56;

export const Person: React.FC<PersonProps> = ({look = {}, expression = 'neutral', action = 'idle', t, position = [0, 0, 0], facing = 0, seed = 0, walkFrom, flat = false}) => {
  const gref = useRef<THREE.Group>(null);
  const {camera} = useThree();
  useLayoutEffect(() => {
    if (!flat || !gref.current) return;
    const wp = new THREE.Vector3();
    gref.current.getWorldPosition(wp);
    gref.current.rotation.y = Math.atan2(camera.position.x - wp.x, camera.position.z - wp.z); // sprite: always faces the camera
  });
  const body = look.body ?? palette.yellow;
  const ph = seed * 1.7;
  const extras = [look.extra, look.extra2, look.outfit === 'labcoat' ? 'labcoat' : 'none'];
  const sizeScale = look.size === 'kid' ? 0.72 : look.size === 'big' ? 1.12 : 1;

  // ── pose ──
  let bob = wave(t, 0.5, 0.02, ph);
  let lean = 0;
  let x = 0;
  let jumpY = 0;
  let legSwing = 0;
  let headTilt = wave(t, 0.3, 0.04, ph);
  // arm end points relative to shoulders (L = character's right side on screen-left)
  const shL: V3 = [-0.36, 1.48, 0];
  const shR: V3 = [0.36, 1.48, 0];
  let handL: V3 = [-0.55, 0.85, 0.05];
  let handR: V3 = [0.55, 0.85, 0.05];

  switch (action) {
    case 'talk': {
      const g = wave(t, 0.9, 1, ph);
      handR = [0.75, 1.15 + g * 0.12, 0.3];
      handL = [-0.62, 0.95 + Math.max(0, -g) * 0.1, 0.15];
      headTilt = wave(t, 0.8, 0.07, ph);
      break;
    }
    case 'point':
      handR = [1.15, 1.75, 0.35];
      lean = -0.05;
      break;
    case 'wave': {
      const g = wave(t, 2.2, 1);
      handR = [0.75 + g * 0.18, 2.25, 0.1];
      break;
    }
    case 'walk':
    case 'run': {
      const sp = action === 'run' ? 2.4 : 1.3;
      const motion = travel(t, walkFrom);
      const gait = motion.gait;
      legSwing = wave(t, sp, (action === 'run' ? 0.55 : 0.35) * gait);
      const s = wave(t, sp, gait);
      handL = [-0.55, 0.95, -0.25 * s];
      handR = [0.55, 0.95, 0.25 * s];
      bob = Math.abs(wave(t, sp, 0.06 * gait));
      x = motion.x;
      lean = (action === 'run' ? 0.12 : 0.03) * gait;
      break;
    }
    case 'jump': {
      const c = (t * 1.2) % 1;
      jumpY = Math.max(0, Math.sin(c * Math.PI)) * 0.7;
      handL = [-0.8, 2.0, 0];
      handR = [0.8, 2.0, 0];
      legSwing = 0.15;
      break;
    }
    case 'panic': {
      const s = wave(t, 4, 0.12);
      handL = [-0.85 + s, 2.25, 0.1];
      handR = [0.85 - s, 2.25, 0.1];
      bob = Math.abs(wave(t, 3, 0.05));
      x = wave(t, 0.7, 0.25, ph);
      break;
    }
    case 'think':
      handR = [0.2, 1.72, 0.45];
      handL = [-0.2, 1.15, 0.35];
      headTilt = 0.12;
      break;
    case 'celebrate': {
      const s = wave(t, 2, 0.1);
      handL = [-0.8, 2.35 + s, 0];
      handR = [0.8, 2.35 - s, 0];
      jumpY = Math.max(0, Math.sin(t * Math.PI * 2.2)) * 0.25;
      break;
    }
    case 'shrug':
      handL = [-0.8, 1.45, 0.2];
      handR = [0.8, 1.45, 0.2];
      headTilt = 0.15;
      break;
    case 'sit':
      break;
  }

  const sit = action === 'sit';
  // chalte waqt chalne ki disha mein mudo, pahunch ke camera ki taraf
  const walkTurn = (action === 'walk' || action === 'run') && walkFrom ? (walkFrom < 0 ? 1 : -1) * 1.2 * (1 - ease(t, 1.8, 2.6)) : 0;
  const y0 = (sit ? -0.45 : 0) + bob + jumpY;
  const hipY = 0.78;

  return (
    <FlatCtx.Provider value={flat}>
    <group ref={gref} position={[position[0] + x, position[1], position[2]]} rotation={[0, flat ? 0 : facing + walkTurn, 0]} scale={sizeScale}>
      <Shadow r={0.55} opacity={0.3 - jumpY * 0.2} />
      <group position={[0, y0, 0]} rotation={[lean, 0, 0]}>
        {/* legs */}
        {sit ? (
          <>
            <Stick from={[-0.15, hipY, 0]} to={[-0.17, hipY, 0.55]} r={0.045} />
            <Stick from={[-0.17, hipY, 0.55]} to={[-0.17, 0.35, 0.6]} r={0.045} />
            <Stick from={[0.15, hipY, 0]} to={[0.17, hipY, 0.55]} r={0.045} />
            <Stick from={[0.17, hipY, 0.55]} to={[0.17, 0.35, 0.6]} r={0.045} />
          </>
        ) : (
          <>
            <Stick from={[-0.15, hipY, 0]} to={[-0.17, 0.06, legSwing * 0.8]} r={0.045} />
            <Stick from={[0.15, hipY, 0]} to={[0.17, 0.06, -legSwing * 0.8]} r={0.045} />
          </>
        )}
        <Box size={[0.2, 0.09, 0.3]} position={[-0.17, 0.04, sit ? 0.65 : legSwing * 0.8 + 0.06]} color={palette.ink} radius={0.04} />
        <Box size={[0.2, 0.09, 0.3]} position={[0.17, 0.04, sit ? 0.65 : -legSwing * 0.8 + 0.06]} color={palette.ink} radius={0.04} />

        {/* body */}
        <Capsule r={0.36} h={0.5} position={[0, 1.18, 0]} color={body} />
        {extras.includes('labcoat') && <Capsule r={0.375} h={0.52} position={[0, 1.15, -0.01]} color={palette.white} opacity={0.98} />}
        {extras.includes('tie') && (
          <group position={[0, 1.36, 0.355]}>
            <Box size={[0.09, 0.08, 0.03]} color={palette.red} radius={0.01} />
            <Cone r={0.07} h={0.36} position={[0, -0.2, 0]} rotation={[Math.PI, 0, 0]} sides={4} color={palette.red} />
          </group>
        )}
        {extras.includes('badge') && <Box size={[0.14, 0.18, 0.02]} position={[-0.2, 1.3, 0.35]} color={palette.yellow} radius={0.02} metal />}
        {extras.includes('scarf') && <Torus r={0.26} tube={0.07} rotation={[Math.PI / 2, 0, 0]} position={[0, 1.55, 0]} color={palette.red} />}
        {look.tag && <Label text={look.tag} w={0.5} h={0.14} position={[0.05, 1.12, 0.37]} color={palette.ink} bg={palette.white} glow={false} />}

        <Outfit look={look} t={t} />
        {extras.includes('stethoscope') && (
          <group position={[0, 1.5, 0.3]}>
            <Torus r={0.2} tube={0.02} rotation={[0.3, 0, 0]} position={[0, -0.12, 0]} arc={Math.PI} color={palette.ink} />
            <Cyl r={0.06} h={0.03} rotation={[Math.PI / 2, 0, 0]} position={[0.12, -0.42, 0.08]} color={palette.steel} metal />
          </group>
        )}
        {extras.includes('backpack') && <Box size={[0.55, 0.65, 0.3]} position={[0, 1.2, -0.42]} color={look.outfitColor ?? palette.red} radius={0.12} />}
        {extras.includes('medal') && (
          <group position={[0, 1.25, 0.37]}>
            <Cyl r={0.09} h={0.03} rotation={[Math.PI / 2, 0, 0]} color={palette.yellow} metal />
            <Box size={[0.06, 0.2, 0.01]} position={[0, 0.13, -0.01]} color={palette.blue} radius={0} />
          </group>
        )}
        {extras.includes('bowtie') && <Box size={[0.2, 0.08, 0.04]} position={[0, 1.5, 0.33]} color={palette.red} radius={0.03} />}
        {/* arms */}
        <Stick from={shL} to={handL} r={0.04} />
        <Stick from={shR} to={handR} r={0.04} />
        <Sphere r={0.075} position={handL} color={palette.white} />
        <Sphere r={0.075} position={handR} color={palette.white} />
        {look.hold && look.hold !== 'none' && (
          <group position={handR}>
            <Held kind={look.hold} text={look.holdText} t={t} />
          </group>
        )}

        {/* head */}
        <group position={[0, HEAD_Y, 0]} rotation={[0, 0, headTilt]}>
          <Sphere r={HEAD_R} color={palette.white} />
          <Face expression={expression} t={t} talking={action === 'talk'} seed={seed} />
          <Hair look={look} />
          <Hat look={look} t={t} />
          {(extras.includes('sunglasses') || extras.includes('goggles')) && (
            <group position={[0, 0.07, HEAD_R - 0.03]}>
              <Box size={[0.62, 0.16, 0.06]} color={extras.includes('goggles') ? '#8fd3ff' : palette.ink} radius={0.07} opacity={extras.includes('goggles') ? 0.75 : undefined} />
              {extras.includes('goggles') && <Torus r={HEAD_R * 1.0} tube={0.025} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -HEAD_R + 0.03]} color={palette.ink} />}
            </group>
          )}
          {extras.includes('glasses') && (
            <group position={[0, 0.06, HEAD_R - 0.02]}>
              <Torus r={0.11} tube={0.018} position={[-0.17, 0, 0.02]} color={palette.ink} />
              <Torus r={0.11} tube={0.018} position={[0.17, 0, 0.02]} color={palette.ink} />
              <Box size={[0.12, 0.025, 0.02]} position={[0, 0.02, 0.03]} color={palette.ink} radius={0} />
            </group>
          )}
          {extras.includes('mustache') && <Box size={[0.26, 0.06, 0.05]} position={[0, -0.13, HEAD_R - 0.04]} color={look.hairColor ?? palette.brown} radius={0.025} />}
          {extras.includes('beard') && <Sphere r={0.36} position={[0, -0.32, 0.12]} scale={[1, 0.6, 0.8]} color={look.hairColor ?? palette.brown} />}
          {expression === 'worried' && <Sphere r={0.06} position={[0.42, 0.3, 0.32]} scale={[1, 1.5, 1]} color={palette.sky} />}
        </group>
      </group>
    </group>
    </FlatCtx.Provider>
  );
};

const Face: React.FC<{expression: Expression; t: number; talking: boolean; seed: number}> = ({expression, t, talking, seed}) => {
  const z = HEAD_R - 0.035;
  const blink = (t + seed * 0.9) % 3.4 < 0.12;
  const eyeH = blink ? 0.02 : expression === 'shocked' ? 0.15 : expression === 'happy' || expression === 'excited' ? 0.09 : 0.12;
  const eyeW = expression === 'shocked' ? 0.11 : 0.085;
  const browTilt = {angry: 0.45, worried: -0.35, sad: -0.3, shocked: 0, happy: 0, smug: 0.15, neutral: 0, excited: -0.1}[expression];
  const browY = expression === 'shocked' ? 0.33 : expression === 'excited' ? 0.29 : 0.25;
  const mouthOpen = talking ? 0.5 + 0.5 * Math.abs(Math.sin(t * 11 + seed)) : 0;
  return (
    <group>
      {/* eyes */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[0.17 * s, 0.07, z]} scale={[eyeW, eyeH, 0.05]}>
            <sphereGeometry args={[1, 16, 12]} />
            <Mat color={palette.ink} />
          </mesh>
          {!blink && <Glow r={0.022} position={[0.17 * s + 0.025, 0.1, z + 0.045]} color="#ffffff" />}
          {/* brow */}
          <Box size={[0.16, 0.035, 0.03]} position={[0.17 * s, browY, z - 0.01]} rotation={[0, 0, browTilt * s]} color={palette.ink} radius={0.012} />
        </group>
      ))}
      {/* mouth */}
      {expression === 'shocked' || mouthOpen > 0.55 ? (
        <mesh position={[0, -0.16, z]} scale={[0.09, expression === 'shocked' ? 0.11 : 0.04 + mouthOpen * 0.06, 0.05]}>
          <sphereGeometry args={[1, 16, 12]} />
          <Mat color={'#5a1a22'} />
        </mesh>
      ) : expression === 'happy' || expression === 'excited' ? (
        <group position={[0, -0.1, z - 0.01]}>
          <mesh rotation={[0, 0, Math.PI]} scale={[1, 1, 0.5]}>
            <torusGeometry args={[0.13, 0.03, 8, 20, Math.PI]} />
            <Mat color={palette.ink} />
          </mesh>
          {expression === 'excited' && (
            <mesh position={[0, -0.03, 0]} scale={[0.11, 0.07, 0.04]}>
              <sphereGeometry args={[1, 16, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
              <Mat color={'#5a1a22'} />
            </mesh>
          )}
        </group>
      ) : expression === 'sad' || expression === 'worried' ? (
        <mesh position={[0, -0.22, z - 0.02]} scale={[1, 1, 0.5]}>
          <torusGeometry args={[0.1, 0.028, 8, 20, Math.PI]} />
          <Mat color={palette.ink} />
        </mesh>
      ) : expression === 'smug' ? (
        <Box size={[0.2, 0.035, 0.03]} position={[0.03, -0.15, z]} rotation={[0, 0, 0.25]} color={palette.ink} radius={0.012} />
      ) : expression === 'angry' ? (
        <Box size={[0.2, 0.04, 0.03]} position={[0, -0.17, z]} color={palette.ink} radius={0.012} />
      ) : (
        <Box size={[0.16, 0.032, 0.03]} position={[0, -0.15, z]} color={palette.ink} radius={0.012} />
      )}
    </group>
  );
};

const Hair: React.FC<{look: Look}> = ({look}) => {
  const c = look.hairColor ?? palette.brown;
  const hat = look.hat && look.hat !== 'none' && look.hat !== 'headset';
  switch (look.hair) {
    case 'short':
      return <Sphere r={HEAD_R * 1.02} position={[0, 0.08, -0.05]} scale={[1, 0.75, 0.95]} color={c} />;
    case 'spiky':
      return (
        <group position={[0, 0.38, -0.05]}>
          {[-0.3, -0.1, 0.1, 0.3].map((x, i) => (
            <Cone key={i} r={0.12} h={0.3} position={[x, 0.05 + (i % 2) * 0.05, 0]} rotation={[0, 0, -x * 0.8]} color={c} />
          ))}
          <Sphere r={HEAD_R * 0.98} position={[0, -0.3, 0]} scale={[1, 0.6, 0.95]} color={c} />
        </group>
      );
    case 'bun':
      return (
        <group>
          <Sphere r={HEAD_R * 1.02} position={[0, 0.08, -0.06]} scale={[1, 0.78, 0.95]} color={c} />
          {!hat && <Sphere r={0.2} position={[0, 0.62, -0.1]} color={c} />}
        </group>
      );
    case 'curly':
      return (
        <group position={[0, 0.25, -0.05]}>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <Sphere key={i} r={0.2} position={[Math.cos(i * 0.8) * 0.42, 0.1 + Math.sin(i * 1.7) * 0.06, Math.sin(i * 0.8) * 0.42 - 0.05]} color={c} />
          ))}
          <Sphere r={0.4} position={[0, 0.15, -0.05]} color={c} />
        </group>
      );
    case 'ponytail':
      return (
        <group>
          <Sphere r={HEAD_R * 1.02} position={[0, 0.08, -0.06]} scale={[1, 0.78, 0.95]} color={c} />
          <Capsule r={0.12} h={0.35} position={[0, -0.05, -0.62]} rotation={[0.35, 0, 0]} color={c} />
        </group>
      );
    case 'long':
      return (
        <group>
          <Sphere r={HEAD_R * 1.04} position={[0, 0.05, -0.08]} scale={[1, 0.82, 0.95]} color={c} />
          <Box size={[1.05, 0.75, 0.3]} position={[0, -0.35, -0.3]} color={c} radius={0.14} />
        </group>
      );
    default:
      return null;
  }
};

const Hat: React.FC<{look: Look; t: number}> = ({look, t}) => {
  switch (look.hat) {
    case 'cap':
      return (
        <group position={[0, 0.3, 0]}>
          <Sphere r={HEAD_R * 1.03} scale={[1, 0.55, 1]} color={look.body ?? palette.red} />
          <Box size={[0.6, 0.04, 0.4]} position={[0, -0.05, 0.55]} color={look.body ?? palette.red} radius={0.02} />
        </group>
      );
    case 'hardhat':
      return (
        <group position={[0, 0.28, 0]}>
          <Sphere r={HEAD_R * 1.05} scale={[1, 0.62, 1]} color={palette.yellow} />
          <Cyl r={0.72} h={0.05} position={[0, -0.05, 0]} color={palette.yellow} />
        </group>
      );
    case 'helmet':
      return (
        <group>
          <Sphere r={HEAD_R * 1.28} color={'#cfe9ff'} opacity={0.25} />
          <Torus r={HEAD_R * 0.95} tube={0.08} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.55, 0]} color={palette.steel} metal />
        </group>
      );
    case 'chef':
      return (
        <group position={[0, 0.5, 0]}>
          <Cyl r={0.38} h={0.35} color={palette.white} />
          <Sphere r={0.45} position={[0, 0.3, 0]} scale={[1, 0.7, 1]} color={palette.white} />
        </group>
      );
    case 'crown':
      return (
        <group position={[0, 0.5, 0]}>
          <Cyl r={0.33} h={0.22} sides={8} color={palette.yellow} metal open />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Cone key={i} r={0.06} h={0.16} position={[Math.cos(i) * 0.31, 0.18, Math.sin(i) * 0.31]} color={palette.yellow} metal />
          ))}
        </group>
      );
    case 'headset':
      return (
        <group>
          <Torus r={0.6} tube={0.03} arc={Math.PI} position={[0, 0.02, 0]} color={palette.ink} />
          <Cyl r={0.12} h={0.08} rotation={[0, 0, Math.PI / 2]} position={[-0.6, 0, 0]} color={palette.ink} />
          <Cyl r={0.12} h={0.08} rotation={[0, 0, Math.PI / 2]} position={[0.6, 0, 0]} color={palette.ink} />
          <Stick from={[0.6, -0.05, 0.05]} to={[0.25, -0.3, 0.45]} r={0.015} />
          <Glow r={0.04} position={[0.25, -0.3, 0.45]} color={palette.ink} />
        </group>
      );
    case 'police':
      return (
        <group position={[0, 0.38, 0]}>
          <Cyl r={0.55} rBottom={0.45} h={0.22} color={palette.navy} />
          <Box size={[0.6, 0.04, 0.35]} position={[0, -0.12, 0.45]} color={palette.ink} radius={0.02} />
          <Box size={[0.15, 0.15, 0.02]} position={[0, 0.02, 0.5]} color={palette.yellow} metal radius={0.02} />
        </group>
      );
    case 'cowboy':
      return (
        <group position={[0, 0.42, 0]}>
          <Cyl r={0.36} rBottom={0.42} h={0.32} color={palette.brown} />
          <Cyl r={0.85} h={0.04} position={[0, -0.14, 0]} color={palette.brown} />
        </group>
      );
    case 'firefighter':
      return (
        <group position={[0, 0.3, 0]}>
          <Sphere r={HEAD_R * 1.07} scale={[1, 0.6, 1]} color={palette.red} />
          <Cyl r={0.62} rTop={0.7} h={0.05} position={[0, -0.08, -0.1]} color={palette.red} />
          <Box size={[0.22, 0.2, 0.04]} position={[0, 0.12, 0.56]} color={palette.yellow} metal radius={0.03} />
        </group>
      );
    case 'pilot':
      return (
        <group position={[0, 0.42, 0]}>
          <Cyl r={0.5} rBottom={0.45} h={0.16} color={palette.navy} />
          <Box size={[0.55, 0.04, 0.3]} position={[0, -0.08, 0.45]} color={palette.ink} radius={0.02} />
          <Box size={[0.22, 0.08, 0.02]} position={[0, 0.02, 0.5]} color={palette.yellow} metal radius={0.02} />
        </group>
      );
    case 'nurse':
      return (
        <group position={[0, 0.48, 0.05]}>
          <Box size={[0.5, 0.2, 0.25]} color={palette.white} radius={0.05} />
          <Box size={[0.12, 0.04, 0.02]} position={[0, 0.02, 0.13]} color={palette.red} radius={0} />
          <Box size={[0.04, 0.12, 0.02]} position={[0, 0.02, 0.13]} color={palette.red} radius={0} />
        </group>
      );
    case 'beanie':
      return (
        <group position={[0, 0.25, 0]}>
          <Sphere r={HEAD_R * 1.04} scale={[1, 0.7, 1]} color={look.outfitColor ?? palette.teal} />
          <Sphere r={0.12} position={[0, 0.42, 0]} color={palette.white} />
        </group>
      );
    case 'straw':
      return (
        <group position={[0, 0.42, 0]}>
          <Cyl r={0.36} rBottom={0.42} h={0.28} color={'#e8c36a'} />
          <Cyl r={0.9} h={0.04} position={[0, -0.12, 0]} color={'#e8c36a'} />
          <Cyl r={0.43} h={0.07} position={[0, -0.06, 0]} color={palette.red} />
        </group>
      );
    case 'ranger':
      return (
        <group position={[0, 0.42, 0]}>
          <Cone r={0.42} h={0.38} sides={4} rotation={[0, Math.PI / 4, 0]} color={'#a88a55'} />
          <Cyl r={0.85} h={0.04} position={[0, -0.14, 0]} color={'#a88a55'} />
        </group>
      );
    case 'sailor':
      return (
        <group position={[0, 0.42, 0]}>
          <Cyl r={0.45} rBottom={0.5} h={0.18} color={palette.white} />
          <Cyl r={0.5} h={0.05} position={[0, -0.09, 0]} color={palette.navy} />
        </group>
      );
    case 'military':
      return (
        <group position={[0, 0.27, 0]}>
          <Sphere r={HEAD_R * 1.08} scale={[1, 0.62, 1]} color={'#5b6b3a'} />
          <Cyl r={0.64} h={0.04} position={[0, -0.08, 0]} color={'#5b6b3a'} />
        </group>
      );
    case 'hood':
      return <Sphere r={HEAD_R * 1.18} position={[0, 0.05, -0.12]} scale={[1, 1, 0.9]} color={look.outfitColor ?? palette.dark} />;
    case 'grad':
      return (
        <group position={[0, 0.48, 0]}>
          <Cyl r={0.4} h={0.15} color={palette.ink} />
          <Box size={[0.95, 0.04, 0.95]} position={[0, 0.1, 0]} rotation={[0, Math.PI / 4, 0]} color={palette.ink} radius={0} />
          <Stick from={[0, 0.13, 0]} to={[0.4 + Math.sin(t * 2) * 0.03, -0.15, 0.2]} r={0.012} color={palette.yellow} />
        </group>
      );
    default:
      return null;
  }
};

/** Clothes over the pill body. */
const Outfit: React.FC<{look: Look; t: number}> = ({look}) => {
  const oc = look.outfitColor;
  switch (look.outfit) {
    case 'suit':
      return (
        <group>
          <Capsule r={0.375} h={0.5} position={[0, 1.17, -0.01]} color={oc ?? palette.navy} />
          <Box size={[0.22, 0.42, 0.05]} position={[0, 1.33, 0.35]} rotation={[0, 0, 0]} color={palette.white} radius={0.04} />
          <Box size={[0.07, 0.3, 0.04]} position={[0, 1.3, 0.38]} color={look.body ?? palette.red} radius={0.02} />
        </group>
      );
    case 'robe':
    case 'dress':
      return (
        <group>
          <Capsule r={0.375} h={0.5} position={[0, 1.17, -0.01]} color={oc ?? (look.outfit === 'robe' ? palette.ink : palette.pink)} />
          <Cone r={0.55} h={0.95} position={[0, 0.62, 0]} color={oc ?? (look.outfit === 'robe' ? palette.ink : palette.pink)} />
          {look.outfit === 'robe' && <Box size={[0.2, 0.12, 0.04]} position={[0, 1.52, 0.33]} color={palette.white} radius={0.03} />}
        </group>
      );
    case 'scrubs':
      return (
        <group>
          <Capsule r={0.372} h={0.5} position={[0, 1.17, -0.005]} color={oc ?? palette.teal} />
          <Cone r={0.12} h={0.2} position={[0, 1.46, 0.33]} rotation={[Math.PI, 0, 0]} sides={3} color={palette.white} />
        </group>
      );
    case 'overalls':
      return (
        <group>
          <Box size={[0.62, 0.55, 0.74]} position={[0, 0.98, 0]} color={oc ?? palette.blue} radius={0.2} />
          <Box size={[0.36, 0.3, 0.05]} position={[0, 1.3, 0.34]} color={oc ?? palette.blue} radius={0.04} />
          <Box size={[0.06, 0.4, 0.05]} position={[-0.17, 1.5, 0.3]} rotation={[0.3, 0, 0]} color={oc ?? palette.blue} radius={0.02} />
          <Box size={[0.06, 0.4, 0.05]} position={[0.17, 1.5, 0.3]} rotation={[0.3, 0, 0]} color={oc ?? palette.blue} radius={0.02} />
        </group>
      );
    case 'hiviz':
      return (
        <group>
          <Capsule r={0.38} h={0.42} position={[0, 1.2, -0.01]} color={oc ?? palette.orange} />
          <Box size={[0.8, 0.07, 0.8]} position={[0, 1.05, 0]} color={palette.yellow} emissive={palette.yellow} emissiveIntensity={0.4} radius={0.03} />
          <Box size={[0.8, 0.07, 0.8]} position={[0, 1.3, 0]} color={palette.yellow} emissive={palette.yellow} emissiveIntensity={0.4} radius={0.03} />
        </group>
      );
    case 'apron':
      return <Box size={[0.5, 0.7, 0.05]} position={[0, 1.08, 0.36]} color={oc ?? palette.white} radius={0.08} />;
    case 'uniform':
      return (
        <group>
          <Box size={[0.76, 0.08, 0.76]} position={[0, 0.98, 0]} color={palette.ink} radius={0.04} />
          <Box size={[0.12, 0.08, 0.05]} position={[0, 0.98, 0.37]} color={palette.yellow} metal radius={0.02} />
          <Box size={[0.22, 0.05, 0.3]} position={[-0.36, 1.52, 0]} color={palette.yellow} radius={0.02} />
          <Box size={[0.22, 0.05, 0.3]} position={[0.36, 1.52, 0]} color={palette.yellow} radius={0.02} />
          <Box size={[0.14, 0.17, 0.02]} position={[0.18, 1.32, 0.35]} color={palette.yellow} metal radius={0.03} />
        </group>
      );
    case 'hoodie':
      return (
        <group>
          <Capsule r={0.385} h={0.5} position={[0, 1.15, -0.01]} color={oc ?? palette.dark} />
          <Torus r={0.3} tube={0.1} rotation={[Math.PI / 2.4, 0, 0]} position={[0, 1.58, -0.08]} color={oc ?? palette.dark} />
          <Box size={[0.42, 0.18, 0.05]} position={[0, 0.98, 0.36]} color={oc ?? palette.dark} radius={0.06} />
        </group>
      );
    case 'camo':
      return (
        <group>
          <Capsule r={0.375} h={0.5} position={[0, 1.17, -0.01]} color={'#6b7a45'} />
          {[[-0.2, 1.3], [0.15, 1.05], [0.05, 1.45], [-0.12, 0.95], [0.22, 1.32]].map(([x, y], i) => (
            <Sphere key={i} r={0.1} position={[x, y, 0.33]} scale={[1.4, 0.8, 0.3]} color={i % 2 ? '#4a5530' : '#8a8a5a'} />
          ))}
        </group>
      );
    case 'spacesuit':
      return (
        <group>
          <Capsule r={0.42} h={0.5} position={[0, 1.15, 0]} color={palette.white} />
          <Box size={[0.3, 0.2, 0.06]} position={[0, 1.28, 0.4]} color={palette.steel} radius={0.04} />
          <Box size={[0.55, 0.65, 0.3]} position={[0, 1.2, -0.45]} color={palette.offWhite} radius={0.1} />
          <Box size={[0.12, 0.08, 0.02]} position={[-0.25, 1.4, 0.37]} color={palette.blue} radius={0} />
        </group>
      );
    default:
      return null;
  }
};

/** Thing held in the right hand. */
const Held: React.FC<{kind: NonNullable<Look['hold']>; text?: string; t: number}> = ({kind, text, t}) => {
  switch (kind) {
    case 'clipboard':
      return (
        <group rotation={[-0.3, -0.3, 0]} position={[0, 0.05, 0.1]}>
          <Box size={[0.36, 0.48, 0.03]} color={palette.wood} radius={0.02} />
          <Box size={[0.3, 0.38, 0.01]} position={[0, -0.02, 0.02]} color={palette.white} radius={0} />
        </group>
      );
    case 'mic':
      return (
        <group rotation={[0.5, 0, 0]}>
          <Cyl r={0.035} h={0.3} position={[0, 0.1, 0]} color={palette.ink} />
          <Sphere r={0.08} position={[0, 0.28, 0]} color={palette.gray} metal />
          <Box size={[0.14, 0.08, 0.14]} position={[0, 0.15, 0]} color={palette.red} radius={0.02} />
        </group>
      );
    case 'briefcase':
      return (
        <group position={[0, -0.25, 0]}>
          <Box size={[0.5, 0.36, 0.14]} color={palette.brown} radius={0.04} />
          <Torus r={0.07} tube={0.02} arc={Math.PI} position={[0, 0.18, 0]} color={palette.ink} />
        </group>
      );
    case 'gavel':
      return (
        <group rotation={[0, 0, 0.6 + Math.max(0, Math.sin(t * 5)) * 0.5]}>
          <Cyl r={0.025} h={0.4} position={[0, 0.15, 0]} color={palette.wood} />
          <Cyl r={0.07} h={0.24} rotation={[0, 0, Math.PI / 2]} position={[0, 0.36, 0]} color={palette.brown} />
        </group>
      );
    case 'phone':
      return (
        <group rotation={[-0.2, -0.4, 0]} position={[0, 0.08, 0.05]}>
          <Box size={[0.17, 0.32, 0.03]} color={palette.ink} radius={0.03} />
          <Box size={[0.14, 0.27, 0.01]} position={[0, 0, 0.018]} color={palette.glow} emissive={palette.glow} emissiveIntensity={0.6} radius={0} />
        </group>
      );
    case 'book':
      return <Box size={[0.3, 0.4, 0.08]} position={[0, 0.05, 0.08]} rotation={[-0.3, -0.3, 0]} color={palette.red} radius={0.02} />;
    case 'wrench':
      return (
        <group rotation={[0, 0, 0.4]}>
          <Box size={[0.06, 0.45, 0.03]} position={[0, 0.15, 0]} color={palette.steel} metal radius={0.01} />
          <Torus r={0.07} tube={0.025} arc={Math.PI * 1.5} position={[0, 0.4, 0]} color={palette.steel} metal />
        </group>
      );
    case 'sign':
    case 'ballot':
      return (
        <group position={[0, kind === 'sign' ? 0.55 : 0.1, 0.05]}>
          {kind === 'sign' && <Cyl r={0.025} h={0.8} position={[0, -0.35, 0]} color={palette.wood} />}
          <Box size={kind === 'sign' ? [0.8, 0.5, 0.03] : [0.3, 0.4, 0.01]} color={palette.white} radius={0.02} />
          <Label text={text || (kind === 'sign' ? 'YES!' : 'VOTE')} w={kind === 'sign' ? 0.72 : 0.26} h={kind === 'sign' ? 0.4 : 0.14} position={[0, 0, 0.03]} color={palette.red} glow={false} />
        </group>
      );
    case 'coffee':
      return (
        <group position={[0, 0.05, 0.05]}>
          <Cyl rTop={0.08} rBottom={0.065} h={0.2} color={palette.white} />
          <Cyl r={0.083} h={0.04} position={[0, 0.1, 0]} color={palette.brown} />
        </group>
      );
    case 'pointer':
      return <Cyl r={0.015} h={0.9} rotation={[0, 0, -0.9]} position={[0.32, 0.25, 0]} color={palette.wood} />;
    case 'cane':
      return <Cyl r={0.03} h={0.85} position={[0.05, -0.42, 0]} color={palette.brown} />;
    case 'flag':
      return (
        <group>
          <Cyl r={0.02} h={0.9} position={[0, 0.3, 0]} color={palette.steel} />
          <Box size={[0.5, 0.32, 0.02]} position={[0.26, 0.6, 0]} rotation={[0, Math.sin(t * 3) * 0.2, 0]} color={text || palette.red} radius={0} />
        </group>
      );
    case 'laptop':
      return (
        <group position={[-0.25, -0.05, 0.25]}>
          <Box size={[0.55, 0.03, 0.38]} color={palette.steel} metal radius={0.01} />
          <Box size={[0.55, 0.36, 0.02]} position={[0, 0.18, -0.19]} rotation={[-0.2, 0, 0]} color={palette.screen} radius={0.01} />
        </group>
      );
    default:
      return null;
  }
};
