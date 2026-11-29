import React from 'react';
import {AbsoluteFill} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Person, Look} from './characters/Person';
import {FONT, Floor, Lights, palette} from './kit';
import {useFont} from './font';
import {resolveObject} from './objects/lookup';
import presets from '../characters.json';

const P = presets as Record<string, Look>;
const title: React.CSSProperties = {fontFamily: FONT, fontWeight: 900, color: 'white', WebkitTextStroke: '10px #0b0b12', paintOrder: 'stroke fill', lineHeight: 0.95, textAlign: 'center'};

/** Channel logo 800x800: round badge, the show's character, name. */
export const Logo: React.FC = () => {
  const ready = useFont();
  if (!ready) return null;
  return (
    <AbsoluteFill style={{background: 'radial-gradient(circle at 50% 40%, #ffd23f 0%, #ff8a1f 70%, #e2561a 100%)'}}>
      <ThreeCanvas width={800} height={800} camera={{fov: 30, position: [0, 1.6, 7.6]}} onCreated={({camera}) => camera.lookAt(0, 1.05, 0)} gl={{alpha: true}}>
        <Lights mood="studio" />
        <directionalLight position={[0, 3, 10]} intensity={1.2} />
        <Person t={0.6} look={{...P.new_guy, body: palette.blue, tag: 'NEWS'}} expression="excited" action="wave" position={[0, 0, 0]} />
      </ThreeCanvas>
      <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 70}}>
        <div style={{background: 'rgba(11,11,18,0.92)', borderRadius: 26, padding: '10px 28px 14px'}}>
          <div style={{...title, fontSize: 92, WebkitTextStroke: '0px'}}>NEWSBIT</div>
          <div style={{...title, fontSize: 74, color: palette.yellow, marginTop: 2, WebkitTextStroke: '0px'}}>TOONS</div>
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{border: '22px solid #0b0b12', borderRadius: '50%'}} />
    </AbsoluteFill>
  );
};

/** YouTube banner 2560x1440 — everything important inside the 1546x423 centre safe area. */
export const Banner: React.FC = () => {
  const ready = useFont();
  const City = resolveObject('night_street', 'v2') ?? resolveObject('city_street');
  if (!ready) return null;
  const cast: [string, number][] = [['scientist', -5.2], ['astronaut', -3.6], ['news_anchor', -1.9], ['judge', 1.9], ['athlete', 3.6], ['ceo', 5.2]];
  return (
    <AbsoluteFill style={{background: '#0b1430'}}>
      <ThreeCanvas width={2560} height={1440} camera={{fov: 22, position: [0, 3.0, 26]}} onCreated={({camera}) => camera.lookAt(0, 4.6, 0)}>
        {City && <City t={2} text="DAILY NEWS" />}
        <Floor color={'#1d2440'} />
        <directionalLight position={[0, 4, 12]} intensity={1.4} />
        {cast.map(([k, x], i) => (
          <Person key={k} t={1 + i * 0.7} seed={i} look={P[k]} expression={i % 2 ? 'excited' : 'happy'} action={i % 3 === 0 ? 'wave' : i % 3 === 1 ? 'point' : 'celebrate'} position={[x, 0, 0]} facing={x < 0 ? 0.35 : -0.35} />
        ))}
      </ThreeCanvas>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 50%, rgba(11,20,48,0.15) 30%, rgba(11,20,48,0.75) 100%)'}} />
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', paddingBottom: 120}}>
        <div style={{position: 'absolute', width: 1700, height: 520, top: 380, borderRadius: 60, background: 'radial-gradient(ellipse at center, rgba(8,12,30,0.88) 55%, rgba(8,12,30,0) 100%)'}} />
        <div style={{...title, fontSize: 190, letterSpacing: 4, position: 'relative'}}>
          NEWSBIT <span style={{color: palette.yellow}}>TOONS</span>
        </div>
        <div style={{position: 'relative', fontFamily: FONT, fontWeight: 800, fontSize: 64, color: 'white', marginTop: 18, textShadow: '0 4px 12px #000', background: 'rgba(230,57,70,0.92)', padding: '8px 34px', borderRadius: 18}}>
          Today&apos;s news. Explained as a cartoon.
        </div>
        <div style={{position: 'relative', fontFamily: FONT, fontWeight: 800, fontSize: 44, color: palette.yellow, marginTop: 18, textShadow: '0 3px 10px #000'}}>NEW SHORT EVERY DAY</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
