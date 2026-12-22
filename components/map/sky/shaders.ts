const NOISE = /* glsl */ `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return v; }
`;

/** The nebula is drawn once into a texture, then only slides behind the stars. */
export const nebulaVert = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
export const nebulaFrag = /* glsl */ `
varying vec2 vUv; uniform vec3 uDeep, uInk, uIndigo, uTeal, uRose; uniform float uSeed;
${NOISE}
void main(){
  vec2 p = vUv * 3.1 + uSeed;
  vec2 w = vec2(fbm(p + 1.7), fbm(p + 9.2));
  float a = fbm(p + 1.8 * w), b = fbm(p * 1.6 - 1.4 * w + 5.1), c = fbm(p * 2.7 + 2.2 * w - 3.3);
  vec3 col = mix(uDeep, uInk, smoothstep(0.1, 0.75, vUv.y * 0.55 + a * 0.5));
  col = mix(col, uIndigo, 0.42 * smoothstep(0.46, 0.82, a));
  col = mix(col, uTeal, 0.26 * smoothstep(0.52, 0.86, b));
  col = mix(col, uRose, 0.3 * smoothstep(0.52, 0.84, c) * smoothstep(0.35, 0.7, w.x));
  col *= 0.8 + 0.34 * smoothstep(0.3, 0.75, c); // dust lanes
  gl_FragColor = vec4(col, 1.0);
}`;
export const backdropFrag = /* glsl */ `
varying vec2 vUv; uniform sampler2D uMap; uniform vec2 uShift; uniform float uAspect, uDim;
${NOISE}
void main(){
  vec2 q = (vUv - 0.5) * vec2(min(uAspect, 1.9), min(1.0, 1.9 / uAspect)) * 0.46 + 0.5 + uShift;
  vec3 col = texture2D(uMap, q).rgb;
  float d = length((vUv - 0.5) * vec2(1.05, 1.15));
  col *= mix(1.0, 0.52, smoothstep(0.32, 0.86, d)) * uDim;
  gl_FragColor = vec4(col + (hash(gl_FragCoord.xy) - 0.5) / 255.0 * 1.5, 1.0); // dither: no bands
}`;

/** Background stars. In flight each one is smeared between where it was and where it is, so near ones streak past. */
export const dustVert = /* glsl */ `
attribute vec3 iPos; attribute vec4 iA; // size, alpha, tint, seed
uniform vec2 uRes; uniform float uDpr, uTime; uniform mat4 uPrevView; uniform float uStreak;
varying vec2 vP; varying float vHalf, vAlpha, vTint, vSize;
void main(){
  vec4 m1 = viewMatrix * vec4(iPos, 1.0);
  vec4 m0 = mix(m1, uPrevView * vec4(iPos, 1.0), uStreak);
  vec4 c1 = projectionMatrix * m1, c0 = projectionMatrix * m0;
  if (-m1.z < 3.0 || -m0.z < 3.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 s1 = c1.xy / c1.w * uRes * 0.5, s0 = c0.xy / c0.w * uRes * 0.5;
  vec2 d = s1 - s0; float len = min(length(d), uRes.y * 0.55);
  vec2 dir = len > 0.5 ? normalize(d) : vec2(1.0, 0.0);
  float size = iA.x * uDpr * mix(1.0, clamp(260.0 / -m1.z, 0.7, 2.4), uStreak);
  vHalf = len * 0.5; vSize = size;
  vec2 local = vec2(position.x * (vHalf + size * 2.0), position.y * size * 2.0);
  vP = local;
  vec2 at = (s0 + s1) * 0.5 + dir * local.x + vec2(-dir.y, dir.x) * local.y;
  gl_Position = vec4(at / (uRes * 0.5), 0.0, 1.0);
  float near = smoothstep(3.0, 30.0, -m1.z);
  vAlpha = iA.y * near * (0.86 + 0.14 * sin(uTime * (0.4 + iA.w) + iA.w * 40.0)) * (size * 2.0 + 5.0) / (size * 2.0 + 5.0 + len * mix(0.35, 0.13, uStreak)) * (1.0 + 0.9 * uStreak);
  vTint = iA.z;
}`;
export const dustFrag = /* glsl */ `
varying vec2 vP; varying float vHalf, vAlpha, vTint, vSize; uniform vec3 uColor;
void main(){
  float d = length(vec2(max(abs(vP.x) - vHalf, 0.0), vP.y)) / vSize;
  float a = exp(-d * d * 2.2) * vAlpha;
  gl_FragColor = vec4(mix(uColor, vec3(1.0, 0.9, 0.78), vTint) * a, 0.0);
}`;

/** Fine chart lines: arcs and meridians, like the plate of a star atlas. */
export const chartVert = /* glsl */ `attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
export const chartFrag = /* glsl */ `varying float vA; uniform vec3 uColor; uniform float uAlpha; void main(){ gl_FragColor = vec4(uColor * vA * uAlpha, 0.0); }`;

/**
 * A prerequisite link. It stops short of both stars, thins towards the concept that depends on it, and carries a
 * small arrowhead there. On a lit route, light runs the way the student is going.
 */
export const linkVert = /* glsl */ `
attribute vec3 iFrom, iTo, iColA, iColB; attribute vec4 iS; attribute float iBow; // lit, alpha, trimFrom, trimTo | how far the middle stands off the line
uniform vec2 uRes; uniform float uDpr;
varying vec2 vQ; varying float vLen, vBow; varying vec3 vCol; varying vec2 vS;
void main(){
  vec3 dirW = normalize(iTo - iFrom);
  vec4 a = viewMatrix * vec4(iFrom + dirW * iS.z, 1.0), b = viewMatrix * vec4(iTo - dirW * iS.w, 1.0);
  float near = -4.0;
  if (a.z > near && b.z > near) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  if (a.z > near) a = mix(b, a, (near - b.z) / (a.z - b.z));
  if (b.z > near) b = mix(a, b, (near - a.z) / (b.z - a.z));
  vec4 ca = projectionMatrix * a, cb = projectionMatrix * b;
  vec2 sa = ca.xy / ca.w * uRes * 0.5, sb = cb.xy / cb.w * uRes * 0.5;
  float len = max(length(sb - sa), 0.001); vec2 dir = (sb - sa) / len;
  vBow = iBow * projectionMatrix[1][1] * uRes.y * 0.5 / max(1.0, -mix(a.z, b.z, 0.5));
  float t = position.x * 0.5 + 0.5, wide = 9.0 * uDpr + abs(vBow);
  vec2 at = mix(sa, sb, t) + vec2(-dir.y, dir.x) * position.y * wide;
  vQ = vec2(t * len, position.y * wide); vLen = len; vS = iS.xy;
  vCol = mix(iColA, iColB, t);
  gl_Position = vec4(at / (uRes * 0.5), 0.0, 1.0);
}`;
export const linkFrag = /* glsl */ `
varying vec2 vQ; varying float vLen, vBow; varying vec3 vCol; varying vec2 vS;
uniform float uDpr, uTime, uFlow; uniform vec3 uRoute;
void main(){
  float t = vQ.x / vLen, lit = vS.x, lean = vBow * 4.0 * (1.0 - 2.0 * t) / vLen;
  // A slack or swinging link is an arc through its two ends; the distance is measured square to it.
  float y = abs(vQ.y - vBow * 4.0 * t * (1.0 - t)) * inversesqrt(1.0 + lean * lean) / uDpr;
  // The arrowhead points the way the line arrives, straight or curved.
  vec2 aim = normalize(vec2(1.0, -4.0 * vBow / vLen)), tip = vec2(vLen - vQ.x, -vQ.y) / uDpr;
  float end = dot(tip, aim), side = abs(tip.x * aim.y - tip.y * aim.x);
  float half_ = mix(mix(1.15, 0.45, t), mix(1.7, 1.0, t), lit);
  float line = 1.0 - smoothstep(half_ - 0.4, half_ + 0.7, y);
  float glow = exp(-y * 0.62) * mix(0.1, 0.46, lit);
  float head = 6.0 + 2.0 * lit;
  float arrow = step(0.0, end) * step(end, head) * (1.0 - smoothstep(-0.4, 0.7, side - end * 0.52));
  float shaft = smoothstep(head - 2.0, head, end);
  float ends = smoothstep(0.0, 14.0, vQ.x / uDpr);
  vec3 col = mix(vCol, uRoute, lit * 0.72);
  float run = 0.0;
  if (lit > 0.02) { float s = fract((vQ.x / uDpr) / 74.0 - uTime * 0.85 * uFlow); s = uFlow > 0.0 ? s : 1.0 - s; run = lit * pow(s, 9.0) * exp(-y * 0.75); }
  float a = (max(line * shaft, arrow) * mix(0.62, 1.0, lit) * mix(0.55, 1.0, max(t, lit)) + glow * shaft) * ends * vS.y;
  gl_FragColor = vec4(col * a + vec3(0.92, 1.0, 0.97) * run * vS.y * 1.5, 0.0);
}`;

/** A concept. Its state is a shape as well as a colour: small bare star, full ring, half ring, or an eclipse. */
export const starVert = /* glsl */ `
attribute vec3 iPos, iColor; attribute vec4 iA, iB; // radius, state, active, alpha | ripple, seed, dotted, minPx
uniform vec2 uRes; uniform float uDpr;
varying vec2 vP; varying float vR; varying vec3 vCol; varying vec4 vA, vB;
void main(){
  vec4 mv = viewMatrix * vec4(iPos, 1.0);
  if (-mv.z < 2.0 || iA.w < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float k = projectionMatrix[1][1] * uRes.y * 0.5 / -mv.z;
  vR = max(iA.x * k, iB.w * uDpr);
  float ext = iB.x > 0.0 && iB.x < 1.0 ? 12.5 : 7.2;
  vP = position.xy * ext; vCol = iColor; vA = iA; vB = iB;
  gl_Position = projectionMatrix * mv;
  gl_Position.xy += position.xy * ext * vR * 2.0 / uRes * gl_Position.w;
}`;
export const starFrag = /* glsl */ `
varying vec2 vP; varying float vR; varying vec3 vCol; varying vec4 vA, vB; uniform float uTime, uDpr;
${NOISE}
float ring(float d, float r, float w){ return 1.0 - smoothstep(w * 0.5, w * 0.5 + 1.4 / vR, abs(d - r)); }
void main(){
  float d = length(vP), px = 1.0 / vR, state = floor(vA.y + 0.5), lit = vA.z;
  float big = smoothstep(15.0, 34.0, vR / uDpr), ang = atan(vP.y, vP.x);
  bool gap = state > 2.5, shaky = state > 1.5 && !gap, known = state > 0.5 && state < 1.5, bare = state < 0.5;
  float twinkle = 1.0 + 0.07 * sin(uTime * (0.5 + vB.y) + vB.y * 50.0);
  float core = bare ? 0.6 : gap ? 1.12 : shaky ? 0.92 : 1.0;
  core = mix(core, gap ? 1.06 : 1.0, big);

  // Halo: tight and restrained. A close star gets a soft corona with slow rays.
  float reach = max(d - core, 0.0);
  float glow = exp(-reach * 1.7) * 0.62 + exp(-reach * 0.62) * 0.13;
  vec2 dir = vP / max(d, 0.001);
  float rays = noise(dir * 2.3 + vec2(vB.y * 9.0, d * 0.4 - uTime * 0.08)) * 0.6 + noise(dir * 6.2 + vec2(d * 0.5 - uTime * 0.05, vB.y * 5.0)) * 0.4;
  glow = mix(glow, exp(-reach * 3.4) * 0.6 + exp(-reach * 1.15) * 0.36 * (0.2 + 1.35 * rays * rays), big);
  glow *= smoothstep(7.2, 3.6, d) * twinkle * (bare ? 0.55 : 1.0) * (1.0 + 0.5 * lit);
  float outside = smoothstep(core - px, core + px, d);
  vec3 add = vCol * glow * mix(1.0, outside, max(big, gap ? 1.0 : 0.0));

  // Understood stars are the bright ones: four fine points.
  if (known || lit > 0.5) {
    vec2 q = abs(vP);
    float spike = exp(-q.y * 7.0) * exp(-q.x * 0.95) + exp(-q.x * 7.0) * exp(-q.y * 0.95);
    add += mix(vCol, vec3(1.0), 0.45) * spike * 0.62 * (1.0 - big) * smoothstep(6.5, 2.0, d) * (known ? 1.0 : lit);
  }

  float disc = 1.0 - smoothstep(core - px, core + px, d);
  vec3 face;
  if (gap) {
    // The lit rim of an eclipse, brighter on one side like the moment before totality.
    float side = 0.62 + 0.38 * smoothstep(-0.9, 1.0, dot(dir, vec2(0.62, 0.78)));
    face = vec3(0.03, 0.02, 0.06) + vCol * (0.05 + 0.07 * fbm(vP * 3.4 + 4.0)) * big;
    add += (vCol * 0.92 + 0.3 * side) * exp(-abs(d - core) * mix(5.2, 17.0, big)) * mix(1.0, side, big);
  } else {
    float z = sqrt(max(0.0, 1.0 - d * d / (core * core)));
    vec3 hot = mix(vCol, vec3(1.0), 0.82 * smoothstep(core, 0.05, d));
    float cells = fbm(vP * 4.6 / max(0.35, 0.45 + z * 0.55) + vec2(uTime * 0.035, vB.y * 20.0));
    vec3 near = vCol * (0.6 + 0.5 * z + (cells - 0.47) * 0.9) + vec3(1.0, 0.98, 0.94) * (0.34 * z * z * z + 0.22 * smoothstep(0.52, 0.72, cells)) + vCol * 0.45 * pow(1.0 - z, 3.0);
    near = mix(near / max(1.0, max(near.r, max(near.g, near.b))), min(near, 1.0), 0.3); // bright, but still its own colour
    face = mix(hot, near, big);
  }
  float a = disc;
  vec3 col = face * disc;

  float w = max(1.35 * uDpr / vR, 0.085 * (1.0 - big) + 0.018 * big), rr = mix(2.0, 1.34, big), mark = 0.0;
  if (known) mark = ring(d, rr, w);
  if (shaky) mark = ring(d, rr, w) * smoothstep(-0.02, 0.05, vP.x);
  add += mix(vCol, vec3(1.0), 0.2) * mark * 0.9;
  if (vB.z > 0.5) add += vec3(0.72, 0.78, 0.95) * ring(d, mix(2.75, 1.52, big), w) * smoothstep(0.25, 0.45, abs(fract(ang / 6.28318 * 16.0) - 0.5) * 2.0 - 0.2) * 0.62;

  // Sights around the star being pointed at or asked about.
  float sight = ring(d, 3.35, w * 0.9) * smoothstep(0.16, 0.24, abs(fract(ang / 1.5708 + 0.5) - 0.5)) + step(3.35, d) * step(d, 4.15) * (1.0 - smoothstep(w * 0.4, w * 0.4 + 1.4 / vR, min(abs(vP.x), abs(vP.y))));
  add += vec3(0.95, 0.97, 1.0) * sight * lit * 0.85 * (1.0 - big);

  float rip = vB.x;
  if (rip > 0.0 && rip < 1.0) {
    float e = 1.0 - pow(1.0 - rip, 3.0), at = core + 10.0 * e;
    add += mix(vCol, vec3(1.0), 0.3) * exp(-abs(d - at) * mix(4.6, 1.7, e)) * pow(1.0 - rip, 1.4) * 0.85;
  }
  gl_FragColor = vec4((col + add) * vA.w, a * vA.w);
}`;

/** A linked concept, in orbit: lit by the star it circles, marked the same way as on the map. */
export const planetVert = /* glsl */ `
attribute vec3 iPos, iColor; attribute vec4 iA; // radius, state, active, alpha
uniform vec2 uRes; uniform float uDpr, uSunR; uniform vec3 uSun;
varying vec2 vP, vSun; varying float vR, vBehind, vSunPx; varying vec3 vCol, vL; varying vec4 vA;
void main(){
  vec4 mv = viewMatrix * vec4(iPos, 1.0), sun = viewMatrix * vec4(uSun, 1.0);
  if (iA.w < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float k = projectionMatrix[1][1] * uRes.y * 0.5 / -mv.z;
  vR = max(iA.x * k, 7.0 * uDpr);
  vP = position.xy * 3.4; vCol = iColor; vA = iA; vL = normalize(sun.xyz - mv.xyz);
  vBehind = step(mv.z, sun.z); vSunPx = uSunR * projectionMatrix[1][1] * uRes.y * 0.5 / -sun.z / vR;
  gl_Position = projectionMatrix * mv;
  vec4 cs = projectionMatrix * sun;
  vSun = (cs.xy / cs.w - gl_Position.xy / gl_Position.w) * uRes * 0.5 / vR;
  gl_Position.xy += position.xy * 3.4 * vR * 2.0 / uRes * gl_Position.w;
}`;
export const planetFrag = /* glsl */ `
varying vec2 vP, vSun; varying float vR, vBehind, vSunPx; varying vec3 vCol, vL; varying vec4 vA; uniform float uDpr, uTime;
${NOISE}
float ring(float d, float r, float w){ return 1.0 - smoothstep(w * 0.5, w * 0.5 + 1.4 / vR, abs(d - r)); }
void main(){
  float d = length(vP), state = floor(vA.y + 0.5);
  float hidden = vBehind * (1.0 - smoothstep(vSunPx - 1.5 / vR, vSunPx + 1.5 / vR, length(vP - vSun)));
  float disc = 1.0 - smoothstep(1.0 - 1.0 / vR, 1.0 + 1.0 / vR, d);
  vec3 n = vec3(vP, sqrt(max(0.0, 1.0 - d * d)));
  float light = smoothstep(-0.18, 0.95, dot(n, vL));
  float bands = 0.82 + 0.3 * fbm(vec2(vP.x * 1.2 + vP.y * 0.35, vP.y * 4.2 - vP.x * 0.4) + vCol.xy * 9.0);
  bool gap = state > 2.5;
  vec3 day = mix(vCol, vec3(1.0), gap ? 0.0 : 0.16) * bands * (gap ? 0.34 : 1.08);
  vec3 face = mix(vec3(0.05, 0.055, 0.14) + vCol * (gap ? 0.1 : 0.3) * bands, day, light);
  float rim = pow(1.0 - n.z, 2.6);
  face += vCol * rim * (0.34 + light * (gap ? 1.1 : 0.5));
  vec3 add = vCol * exp(-max(d - 1.0, 0.0) * 3.4) * 0.34 * (1.0 - disc);
  float w = max(1.3 * uDpr / vR, 0.07), mark = 0.0;
  if (state > 0.5 && state < 1.5) mark = ring(d, 1.52, w);
  if (state > 1.5 && state < 2.5) mark = ring(d, 1.52, w) * smoothstep(-0.02, 0.06, vP.x);
  if (gap) mark = ring(d, 1.04, w) * 0.9;
  add += vCol * mark * 0.95 + vec3(0.95, 0.97, 1.0) * ring(d, 2.2, w) * vA.z * 0.9;
  gl_FragColor = vec4((face * disc + add) * (1.0 - hidden) * vA.w, disc * (1.0 - hidden) * vA.w);
}`;

/** Orbits: prerequisites on a solid path, what builds on this on a dashed one. Drawn in two halves, behind and in front of the star. */
export const orbitVert = /* glsl */ `
attribute vec3 aOut; attribute float aT, aSide; uniform vec3 uSun, uShift; uniform vec2 uRes; uniform float uDpr, uAlpha, uGrow;
varying float vT, vSide, vFront;
void main(){
  vec4 sun = viewMatrix * vec4(uSun + uShift, 1.0);
  vec4 mv = viewMatrix * vec4(uSun + uShift + (position - uSun) * uGrow, 1.0);
  vFront = mv.z - sun.z; vT = aT; vSide = aSide;
  mv.xyz += (viewMatrix * vec4(aOut, 0.0)).xyz * aSide * 1.6 * uDpr * -mv.z / (projectionMatrix[1][1] * uRes.y * 0.5);
  gl_Position = projectionMatrix * mv;
}`;
export const orbitFrag = /* glsl */ `
varying float vT, vSide, vFront; uniform float uAlpha, uDash, uHalf, uReach; uniform vec3 uColor;
void main(){
  if (vFront * uHalf < 0.0) discard;
  float on = uDash > 0.0 ? smoothstep(0.42, 0.56, abs(fract(vT * uDash) - 0.5) * 2.0) : 1.0;
  float line = 1.0 - smoothstep(0.35, 1.0, abs(vSide));
  gl_FragColor = vec4(uColor * uAlpha * on * line * (0.62 + 0.38 * clamp(vFront / uReach, -1.0, 1.0)), 0.0);
}`;
