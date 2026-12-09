import type {Action, Expression, Look} from './characters/Person';

export type Slot = 'left' | 'right' | 'center' | 'back' | 'hero' | 'sky' | 'table';
export type CameraMove = 'static' | 'push_in' | 'pull_out' | 'orbit' | 'pan_left' | 'pan_right' | 'low_angle' | 'high_angle' | 'shake' | 'close_up' | 'wide'
  | 'medium' | 'extreme_close_up' | 'over_shoulder' | 'corridor' | 'street_low' | 'follow' | 'dolly_left' | 'dolly_right'
  | 'crane_up' | 'whip_pan' | 'drone' | 'orbit_close';

export type SceneProp = {name: string; design?: string; slot?: Slot; text?: string};
export type SceneCharacter = {identity?: string; seed?: number; look?: Look; expression?: Expression; action?: Action; facing?: number};

export type Scene = {
  id: number;
  from: number; // frame
  duration: number; // frames
  set?: {name: string; design?: string} | null;
  props?: SceneProp[];
  characters?: SceneCharacter[];
  screen_text?: string; // headline shown on screens/signs of the set or props
  stat?: string; // big fact card, e.g. "$2.4 BILLION"
  image?: string; // Gemini story photo (path under public/) shown as a photo card
  camera?: CameraMove;
  focus?: number; // which character the camera frames (index in characters)
  target?: Slot; // camera also leans toward this prop slot (what the sentence is about)
  mood?: 'day' | 'night' | 'space' | 'studio' | 'alarm' | 'sunset' | 'storm';
  background?: string; // used when there is no set
  accent?: string;
};

export type Word = {text: string; start: number; end: number};

export type ShortProps = {
  durationInFrames: number;
  audio?: string; // path under public/
  music?: string;
  musicVolume?: number;
  sfx?: string; // pre-mixed sound-effects track (same length as the video), path under public/
  sfxVolume?: number;
  scenes: Scene[];
  words: Word[];
  flat?: boolean; // 2D flat characters (config shorts.character_style: flat)
  watermark?: string;
};

export type PreviewProps = {object: string; design: string; pending?: boolean; text?: string; angle?: "front" | "side" | "three-quarter"};
