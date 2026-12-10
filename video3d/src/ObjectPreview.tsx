import React, {useRef, useLayoutEffect} from 'react';
import {useThree, useFrame} from '@react-three/fiber';
import {Box3, Group, Mesh, PerspectiveCamera, Vector3} from 'three';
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

/** Fit the isolated object's world bounds, excluding the preview floor and lights. */
const AutoFrame: React.FC<React.PropsWithChildren<{enabled: boolean; fitCamera: boolean; angle: string}>> = ({enabled, fitCamera, angle, children}) => {
  const root = useRef<Group>(null);
  const {camera, size} = useThree();
  const fit = () => {
    if (!enabled || !root.current || !(camera instanceof PerspectiveCamera)) return;
    root.current.updateWorldMatrix(true, true);
    const bounds = new Box3().setFromObject(root.current);
    if (bounds.isEmpty()) throw new Error('[object-error] empty geometry bounds');
    const center = bounds.getCenter(new Vector3());
    const extent = bounds.getSize(new Vector3());
    if (![...center.toArray(), ...extent.toArray()].every(Number.isFinite)) {
      throw new Error('[object-error] non-finite geometry bounds');
    }
    let meshCount = 0;
    let vertexCount = 0;
    root.current.traverseVisible(node => {
      if (!(node instanceof Mesh)) return;
      const positions = node.geometry?.getAttribute('position');
      if (!positions || positions.count < 3) return;
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      if (!materials.some(m => m && m.visible && (!m.transparent || m.opacity > 0.01))) return;
      if (!node.matrixWorld.elements.every(Number.isFinite)) throw new Error('[object-error] invalid transform');
      vertexCount += positions.count;
      if (vertexCount > 2000000) throw new Error('[object-error] excessive vertex count');
      for (let i = 0; i < positions.count; i++) {
        if (![positions.getX(i), positions.getY(i), positions.getZ(i)].every(Number.isFinite)) {
          throw new Error('[object-error] non-finite mesh vertex');
        }
      }
      meshCount++;
    });
    if (!meshCount || extent.length() < 0.0001) {
      throw new Error('[object-error] no usable visible mesh geometry');
    }
    if (!fitCamera) return;
    const vertical = Math.tan(camera.fov * Math.PI / 360);
    const horizontal = vertical * size.width / Math.max(1, size.height);
    const yaw = angle === 'side' ? Math.PI / 2 : angle === 'three-quarter' ? Math.PI / 4 : 0;
    // Fit projected box corners instead of a sphere that wastes space on elongated objects.
    const radius = extent.length() / 2;
    const direction = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const right = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    let fitDistance = 0.1;
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
      const corner = new Vector3(x * extent.x / 2, y * extent.y / 2, z * extent.z / 2);
      fitDistance = Math.max(fitDistance, corner.dot(direction) + 1.18 * Math.max(Math.abs(corner.dot(right)) / horizontal, Math.abs(corner.y) / vertical));
    }
    camera.position.set(center.x + Math.sin(yaw) * fitDistance, center.y, center.z + Math.cos(yaw) * fitDistance);
    camera.near = Math.max(0.001, (fitDistance - radius) / 100);
    camera.far = Math.max(100, fitDistance + extent.length() * 4);
    camera.lookAt(center);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  };
  useLayoutEffect(fit);
  // Reapply after animated transforms and renderer camera updates, before drawing.
  useFrame(() => { if (enabled && fitCamera) fit(); });
  return <group ref={root}>{children}</group>;
};

/** Still/preview of one object design (bot sends these for approval). A character stands next to it for scale. */
export const ObjectPreview: React.FC<PreviewProps> = ({object, design, pending, text, angle = "front"}) => {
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
      <ThreeCanvas width={width} height={height} camera={{fov: 42, position: cam}} onCreated={({camera}) => { if (!isolated || kind === 'set') { if (isolated && kind === "set" && angle !== "front") camera.position.x = angle === "side" ? 3 : -3; camera.lookAt(0, 2.6, -1); } }}>
        {kind !== 'set' && (
          <>
            <color attach="background" args={['#2a3350']} />
            <Floor color={'#3a4566'} color2={'#323b5a'} pattern="grid" repeat={30} />
            <Lights mood="studio" />
          </>
        )}
        <AutoFrame enabled={isolated} fitCamera={kind !== 'set'} angle={angle}>
        {Obj && kind === 'set' && (
          <React.Fragment>
            <Safe name={object}>
              <Obj t={t} text={text ?? 'WELCOME'} accent={palette.orange} />
            </Safe>
          </React.Fragment>
        )}
        {Obj && kind !== 'set' && (
          <group position={isolated ? [0, 0, 0] : kind === 'hero' ? [0, 0, -0.6] : [1.9, 0, -1.0]} scale={kind === 'hero' ? 1.25 : 0.85}>
            {isolated ? <Safe name={object}><Obj t={t} text={text ?? 'WELCOME'} accent={palette.orange} /></Safe> : <FitBox maxW={kind === 'hero' ? 4 : 1.9} maxD={kind === 'hero' ? 4 : 1.9} maxH={kind === 'hero' ? 5.8 : 3.2}>
              <Safe name={object}>
                <Obj t={t} text={text ?? 'WELCOME'} accent={palette.orange} />
              </Safe>
            </FitBox>}
          </group>
        )}
        </AutoFrame>
        {!isolated && <Person flat t={t} position={kind === 'hero' ? [-2.2, 0, 1.5] : [-0.7, 0, 0.3]} expression="happy" look={{body: palette.yellow}} />}
        {!isolated && kind === 'set' && <Person flat t={t} seed={2} position={[1.0, 0, 0.3]} expression="neutral" look={{body: '#2f6fe0', hat: 'cap'}} />}
      </ThreeCanvas>
      <div style={{position: 'absolute', left: 30, top: 24, fontFamily: FONT, fontWeight: 800, fontSize: 44, color: 'white', textShadow: '0 3px 8px #000'}}>
        {object} · {design}
      </div>
    </AbsoluteFill>
  );
};
