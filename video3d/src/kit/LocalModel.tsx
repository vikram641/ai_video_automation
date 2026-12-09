import React, {useEffect, useMemo, useState} from 'react';
import {Box3, Group, Mesh, Vector3} from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {staticFile, delayRender, continueRender, cancelRender} from 'remotion';

const files = ['orbital_satellite.glb'];
const models = new Map<string, Group>();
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

export function LocalModel({file, size = 3}: {file: string; size?: number}) {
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
    return wrapper;
  }, [file, size]);
  return <primitive object={model} />;
}
