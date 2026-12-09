import React from 'react';
import {Composition} from 'remotion';
import {Short} from './Short';
import {ModelGate} from './kit/LocalModel';
import {ObjectPreview} from './ObjectPreview';
import {Lineup} from './Lineup';
import {Banner, Logo} from './Brand';
import type {PreviewProps, ShortProps} from './types';

const demo: ShortProps = {
  durationInFrames: 150,
  scenes: [
    {id: 1, from: 0, duration: 75, set: {name: 'news_studio'}, characters: [{action: 'talk', expression: 'happy', look: {body: '#2f6fe0', extra: 'tie', hair: 'short'}}], screen_text: 'BREAKING', camera: 'push_in'},
    {id: 2, from: 75, duration: 75, props: [{name: 'rocket', slot: 'hero'}], camera: 'low_angle', mood: 'space', stat: '3… 2… 1…'},
  ],
  words: [
    {text: 'Breaking', start: 0.1, end: 0.6},
    {text: 'news!', start: 0.6, end: 1.2},
  ],
};

const GatedShort: React.FC<ShortProps> = props => <ModelGate><Short {...props}/></ModelGate>;
const GatedPreview: React.FC<PreviewProps> = props => <ModelGate><ObjectPreview {...props}/></ModelGate>;

export const Root: React.FC = () => (
  <>
    <Composition
      id="Short"
      component={GatedShort}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={150}
      defaultProps={demo}
      calculateMetadata={({props}) => ({durationInFrames: Math.max(30, props.durationInFrames)})}
    />
    <Composition
      id="ObjectPreview"
      component={GatedPreview}
      width={1080}
      height={1080}
      fps={30}
      durationInFrames={60}
      defaultProps={{object: 'rocket', design: 'v1'} as PreviewProps}
    />
    <Composition id="Logo" component={Logo} width={800} height={800} fps={30} durationInFrames={1} />
    <Composition id="Banner" component={Banner} width={2560} height={1440} fps={30} durationInFrames={1} />
    <Composition id="Lineup" component={Lineup} width={1600} height={900} fps={30} durationInFrames={30} defaultProps={{start: 0}} />
  </>
);
