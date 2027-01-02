// value noise shared by the people shaders
export const NOISE = `
float pH(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float pN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(pH(i), pH(i + vec3(1., 0., 0.)), f.x), mix(pH(i + vec3(0., 1., 0.)), pH(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(pH(i + vec3(0., 0., 1.)), pH(i + vec3(1., 0., 1.)), f.x), mix(pH(i + vec3(0., 1., 1.)), pH(i + vec3(1.)), f.x), f.y), f.z); }
`;
