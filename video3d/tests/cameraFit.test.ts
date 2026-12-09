import {fitDistance} from '../src/cameraFit.ts';
import assert from 'node:assert/strict';
import {test} from 'node:test';
test('portrait requires more distance than landscape for wide subject', () => {
  const points = [{x: 3, y: 0, depth: 4}];
  assert.ok(fitDistance(points, 42, 9/16) > fitDistance(points, 42, 16/9));
});
test('all corners fit after retreat', () => {
  const points = [{x: -3, y: 2, depth: 1}, {x: 2, y: -4, depth: -1}];
  const d = fitDistance(points, 42, 9/16);
  const tan = Math.tan(42*Math.PI/360);
  for (const p of points) {
    assert.ok(Math.abs(p.x) <= (p.depth+d)*tan*9/16*0.86+1e-9);
    assert.ok(Math.abs(p.y) <= (p.depth+d)*tan*0.78+1e-9);
  }
});
test('already fitting subject does not retreat', () => assert.equal(fitDistance([{x: 0,y: 0,depth: 5}],42,9/16),0));
test('behind-camera point is brought forward', () => assert.ok(fitDistance([{x:0,y:0,depth:-2}],42,9/16)>=2.25));
