import React from 'react';
import {Sky, Stars, Shadow} from './kit';
import {lighting, type Mood} from './lighting';
export const CinematicLights: React.FC<{mood:Mood;t:number}> = ({mood,t}) => {
  const p=lighting(mood,t);
  return <>
    <hemisphereLight args={[p.sky,p.ground,0.85]} />
    <directionalLight position={[4,7,6]} color={p.key} intensity={p.power}/>
    <directionalLight position={[-5,3,4]} color={p.fill} intensity={0.85}/>
    <directionalLight position={[-3,5,-6]} color={p.rim} intensity={p.rimPower}/>
    <ambientLight intensity={0.2}/>
  </>;
};
export const SpaceDepth: React.FC<{t:number;background?:string}> = ({t,background}) => <>
  <Sky top={background ?? '#040716'} mid='#101b38' bottom='#070b1d'/>
  <Stars t={t} count={650} radius={40} size={0.12}/>
  <Stars t={t*0.45} count={100} radius={29} size={0.21}/>
</>;
export const GroundContact: React.FC<{x:number;z:number;r:number}> = ({x,z,r}) => <Shadow position={[x,0.025,z]} r={r} opacity={0.32}/>;
