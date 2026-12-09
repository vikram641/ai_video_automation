import {test} from 'node:test';
import assert from 'node:assert/strict';
import {travel, cutProgress, exhaustParticle} from '../src/motion.ts';
test('travel starts and stops with bounded gait', () => {assert.equal(travel(0,-3).x,-3); assert.equal(travel(0,-3).gait,0); assert.equal(travel(3,-3).gait,0); assert.ok(Math.abs(travel(3,-3).x)===0); assert.ok(travel(1,-3).gait>0);});
test('cut finishes even for short scenes and is fps aware',()=>{assert.equal(cutProgress(0,30,90),0);assert.equal(cutProgress(7,30,90),1);assert.equal(cutProgress(2,30,6),1);assert.equal(cutProgress(14,60,180),1);});
test('exhaust is deterministic, bounded and fades at wrap',()=>{assert.deepEqual(exhaustParticle(3,2,28),exhaustParticle(3,2,28));assert.equal(exhaustParticle(0,0,28).opacity,0);for(let i=0;i<28;i++){const p=exhaustParticle(i,5,28);assert.ok(p.opacity>=0&&p.opacity<=0.32&&p.y<=0&&p.radius>0);}});
