import {Config} from '@remotion/cli/config';

// WebGL in headless Chrome: "angle" on Mac, software ("swangle") on GitHub runners (no GPU).
Config.setChromiumOpenGlRenderer(process.env.REMOTION_GL === 'swangle' ? 'swangle' : 'angle');
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(88);
Config.setEntryPoint('src/index.ts');
