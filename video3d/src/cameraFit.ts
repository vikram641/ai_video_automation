/** Pure perspective framing math. Coordinates are in camera space, positive depth forward. */
export type CameraPoint = {x: number; y: number; depth: number};
export function fitDistance(points: CameraPoint[], fov: number, aspect: number, safeX = 0.86, safeY = 0.78): number {
  const ty = Math.tan(fov * Math.PI / 360) * safeY;
  const tx = Math.tan(fov * Math.PI / 360) * aspect * safeX;
  if (!(tx > 0 && ty > 0)) throw new Error('Invalid camera frustum');
  return Math.max(0, ...points.map(p => Math.max(Math.abs(p.x) / tx - p.depth, Math.abs(p.y) / ty - p.depth, 0.25 - p.depth)));
}
