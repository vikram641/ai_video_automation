import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lighting, type Mood} from '../src/lighting.ts';
test('all moods have bounded light powers and valid colors',()=>{
 for(const mood of ['day','night','space','studio','alarm','sunset','storm'] as Mood[]){
  const p=lighting(mood,0); assert.ok(p.power>0 && p.power<=3); assert.ok(p.rimPower>0 && p.rimPower<=2);
  for(const c of [p.key,p.fill,p.rim,p.sky,p.ground]) assert.match(c,/^#[0-9a-f]{6}$/i);
 }
});
test('alarm pulses deterministically; space stays stable',()=>{
 assert.notEqual(lighting('alarm',0.25).rimPower,lighting('alarm',0.75).rimPower);
 assert.deepEqual(lighting('space',0),lighting('space',2));
});
