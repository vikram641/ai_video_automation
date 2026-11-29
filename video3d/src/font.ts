import {useEffect, useState} from 'react';
import {cancelRender, continueRender, delayRender, staticFile} from 'remotion';

let loaded = false;
let loading: Promise<void> | null = null;

const load = () => {
  if (!loading) {
    const face = new FontFace('Brand', `url(${staticFile('fonts/NotoSans.ttf')})`, {weight: '100 900'});
    loading = face.load().then((f) => {
      (document.fonts as unknown as {add: (f: FontFace) => void}).add(f);
      loaded = true;
    });
  }
  return loading;
};

/** Canvas text textures need the font BEFORE they are drawn → hold the frame until it is loaded. */
export const useFont = () => {
  const [ready, setReady] = useState(loaded);
  const [handle] = useState(() => (loaded ? null : delayRender('font')));
  useEffect(() => {
    if (loaded) return;
    load()
      .then(() => {
        setReady(true);
        if (handle !== null) continueRender(handle);
      })
      .catch((e) => cancelRender(e));
  }, [handle]);
  return ready;
};
