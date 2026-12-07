/**
 * pokopeai 3D KIT — every object / set / character is built ONLY from these pieces.
 *
 * World rules (same for everyone, so objects from different authors fit together):
 *   - y is up, the ground is y = 0, 1 unit ≈ 0.5 m. A character is ~2.6 units tall.
 *   - Characters stand around x ∈ [-1.3, 1.3], z ≈ 0. The camera looks from +z toward -z.
 *   - A "prop" sits on the ground centred on the origin, footprint ≲ 1.6 × 1.6, height 0.4–2.6.
 *   - A "hero" is a big subject (rocket, ship, building, planet) centred on the origin, ≲ 4 wide, ≲ 6 tall.
 *   - A "set" is a whole environment: floor/sky/walls around the origin. Keep x ∈ [-2, 2], z ∈ [-1, 3] EMPTY
 *     (characters and props go there). Walls/back-drop at z ≲ -3. Up to y ≈ 7.
 *   - Every object gets ObjectProps: `t` (seconds since the scene started) for animation, and optional
 *     `text` (headline for screens/signs) and `accent` (a highlight colour).
 */
import React, {createContext, useContext, useLayoutEffect, useMemo, useRef} from 'react';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {useCurrentFrame, useVideoConfig} from 'remotion';

export type V3 = [number, number, number];

export type ObjectProps = {
  /** seconds since this scene started — use it for every animation (no Math.random, no Date) */
  t: number;
  /** optional headline/label for screens, signs, phones */
  text?: string;
  /** optional highlight colour (hex) */
  accent?: string;
};

export type ObjectMeta = {
  name: string;
  kind: 'set' | 'prop' | 'hero';
  description?: string;
};

/** House palette — use these instead of random hex so every object looks like one show. */
export const palette = {
  white: '#f5f5f0',
  offWhite: '#e6e2d8',
  ink: '#1b1f2a',
  dark: '#232a3b',
  navy: '#1f2d5a',
  blue: '#2f6fe0',
  sky: '#7fc4ff',
  teal: '#22b5a5',
  green: '#3fb950',
  yellow: '#ffd23f',
  orange: '#ff8a1f',
  red: '#e63946',
  pink: '#ff6fae',
  purple: '#7b4fd6',
  brown: '#8a5a3b',
  wood: '#b07a4f',
  gray: '#8b93a3',
  steel: '#b8c0cc',
  black: '#0e1016',
  screen: '#0b1a33',
  glow: '#7ef9ff',
};

/** Seconds since the scene started (same value objects receive as `t`). */
export const useT = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return frame / fps;
};

/** Deterministic random (renders run in parallel — never use Math.random). */
export const rand = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const wave = (t: number, speed = 1, amount = 1, phase = 0) => Math.sin(t * speed * Math.PI * 2 + phase) * amount;

/** 0→1 ease between t0 and t1 seconds */
export const ease = (t: number, t0: number, t1: number) => {
  const x = Math.min(1, Math.max(0, (t - t0) / Math.max(1e-6, t1 - t0)));
  return x * x * (3 - 2 * x);
};

type MatProps = {color?: string; emissive?: string; emissiveIntensity?: number; opacity?: number; metal?: boolean; flat?: boolean};

/** Flat-2D mode (reference: "The Instinct That Makes You Crash"): everything inside is unlit + ink outline → paper-cutout look.
 *  Provided by <Person flat> only, so sets/props stay fully 3D. */
export const FlatCtx = createContext(false);
export const useFlat = () => useContext(FlatCtx);

const HULL = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: {w: {value: 0.03}},
  vertexShader: 'uniform float w; void main(){ vec3 p = position + normalize(normal) * w; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
  fragmentShader: 'void main(){ gl_FragColor = vec4(0.055, 0.063, 0.086, 1.0); }',
});

/** Inverted-hull ink outline (only in flat mode, only for pieces big enough to carry one). */
const Outlined: React.FC<{show: boolean; geometry?: THREE.BufferGeometry; children?: React.ReactNode}> = ({show, geometry, children}) => {
  const flat = useContext(FlatCtx);
  if (!flat || !show) return null;
  return (
    <mesh geometry={geometry} material={HULL}>
      {children}
    </mesh>
  );
};

export const Mat: React.FC<MatProps> = ({color = palette.white, emissive, emissiveIntensity = 1, opacity, metal, flat: flatProp}) => {
  const flat = flatProp || useContext(FlatCtx);
  return flat ? (
    <meshBasicMaterial color={color} transparent={opacity !== undefined} opacity={opacity ?? 1} toneMapped={false} />
  ) : (
    <meshStandardMaterial
      color={color}
      emissive={emissive ?? '#000000'}
      emissiveIntensity={emissive ? emissiveIntensity : 0}
      roughness={metal ? 0.25 : 0.55}
      metalness={metal ? 0.6 : 0.05}
      transparent={opacity !== undefined}
      opacity={opacity ?? 1}
      depthWrite={opacity === undefined || opacity > 0.6}
    />
  );
};

type Base = MatProps & {position?: V3; rotation?: V3; scale?: number | V3; children?: React.ReactNode};

const geoCache = new Map<string, THREE.BufferGeometry>();
const cached = <G extends THREE.BufferGeometry>(key: string, make: () => G): G => {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key) as G;
};

/** Box. `radius` > 0 gives rounded corners (toy look — preferred). */
export const Box: React.FC<Base & {size?: V3; radius?: number}> = ({size = [1, 1, 1], radius = 0.06, position, rotation, scale, children, ...m}) => {
  const r = Math.min(radius, Math.min(...size) / 2 - 0.001);
  const geo = useMemo(
    () => (r > 0.005 ? cached(`rb${size.join(',')}${r.toFixed(3)}`, () => new RoundedBoxGeometry(size[0], size[1], size[2], 3, r)) : null),
    [size[0], size[1], size[2], r],
  );
  return (
    <mesh position={position} rotation={rotation} scale={scale} geometry={geo ?? undefined}>
      {!geo && <boxGeometry args={size} />}
      <Mat {...m} />
      {children}
      <Outlined show={!!geo && Math.min(...size) >= 0.2} geometry={geo ?? undefined} />
    </mesh>
  );
};

export const Sphere: React.FC<Base & {r?: number}> = ({r = 0.5, position, rotation, scale, children, ...m}) => (
  <mesh position={position} rotation={rotation} scale={scale}>
    <sphereGeometry args={[r, 32, 20]} />
    <Mat {...m} />
    {children}
    <Outlined show={r >= 0.18}>
      <sphereGeometry args={[r, 32, 20]} />
    </Outlined>
  </mesh>
);

/** Cylinder (rTop, rBottom, height). Use `sides` 6 for a hex, 3 for a prism. */
export const Cyl: React.FC<Base & {r?: number; rTop?: number; rBottom?: number; h?: number; sides?: number; open?: boolean}> = ({
  r = 0.5, rTop, rBottom, h = 1, sides = 28, open, position, rotation, scale, children, ...m
}) => (
  <mesh position={position} rotation={rotation} scale={scale}>
    <cylinderGeometry args={[rTop ?? r, rBottom ?? r, h, sides, 1, open]} />
    <Mat {...m} />
    {children}
    <Outlined show={!open && Math.min((rTop ?? r) * 2, (rBottom ?? r) * 2, h) >= 0.25}>
      <cylinderGeometry args={[rTop ?? r, rBottom ?? r, h, sides, 1, open]} />
    </Outlined>
  </mesh>
);

export const Cone: React.FC<Base & {r?: number; h?: number; sides?: number; open?: boolean}> = ({r = 0.5, h = 1, sides = 28, open, position, rotation, scale, children, ...m}) => (
  <mesh position={position} rotation={rotation} scale={scale}>
    <coneGeometry args={[r, h, sides, 1, open]} />
    <Mat {...m} />
    {children}
    <Outlined show={!open && r >= 0.15}>
      <coneGeometry args={[r, h, sides, 1, open]} />
    </Outlined>
  </mesh>
);

/** Capsule (pill) standing on y: total height = h + 2r. */
export const Capsule: React.FC<Base & {r?: number; h?: number}> = ({r = 0.3, h = 0.6, position, rotation, scale, children, ...m}) => (
  <mesh position={position} rotation={rotation} scale={scale}>
    <capsuleGeometry args={[r, h, 8, 20]} />
    <Mat {...m} />
    {children}
    <Outlined show={r >= 0.18}>
      <capsuleGeometry args={[r, h, 8, 20]} />
    </Outlined>
  </mesh>
);

export const Torus: React.FC<Base & {r?: number; tube?: number; arc?: number}> = ({r = 0.5, tube = 0.08, arc = Math.PI * 2, position, rotation, scale, children, ...m}) => (
  <mesh position={position} rotation={rotation} scale={scale}>
    <torusGeometry args={[r, tube, 12, 40, arc]} />
    <Mat {...m} />
    {children}
  </mesh>
);

/** Flat plane facing +z (rotate [-Math.PI/2,0,0] to lay it on the floor). */
export const Plane: React.FC<Base & {size?: [number, number]}> = ({size = [1, 1], position, rotation, scale, children, ...m}) => (
  <mesh position={position} rotation={rotation} scale={scale}>
    <planeGeometry args={size} />
    <Mat {...m} />
    {children}
  </mesh>
);

/** A thin stick between two points (arms, legs, antennas, poles, cables). */
export const Stick: React.FC<{from: V3; to: V3; r?: number; color?: string}> = ({from, to, r = 0.035, color = palette.ink}) => {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const dir = b.clone().sub(a);
  const len = Math.max(1e-4, dir.length());
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const e = new THREE.Euler().setFromQuaternion(q);
  return (
    <group>
      <mesh position={mid.toArray() as V3} rotation={[e.x, e.y, e.z]}>
        <cylinderGeometry args={[r, r, len, 10]} />
        <Mat color={color} />
      </mesh>
      <mesh position={b.toArray() as V3}>
        <sphereGeometry args={[r * 1.05, 10, 8]} />
        <Mat color={color} />
      </mesh>
    </group>
  );
};

export const Group: React.FC<{position?: V3; rotation?: V3; scale?: number | V3; children?: React.ReactNode}> = (p) => <group {...p} />;

// ───────────────────────────── text & screens ─────────────────────────────

export const FONT = 'Brand, "Noto Sans", Arial, sans-serif';

type TextTexOpts = {text: string; w?: number; h?: number; bg?: string; fg?: string; sub?: string; subColor?: string; border?: string; align?: 'center' | 'left'; weight?: number};

const texCache = new Map<string, THREE.CanvasTexture>();
/** Canvas texture with big bold auto-fitted text (+ optional smaller sub line). */
export const textTexture = ({text, w = 1024, h = 512, bg = palette.screen, fg = palette.white, sub, subColor, border, align = 'center', weight = 900}: TextTexOpts) => {
  const key = JSON.stringify([text, w, h, bg, fg, sub, subColor, border, align, weight]);
  const hit = texCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  if (bg !== 'transparent') {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
  }
  if (border) {
    g.strokeStyle = border;
    g.lineWidth = h * 0.04;
    g.strokeRect(h * 0.03, h * 0.03, w - h * 0.06, h * 0.06 > 0 ? h - h * 0.06 : h);
  }
  const lines = (text || '').toUpperCase().split('\n');
  const mainH = sub ? h * 0.62 : h;
  let size = (mainH / lines.length) * 0.72;
  g.font = `${weight} ${size}px ${FONT}`;
  const widest = Math.max(...lines.map((l) => g.measureText(l).width), 1);
  size = Math.min(size, (size * (w * 0.82)) / widest);
  g.font = `${weight} ${size}px ${FONT}`;
  g.fillStyle = fg;
  g.textAlign = align;
  g.textBaseline = 'middle';
  const x = align === 'center' ? w / 2 : w * 0.06;
  lines.forEach((l, i) => g.fillText(l, x, (mainH / (lines.length + 1)) * (i + 1) + (sub ? h * 0.02 : 0)));
  if (sub) {
    let s2 = h * 0.18;
    g.font = `700 ${s2}px ${FONT}`;
    const sw = g.measureText(sub).width;
    if (sw > w * 0.9) s2 = (s2 * w * 0.9) / sw;
    g.font = `700 ${s2}px ${FONT}`;
    g.fillStyle = subColor ?? fg;
    g.fillText(sub, x, h * 0.8);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  texCache.set(key, tex);
  return tex;
};

/** Glowing screen with text (TVs, monitors, phones, billboards). w/h in world units. */
/**
 * FrameFit — keeps a sign / screen readable in the narrow 9:16 frame (user feedback 2026-12-03: "OMA…", "BERKSHIRE…",
 * "SUBSC…" were cut by the frame edge). If a board is visible but its left/right edge falls outside the safe area of the
 * camera, it is slid toward the centre (and shrunk if wider than the frame). Boards fully out of frame are left alone.
 * Runs after CameraRig (same render, earlier sibling) so it sees the final camera of this frame.
 */
const SAFE_NDC = 0.9;
const _v = new THREE.Vector3();
const FrameFit: React.FC<{w: number; children?: React.ReactNode}> = ({w, children}) => {
  const ref = useRef<THREE.Group>(null);
  const {camera} = useThree();
  useLayoutEffect(() => {
    const g = ref.current;
    if (!g || !g.parent) return;
    g.position.x = 0;
    g.scale.set(1, 1, 1);
    g.parent.updateWorldMatrix(true, false);
    camera.updateMatrixWorld(true);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    const ndcX = (x: number) => {
      _v.set(x, 0, 0);
      g.parent!.localToWorld(_v);
      if (_v.clone().applyMatrix4(camera.matrixWorldInverse).z >= 0) return NaN; // behind the camera
      return _v.project(camera).x;
    };
    const l = ndcX(-w / 2);
    const r = ndcX(w / 2);
    if (Number.isNaN(l) || Number.isNaN(r)) return;
    const lo = Math.min(l, r);
    const hi = Math.max(l, r);
    const centre = (lo + hi) / 2;
    if (Math.abs(centre) > 1.05) return; // mostly outside the frame anyway
    if (lo >= -SAFE_NDC && hi <= SAFE_NDC) return; // already fits
    const width = hi - lo;
    const k = Math.min(1, (2 * SAFE_NDC) / width);
    let c = centre;
    const half = (width * k) / 2;
    c = Math.max(-SAFE_NDC + half, Math.min(SAFE_NDC - half, c));
    const perUnit = width / w; // ndc per local unit (x axis)
    const sign = r >= l ? 1 : -1;
    g.scale.set(k, k, 1);
    g.position.x = (sign * (c - centre)) / perUnit;
  });
  return <group ref={ref}>{children}</group>;
};

export const Screen: React.FC<{w?: number; h?: number; text?: string; sub?: string; bg?: string; fg?: string; frame?: string; position?: V3; rotation?: V3; flicker?: number}> = ({
  w = 2, h = 1.1, text = '', sub, bg = palette.screen, fg = palette.glow, frame = palette.dark, position, rotation, flicker = 0,
}) => {
  const tex = textTexture({text, sub, bg, fg, w: 1024, h: Math.round((1024 * h) / w)});
  return (
    <group position={position} rotation={rotation}>
      <FrameFit w={w + 0.12}>
        <Box size={[w + 0.12, h + 0.12, 0.08]} position={[0, 0, -0.05]} color={frame} radius={0.04} />
        <mesh>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial map={tex} toneMapped={false} color={flicker ? new THREE.Color(1 - flicker, 1 - flicker, 1 - flicker) : '#ffffff'} />
        </mesh>
      </FrameFit>
    </group>
  );
};

/** Flat text label (signs, ship names, logos). Transparent background by default. */
export const Label: React.FC<{text: string; w?: number; h?: number; color?: string; bg?: string; position?: V3; rotation?: V3; glow?: boolean}> = ({
  text, w = 1.6, h = 0.4, color = palette.white, bg = 'transparent', position, rotation, glow = true,
}) => {
  const tex = textTexture({text, bg, fg: color, w: 1024, h: Math.max(64, Math.round((1024 * h) / w))});
  return (
    <group position={position} rotation={rotation}>
      <FrameFit w={w}>
        <mesh>
          <planeGeometry args={[w, h]} />
          {glow ? <meshBasicMaterial map={tex} transparent toneMapped={false} /> : <meshStandardMaterial map={tex} transparent />}
        </mesh>
      </FrameFit>
    </group>
  );
};

// ───────────────────────────── environment helpers ─────────────────────────────

/** Floor. pattern: 'plain' | 'checker' | 'grid' | 'tiles' */
export const Floor: React.FC<{color?: string; color2?: string; pattern?: 'plain' | 'checker' | 'grid' | 'tiles'; size?: number; y?: number; repeat?: number}> = ({
  color = palette.offWhite, color2 = palette.ink, pattern = 'plain', size = 40, y = 0, repeat = 20,
}) => {
  const tex = useMemo(() => {
    if (pattern === 'plain') return null;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = color;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = color2;
    if (pattern === 'checker') {
      g.fillRect(0, 0, 64, 64);
      g.fillRect(64, 64, 64, 64);
    } else if (pattern === 'grid') {
      g.fillRect(0, 0, 128, 4);
      g.fillRect(0, 0, 4, 128);
    } else {
      g.fillRect(0, 0, 128, 3);
      g.fillRect(0, 62, 128, 3);
      g.fillRect(0, 0, 3, 64);
      g.fillRect(62, 64, 3, 64);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [pattern, color, color2, repeat]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]}>
      <planeGeometry args={[size, size]} />
      <meshStandardMaterial color={tex ? '#ffffff' : color} map={tex ?? undefined} roughness={0.8} />
    </mesh>
  );
};

/** Big gradient sky dome (top → bottom colours). */
export const Sky: React.FC<{top?: string; bottom?: string; mid?: string}> = ({top = '#0a1030', bottom = '#24346b', mid}) => {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 256;
    const g = c.getContext('2d')!;
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, top);
    if (mid) gr.addColorStop(0.55, mid);
    gr.addColorStop(1, bottom);
    g.fillStyle = gr;
    g.fillRect(0, 0, 4, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [top, bottom, mid]);
  return (
    <mesh>
      <sphereGeometry args={[60, 32, 16]} />
      <meshBasicMaterial map={tex} side={THREE.BackSide} toneMapped={false} depthWrite={false} />
    </mesh>
  );
};

/** Star field (deterministic). */
export const Stars: React.FC<{count?: number; radius?: number; size?: number; t?: number}> = ({count = 900, radius = 40, size = 0.18, t = 0}) => {
  const geo = useMemo(() => {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const u = rand(i + 1) * 2 - 1;
      const th = rand(i + 1000) * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const r = radius * (0.7 + rand(i + 5000) * 0.3);
      pos.set([r * s * Math.cos(th), r * u, r * s * Math.sin(th)], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, [count, radius]);
  return (
    <points geometry={geo} rotation={[0, t * 0.01, 0]}>
      <pointsMaterial color="#ffffff" size={size} sizeAttenuation toneMapped={false} />
    </points>
  );
};

/** Soft dark disc under things standing on the floor (fake contact shadow). */
export const Shadow: React.FC<{r?: number; position?: V3; opacity?: number}> = ({r = 0.6, position = [0, 0.01, 0], opacity = 0.28}) => {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,1)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }, []);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={position}>
      <circleGeometry args={[r, 24]} />
      <meshBasicMaterial map={tex} transparent opacity={opacity} depthWrite={false} />
    </mesh>
  );
};

/** Glowing light blob (lamps, engine flames, LEDs). */
export const Glow: React.FC<{r?: number; color?: string; position?: V3; intensity?: number}> = ({r = 0.15, color = palette.glow, position, intensity = 1}) => (
  <mesh position={position}>
    <sphereGeometry args={[r, 16, 12]} />
    <meshBasicMaterial color={color} toneMapped={false} transparent opacity={Math.min(1, intensity)} blending={THREE.AdditiveBlending} depthWrite={false} />
  </mesh>
);

/** Little floating particles (dust, snow, sparks, money, debris). */
export const Particles: React.FC<{count?: number; area?: V3; color?: string; size?: number; t?: number; fall?: number; seed?: number}> = ({
  count = 120, area = [8, 6, 4], color = palette.white, size = 0.06, t = 0, fall = 0.3, seed = 1,
}) => {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const x = (rand(i + seed * 100) - 0.5) * area[0];
    const y0 = rand(i + seed * 200) * area[1];
    const z = (rand(i + seed * 300) - 0.5) * area[2];
    const y = ((y0 - t * fall * (0.5 + rand(i)) ) % area[1] + area[1]) % area[1];
    pos.set([x + Math.sin(t + i) * 0.05, y, z], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return (
    <points geometry={g}>
      <pointsMaterial color={color} size={size} sizeAttenuation toneMapped={false} />
    </points>
  );
};

/** Standard 3-point lighting. Sets call this; mood: 'day' | 'night' | 'space' | 'studio' | 'alarm' */

// ───────────────────────────── world blocks (stylized-realistic outdoor sets) ─────────────────────────────
// Plain 3D (no outline) — for sets and props. Compose them: Sky + Lights + Grass + Road + Tree + Cloud + Car + Fence.


// ───────────────────────────── layout guards (objects must never overlap each other or the characters) ─────────────────────────────
const _tmp = new THREE.Box3();
/** World-space box of the visible, solid meshes under `root` (transparent glows/haze are ignored). */
export function worldBox(root: THREE.Object3D): THREE.Box3 | null {
  const out = new THREE.Box3();
  let any = false;
  root.updateWorldMatrix(true, true);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!(m as unknown as {isMesh?: boolean}).isMesh || !o.visible) return;
    for (let parent = o.parent; parent && parent !== root; parent = parent.parent) {
      if (!parent.visible) return;
    }
    const mat = Array.isArray(m.material) ? m.material[0] : m.material;
    if (mat && mat.transparent && mat.opacity < 0.35) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    _tmp.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld);
    out.union(_tmp);
    any = true;
  });
  return any ? out : null;
}

/** Shrinks a prop/hero (never enlarges) so its footprint fits maxW × maxD × maxH (world units), centres it on its slot and
 *  puts its lowest point on the ground — two props can then no longer overlap or tower over the characters. */
export const FitBox: React.FC<{maxW: number; maxD: number; maxH: number; children?: React.ReactNode}> = ({maxW, maxD, maxH, children}) => {
  const ref = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    const g = ref.current;
    if (!g || !g.parent) return;
    g.scale.set(1, 1, 1);
    g.position.set(0, 0, 0);
    g.parent.updateWorldMatrix(true, false);
    const box = worldBox(g);
    if (!box) return;
    const size = box.getSize(new THREE.Vector3());
    const ps = new THREE.Vector3();
    const pw = new THREE.Vector3();
    g.parent.getWorldScale(ps);
    g.parent.getWorldPosition(pw);
    const k = Math.min(1, maxW / Math.max(size.x, 1e-3), maxD / Math.max(size.z, 1e-3), maxH / Math.max(size.y, 1e-3));
    const c = box.getCenter(new THREE.Vector3());
    const lx = (c.x - pw.x) / ps.x;
    const lz = (c.z - pw.z) / ps.z;
    const ly = (box.min.y - pw.y) / ps.y;
    g.scale.setScalar(k);
    g.position.set(-lx * k, -ly * k, -lz * k);
  });
  return <group ref={ref}>{children}</group>;
};

/** Hides every piece of a set that stands in the zone where the characters and props are placed (2026-12: AI-written sets
 *  put trees/cars/furniture right in the middle). Big containers are searched recursively; ground decals/sky are kept. */
export const ClearZone: React.FC<{active?: boolean; children?: React.ReactNode}> = ({active = true, children}) => {
  const ref = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    const g = ref.current;
    if (!g || !active) return;
    g.updateWorldMatrix(true, true);
    const zone = new THREE.Box3(new THREE.Vector3(-2.6, 0.12, -1.4), new THREE.Vector3(2.6, 3.7, 3.4));
    const size = new THREE.Vector3();
    const visit = (o: THREE.Object3D, depth: number) => {
      for (const ch of [...o.children]) {
        if (!ch.visible) continue;
        const b = worldBox(ch);
        if (!b) continue;
        b.getSize(size);
        if (size.y < 0.15 || b.max.y < 0.15) continue; // ground decals, road paint
        if (size.x > 14 || size.z > 14) {
          if (depth < 4) visit(ch, depth + 1); // big container → look inside
          continue;
        }
        if (b.intersectsBox(zone)) ch.visible = false;
      }
    };
    visit(g, 0);
  }, [active]);
  return <group ref={ref}>{children}</group>;
};

/** Soft puffy cloud (flat-lit blobs). Place high (y 12–30) and far (z −25…−50). */
export const Cloud: React.FC<{position?: V3; scale?: number; color?: string; opacity?: number}> = ({position, scale = 1, color = '#ffffff', opacity = 0.96}) => (
  <group position={position} scale={scale}>
    {[[0, 0, 0, 1.3], [1.3, -0.2, 0.1, 1], [-1.3, -0.25, 0, 0.95], [0.5, 0.55, -0.1, 0.9], [-0.6, 0.45, 0.1, 0.75], [2.2, -0.35, 0, 0.6]].map(([x, y, z, r], i) => (
      <mesh key={i} position={[x, y, z]} scale={[r * 1.3, r * 0.82, r]}>
        <sphereGeometry args={[1, 18, 12]} />
        <meshBasicMaterial color={i % 2 ? '#e9f0fa' : color} transparent opacity={opacity} toneMapped={false} depthWrite={false} />
      </mesh>
    ))}
  </group>
);

/** Leafy tree ~7 units tall at scale 1: tapered trunk, two branches, ~16 low-poly leaf clumps in two greens. */
export const Tree: React.FC<{position?: V3; scale?: number; leaf?: string; leaf2?: string; trunk?: string; seed?: number}> = ({
  position, scale = 1, leaf = '#58b447', leaf2 = '#2f8a3a', trunk = '#6b4a2e', seed = 1,
}) => {
  const blobs = useMemo(
    () => Array.from({length: 16}, (_, i) => {
      const a = rand(seed + i * 3.1) * Math.PI * 2;
      const rr = 0.4 + rand(seed + i * 7.7) * 1.7;
      return {x: Math.cos(a) * rr, y: 3.1 + rand(seed + i * 5.3) * 2.6, z: Math.sin(a) * rr, s: 0.75 + rand(seed + i * 2.2) * 0.85, c: i % 3 === 0 ? leaf2 : leaf};
    }),
    [seed, leaf, leaf2],
  );
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 1.7, 0]}>
        <cylinderGeometry args={[0.3, 0.55, 3.4, 10]} />
        <meshStandardMaterial color={trunk} roughness={0.95} />
      </mesh>
      {[-1, 1].map((d) => (
        <mesh key={d} position={[d * 0.55, 3.5, 0]} rotation={[0, 0, -d * 0.7]}>
          <cylinderGeometry args={[0.1, 0.2, 1.8, 8]} />
          <meshStandardMaterial color={trunk} roughness={0.95} />
        </mesh>
      ))}
      {blobs.map((b, i) => (
        <mesh key={i} position={[b.x, b.y, b.z]} scale={b.s}>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color={b.c} roughness={0.85} flatShading />
        </mesh>
      ))}
    </group>
  );
};

/** Straight two-lane road running away from the camera along −z (centre at x = 0). */
export const Road: React.FC<{length?: number; width?: number; z0?: number; asphalt?: string; dashed?: boolean}> = ({length = 70, width = 5.4, z0 = 10, asphalt = '#3a3d46', dashed = false}) => {
  const zc = z0 - length / 2;
  const mark = (x: number, w: number, color: string, key: string) => (
    <mesh key={key} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.025, zc]}>
      <planeGeometry args={[w, length]} />
      <meshBasicMaterial color={color} toneMapped={false} />
    </mesh>
  );
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, zc]}>
        <planeGeometry args={[width + 1.6, length]} />
        <meshStandardMaterial color={'#8d8577'} roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, zc]}>
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial color={asphalt} roughness={0.9} />
      </mesh>
      {dashed
        ? Array.from({length: Math.floor(length / 4)}, (_, i) => (
            <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.026, z0 - 2 - i * 4]}>
              <planeGeometry args={[0.14, 2]} />
              <meshBasicMaterial color={'#f4d03f'} toneMapped={false} />
            </mesh>
          ))
        : [mark(-0.12, 0.1, '#f4c430', 'y1'), mark(0.12, 0.1, '#f4c430', 'y2')]}
      {mark(-width / 2 + 0.2, 0.1, '#f2f2f2', 'wl')}
      {mark(width / 2 - 0.2, 0.1, '#f2f2f2', 'wr')}
    </group>
  );
};

/** Scattered grass tufts (cones) in a rectangle — put on top of a green Floor. */
export const Grass: React.FC<{center?: V3; area?: [number, number]; count?: number; color?: string; color2?: string; seed?: number; avoidX?: number}> = ({
  center = [0, 0, -10], area = [30, 40], count = 140, color = '#58b447', color2 = '#3f9a3c', seed = 3, avoidX = 3.4,
}) => {
  const tufts = useMemo(
    () => Array.from({length: count}, (_, i) => {
      let x = (rand(seed + i * 1.7) - 0.5) * area[0];
      if (Math.abs(x) < avoidX) x = (x < 0 ? -1 : 1) * (avoidX + rand(seed + i) * 2);
      return {x, z: (rand(seed + i * 4.3) - 0.5) * area[1], h: 0.35 + rand(seed + i * 9.1) * 0.6, c: i % 2 ? color : color2};
    }),
    [count, area[0], area[1], seed, color, color2, avoidX],
  );
  return (
    <group position={center}>
      {tufts.map((g, i) => (
        <mesh key={i} position={[g.x, g.h / 2, g.z]}>
          <coneGeometry args={[0.14, g.h, 5]} />
          <meshStandardMaterial color={g.c} roughness={1} flatShading />
        </mesh>
      ))}
    </group>
  );
};

/** Simple stylized car ~1.5 wide × 3.2 long (nose toward +z). kind: sedan | police | truck. */
export const Car: React.FC<{position?: V3; rotation?: V3; scale?: number; color?: string; kind?: 'sedan' | 'police' | 'truck'; t?: number}> = ({
  position, rotation, scale = 1, color = '#e63946', kind = 'sedan', t = 0,
}) => {
  const body = kind === 'police' ? '#f4f4f0' : color;
  const tall = kind === 'truck' ? 0.35 : 0;
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <RoundedBoxMesh size={[1.5, 0.6, 3.2]} y={0.62} color={body} />
      <RoundedBoxMesh size={[1.32, 0.55 + tall, kind === 'truck' ? 1.2 : 1.7]} y={1.12 + tall / 2} z={kind === 'truck' ? 0.7 : -0.15} color={body} />
      <RoundedBoxMesh size={[1.34, 0.4 + tall, kind === 'truck' ? 1.0 : 1.5]} y={1.16 + tall / 2} z={kind === 'truck' ? 0.72 : -0.15} color={'#1d2733'} shrink />
      {kind === 'truck' && <RoundedBoxMesh size={[1.5, 0.35, 1.7]} y={0.95} z={-1.0} color={'#a9b0bb'} />}
      {kind === 'police' && (
        <>
          <RoundedBoxMesh size={[1.52, 0.2, 1.2]} y={0.78} z={0.25} color={'#2f8a3a'} />
          <mesh position={[-0.28, 1.5, -0.15]}><boxGeometry args={[0.45, 0.14, 0.2]} /><meshBasicMaterial color={Math.floor(t * 4) % 2 ? '#ff2b2b' : '#7a1515'} toneMapped={false} /></mesh>
          <mesh position={[0.28, 1.5, -0.15]}><boxGeometry args={[0.45, 0.14, 0.2]} /><meshBasicMaterial color={Math.floor(t * 4) % 2 ? '#1d5cff' : '#13307a'} toneMapped={false} /></mesh>
        </>
      )}
      {[[-0.78, 1.0], [0.78, 1.0], [-0.78, -1.0], [0.78, -1.0]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.34, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.36, 0.36, 0.26, 18]} />
          <meshStandardMaterial color={'#14161c'} roughness={0.8} />
        </mesh>
      ))}
      <mesh position={[0.45, 0.7, 1.62]}><boxGeometry args={[0.28, 0.14, 0.05]} /><meshBasicMaterial color={'#fff3b0'} toneMapped={false} /></mesh>
      <mesh position={[-0.45, 0.7, 1.62]}><boxGeometry args={[0.28, 0.14, 0.05]} /><meshBasicMaterial color={'#fff3b0'} toneMapped={false} /></mesh>
    </group>
  );
};

const RoundedBoxMesh: React.FC<{size: V3; y?: number; z?: number; color: string; shrink?: boolean}> = ({size, y = 0, z = 0, color, shrink}) => {
  const geo = useMemo(() => cached(`car${size.join(',')}`, () => new RoundedBoxGeometry(size[0], size[1], size[2], 3, 0.1)), [size[0], size[1], size[2]]);
  return (
    <mesh geometry={geo} position={[0, y, z]} scale={shrink ? [1.01, 0.98, 0.98] : 1}>
      <meshStandardMaterial color={color} roughness={shrink ? 0.2 : 0.45} metalness={shrink ? 0.3 : 0.15} />
    </mesh>
  );
};

/** Wooden/wire fence along x: posts every 1.6 units + two rails. */
export const Fence: React.FC<{position?: V3; length?: number; color?: string}> = ({position, length = 12, color = '#7a5a3a'}) => (
  <group position={position}>
    {Array.from({length: Math.floor(length / 1.6) + 1}, (_, i) => (
      <mesh key={i} position={[-length / 2 + i * 1.6, 0.55, 0]}>
        <boxGeometry args={[0.12, 1.1, 0.12]} />
        <meshStandardMaterial color={color} roughness={1} />
      </mesh>
    ))}
    {[0.4, 0.85].map((y) => (
      <mesh key={y} position={[0, y, 0]}>
        <boxGeometry args={[length, 0.07, 0.07]} />
        <meshStandardMaterial color={color} roughness={1} />
      </mesh>
    ))}
  </group>
);

export const Lights: React.FC<{mood?: 'day' | 'night' | 'space' | 'studio' | 'alarm' | 'sunset' | 'storm'; t?: number}> = ({mood = 'studio', t = 0}) => {
  const alarm = mood === 'alarm' ? 0.5 + 0.5 * Math.sin(t * Math.PI * 2) : 0;
  const cfg = {
    day: {hemi: ['#dff1ff', '#8a7a60', 1.3], key: ['#fff4dd', 2.6]},
    night: {hemi: ['#4a5fa8', '#1a1a2a', 0.9], key: ['#b9c8ff', 1.6]},
    space: {hemi: ['#6f86c9', '#101020', 0.7], key: ['#ffffff', 3.2]},
    studio: {hemi: ['#ffffff', '#6a6f80', 1.2], key: ['#ffffff', 2.2]},
    alarm: {hemi: ['#ff6a6a', '#301010', 0.8 + alarm * 0.8], key: ['#ffd0d0', 1.6]},
    sunset: {hemi: ['#ffd9a8', '#5a3a4a', 1.0], key: ['#ff9a4d', 2.8]},
    storm: {hemi: ['#8a97aa', '#1a1e28', 0.8], key: ['#c9d6ea', 1.1]},
  }[mood];
  return (
    <>
      <hemisphereLight args={[cfg.hemi[0] as string, cfg.hemi[1] as string, cfg.hemi[2] as number]} />
      <directionalLight position={[4, 8, 6]} intensity={cfg.key[1] as number} color={cfg.key[0] as string} />
      <directionalLight position={[-6, 4, -4]} intensity={0.8} color={mood === 'space' ? '#5f8cff' : '#bcd4ff'} />
      <ambientLight intensity={0.25} />
    </>
  );
};
