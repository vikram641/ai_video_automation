/** Pure timeline functions: no accumulated state, safe for out-of-order rendering. */
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const p = clamp01(x); return p*p*(3-2*p); };
export function travel(t: number, from = 0, duration = 2.5) {
  const p = clamp01(t / Math.max(0.01, duration));
  return {x: from*(1-smooth(p)), gait: Math.abs(from)>0 ? smooth(p/0.12)*(1-smooth((p-0.72)/0.28)) : 1};
}
export function cutProgress(frame: number, fps: number, duration: number) {
  const span = Math.min(Math.max(1, Math.round(fps*0.24)), Math.max(1, Math.floor(duration/3)));
  return 1-Math.pow(1-clamp01(frame/span),3);
}
const hash = (n: number) => {const x = Math.sin(n*127.1+311.7)*43758.5453; return x-Math.floor(x);};
export function exhaustParticle(i: number, t: number, count: number) {
  const age = ((t*0.85+i/Math.max(1,count))%1+1)%1;
  const angle = hash(i+1)*Math.PI*2;
  const spread = (0.12+age*0.95)*Math.sqrt(hash(i+101));
  return {x: Math.cos(angle)*spread, y: -0.3-age*2.1, z: Math.sin(angle)*spread, radius: 0.09+age*0.26, opacity: 0.32*smooth(age/0.08)*(1-smooth((age-0.45)/0.55))};
}
