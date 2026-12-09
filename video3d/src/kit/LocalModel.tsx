import React, {useEffect, useMemo, useState} from 'react';
import {AnimationClip, AnimationMixer, Box3, Group, Mesh, Vector3} from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {staticFile, delayRender, continueRender, cancelRender} from 'remotion';

const files = ['orbital_satellite.glb'];
const models = new Map<string, Group>();
const clips = new Map<string, AnimationClip[]>();
let loading: Promise<void> | undefined;
function preload(): Promise<void> {
  if (!loading) loading = Promise.all(files.map(async file => {
    const gltf = await new GLTFLoader().loadAsync(staticFile(`models/${file}`));
    const obj = gltf.scene;
    obj.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(obj);
    const dims = bounds.getSize(new Vector3());
    let meshes = 0;
    obj.traverseVisible(node => { if (node instanceof Mesh && node.geometry.getAttribute('position')?.count >= 3) meshes++; });
    if (!meshes || bounds.isEmpty() || !dims.toArray().every(Number.isFinite) || dims.length() <= 0) {
      throw new Error(`[object-error] invalid GLB geometry: ${file}`);
    }
    models.set(file, obj);
    clips.set(file, gltf.animations);
  })).then(() => undefined);
  return loading;
}

// Gate the DOM composition, not a child inside the asynchronous R3F canvas.
export function ModelGate({children}: React.PropsWithChildren) {
  const [ready, setReady] = useState(() => files.every(file => models.has(file)));
  const [handle] = useState(() => delayRender('Preload bundled GLB models'));
  useEffect(() => {
    let active = true;
    preload().then(() => { if (active) setReady(true); }, error => {
      if (active) cancelRender(new Error(`[object-error] GLB preload failed: ${String(error)}`));
    });
    return () => { active = false; };
  }, []);
  useEffect(() => { if (ready) continueRender(handle); }, [ready, handle]);
  return ready ? <>{children}</> : null;
}

export function LocalModel({file, size = 3, clip, time = 0}: {file: string; size?: number; clip?: string; time?: number}) {
  const model = useMemo(() => {
    const source = models.get(file);
    if (!source || !Number.isFinite(size) || size <= 0) throw new Error(`[object-error] invalid or unloaded GLB: ${file}`);
    const obj = source.clone(true);
    obj.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(obj);
    const dims = bounds.getSize(new Vector3());
    const max = Math.max(dims.x, dims.y, dims.z);
    const center = bounds.getCenter(new Vector3());
    const wrapper = new Group();
    wrapper.add(obj);
    obj.position.sub(new Vector3(center.x, bounds.min.y, center.z));
    wrapper.scale.setScalar(size / max);
    wrapper.updateMatrixWorld(true);
    const mixer = new AnimationMixer(obj);
    const animation = clip ? clips.get(file)?.find(c => c.name === clip) : undefined;
    if (clip && !animation) throw new Error(`[object-error] missing GLB clip: ${clip}`);
    if (animation) mixer.clipAction(animation).play();
    return {wrapper, mixer, animation};
  }, [file, size, clip]);
  // Absolute timeline sampling: independent of frame order and render concurrency.
  if (model.animation) {
    const duration = model.animation.duration;
    if (!Number.isFinite(time) || duration <= 0) throw new Error("[object-error] invalid animation time");
    model.mixer.setTime(((time % duration) + duration) % duration);
    model.wrapper.updateMatrixWorld(true);
  }
  return <primitive object={model.wrapper} />;
}
