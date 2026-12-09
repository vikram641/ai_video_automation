import React, {useEffect, useState} from 'react';
import {Box3, Group, Vector3} from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {staticFile, delayRender, continueRender, cancelRender} from 'remotion';

// Trusted, bundled GLB only. No arbitrary remote URLs or external textures.
export function LocalModel({file, size = 3}: {file: string; size?: number}) {
  const [model, setModel] = useState<Group | null>(null);
  const [handle] = useState(() => delayRender(`Load model ${file}`));
  useEffect(() => {
    let active = true;
    if (!/^[a-z0-9_]+\.glb$/.test(file) || !Number.isFinite(size) || size <= 0) {
      cancelRender(new Error('Invalid local model parameters')); return;
    }
    new GLTFLoader().load(staticFile(`models/${file}`), (gltf) => {
      if (!active) return;
      try {
        const obj = gltf.scene;
        obj.updateMatrixWorld(true);
        const bounds = new Box3().setFromObject(obj);
        const dims = bounds.getSize(new Vector3());
        const max = Math.max(dims.x, dims.y, dims.z);
        if (bounds.isEmpty() || !Number.isFinite(max) || max <= 0) throw new Error('Invalid model bounds');
        const center = bounds.getCenter(new Vector3());
        const wrapper = new Group();
        wrapper.add(obj);
        wrapper.scale.setScalar(size / max);
        obj.position.sub(new Vector3(center.x, bounds.min.y, center.z));
        setModel(wrapper);
      } catch (error) { cancelRender(error instanceof Error ? error : new Error(String(error))); }
    }, undefined, (error) => { if (active) cancelRender(new Error(`Model load failed: ${String(error)}`)); });
    return () => { active = false; continueRender(handle); };
  }, [file, size, handle]);
  useEffect(() => { if (model) continueRender(handle); }, [model, handle]);
  return model ? <primitive object={model} /> : null;
}
