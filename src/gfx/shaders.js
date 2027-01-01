/** All GLSL. Where roads, rivers and fields are, the shaders read from two pictures: see `Renderer.setCountry`. */

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
uniform mat4 uViewProj, uSunProj;
uniform vec3 uEye, uSunDir, uSunColor, uSky, uBounce, uFogColor, uFogSun;
uniform float uTime, uFog, uMist, uGlow;
`;

const NOISE = `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
`;

const COUNTRY = `
uniform sampler2D uRoads; // all roads seen from above: distance to the middle, half width
uniform sampler2D uWater; // all rivers and fields seen from above: see paintWater in rivers.js
uniform vec4 uCountryAt; // west and north edge, width and height in metres
uniform vec3 uCity; // middle and radius
vec2 roadAt(vec2 p) { return texture(uRoads, (p - uCountryAt.xy) / uCountryAt.zw).rg * vec2(12, 4); }
vec4 waterAt(vec2 p) { return texture(uWater, (p - uCountryAt.xy) / uCountryAt.zw); }
/** Distance to the middle of the closest river, as if all were as wide as the Sill. */
float riverGap(vec4 water) { return water.r * 60.; }
`;

const LIGHT = `
uniform sampler2DShadow uShadow;
uniform float uNight;
uniform vec4 uLamps[8];
uniform vec3 uLampColors[8];
vec3 lit(vec3 albedo, vec3 n, vec3 rel, float glow) {
  albedo = pow(albedo, vec3(2.2));
  float facing = max(dot(n, uSunDir), 0.);
  float shade = 1.;
  vec4 s = uSunProj * vec4(rel + n * .12, 1);
  vec3 c = s.xyz * .5 + .5;
  float edge = max(abs(s.x), abs(s.y));
  if (edge < .98) shade = mix(texture(uShadow, vec3(c.xy, c.z - .0012)), 1., smoothstep(.8, .98, edge));
  shade = max(shade, uNight * .5); // moonlight finds its way through leaves, or woods would be black
  vec3 light = uSunColor * facing * shade + mix(uBounce, uSky, n.y * .5 + .5);
  for (int i = 0; i < 8; i++) {
    vec3 to = uLamps[i].xyz - rel;
    float d = length(to);
    light += uLampColors[i] * max(0., 1. - d / max(uLamps[i].w, .01)) * (.35 + .65 * max(0., dot(n, to / max(d, .01))));
  }
  return albedo * light + albedo * glow * (glow > 1. ? 1.6 : uGlow);
}
vec3 fogged(vec3 color, vec3 rel) {
  float d = length(rel);
  vec3 dir = rel / max(d, .001);
  float amount = 1. - exp(-d * uFog) * exp(-max(d - 6., 0.) * uMist);
  vec3 fog = mix(uFogColor, uFogSun, pow(max(dot(dir, uSunDir), 0.), 5.) * .7);
  return mix(color, fog, amount);
}
vec3 encode(vec3 c) { return pow(clamp(c / (1. + c * .18), 0., 1.), vec3(1. / 2.2)); }
`;

const PROP_VERTEX = `
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in vec2 aExtra;
layout(location = 4) in vec4 iX;
layout(location = 5) in vec4 iY;
layout(location = 6) in vec4 iZ;
layout(location = 7) in vec4 iTint;
uniform vec4 uFeet;
uniform float uWarp; // above 0 only for plants: no two of them grow alike. Small plants have a larger value
/** Bends, twists and bulges a plant, by chance but always the same way on the same spot. */
vec3 grownAskew(vec3 w, out float twist) {
  vec2 root = vec2(iX.w, iZ.w);
  float up = max(w.y - iY.w, 0.) * uWarp;
  vec4 own = vec4(hash(root), hash(root + 31.7), hash(root + 57.1), hash(root + 83.9)) - .5;
  float crown = smoothstep(1., 4., up);
  twist = own.x * up * .2;
  vec2 r = w.xz - root;
  r = vec2(r.x * cos(twist) + r.y * sin(twist), r.y * cos(twist) - r.x * sin(twist));
  r *= 1. + own.yz * .45 * crown;
  r += own.zw * up * min(up, 8.) * .02 / uWarp;
  r += sin(up * vec2(.9, 1.1) + own.wx * 30.) * own.yw * min(up, 2.) * .3 / uWarp;
  vec3 bulge = sin(vec3(r.y, up, r.x) * vec3(1.5, 1.2, 1.7) + own.xyz * 40.) * crown * .24 / uWarp;
  return vec3(root.x + r.x, w.y, root.y + r.y) + bulge;
}
vec3 worldPosition(out float twist) {
  vec4 p = vec4(aPosition, 1);
  vec3 w = vec3(dot(iX, p), dot(iY, p), dot(iZ, p));
  twist = 0.;
  if (uWarp > 0.) w = grownAskew(w, twist);
  float sway = max(aExtra.x, 0.);
  float gust = sin(uTime * 1.3 + w.x * .11 + w.z * .07) + .5 * sin(uTime * 2.9 + w.x * .5);
  w.xz += vec2(.09, .05) * sway * gust;
  vec2 away = w.xz - uFeet.xz;
  float near = max(0., 1. - length(away) / .9) * step(1.5, sway) * step(abs(w.y - uFeet.y), 1.2);
  w.xz += normalize(away + .001) * near * .35;
  return w;
}
`;

export const SHADERS = {
  prop: [`${HEAD}${NOISE}${PROP_VERTEX}
out vec3 vRel, vNormal, vColor; out vec2 vExtra; out float vAlpha; flat out float vBlade; out float vLeaf;
void main() {
  vBlade = aExtra.x; // flat: takes the value of each triangle's last corner, the tip of a blade
  float twist;
  vRel = worldPosition(twist) - uEye;
  vec3 n = vec3(dot(iX.xyz, aNormal), dot(iY.xyz, aNormal), dot(iZ.xyz, aNormal));
  vNormal = vec3(n.x * cos(twist) + n.z * sin(twist), n.y, n.z * cos(twist) - n.x * sin(twist));
  // Bark and fruit keep their own colour and only take the brightness of the tint.
  vColor = aColor * (aExtra.y < 0. ? vec3(min(dot(iTint.rgb, vec3(.72)), 1.05)) : iTint.rgb);
  vExtra = vec2(aExtra.x, max(aExtra.y, 0.)); vAlpha = iTint.a;
  vLeaf = uWarp > 0. && aExtra.y >= 0. ? 1. : 0.;
  gl_Position = uViewProj * vec4(vRel, 1);
}`, `${HEAD}${NOISE}${LIGHT}
in vec3 vRel, vNormal, vColor; in vec2 vExtra; in float vAlpha; flat in float vBlade; in float vLeaf; out vec4 color;
uniform vec3 uHero;
uniform float uSeeThrough;
uniform float uWarp;
/** True where scenery stands between the camera and the hero, or plants right before the camera. */
bool inTheWay() {
  float along = dot(vRel, uHero) / dot(uHero, uHero);
  return uSeeThrough > .5 && ((along < .94 && length(vRel - uHero * along) < 1.5) || (uWarp > 0. && length(vRel) < 3.6));
}
void main() {
  if (uSeeThrough > .5 && uWarp > 0. && length(vRel) < 1.8) discard;
  if (inTheWay() && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y) * 2., 4.) > .5) discard;
  if (vAlpha < .99 && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y) * 2., 4.) / 4. >= vAlpha) discard;
  vec3 albedo = vColor;
  // Grass is lit like the ground under it and gets no outline, or it turns into black specks.
  bool grass = vBlade > 1.5;
  if (vExtra.x < -.5) {
    vec3 w = vRel + uEye;
    float fall = noise(vec2((w.z + w.x) * 2.2, w.y * .5 + uTime * 5.)) + .5 * noise(vec2((w.z + w.x) * 5., w.y + uTime * 9.));
    albedo = mix(vec3(.42, .66, .74), vec3(.95, .98, 1.), step(.72, fall));
  }
  vec3 c = lit(albedo, grass ? vec3(0, 1, 0) : normalize(vNormal), vRel, vExtra.y);
  c += pow(albedo, vec3(2.2)) * uSunColor * vec3(.30, .32, .16) * vLeaf; // light that falls through leaves
  color = vec4(encode(fogged(c, vRel)), grass ? .5 : 1.);
}`],

  shadow: [`${HEAD}${NOISE}${PROP_VERTEX}
void main() { float twist; gl_Position = uSunProj * vec4(worldPosition(twist) - uEye, 1); }`, `${HEAD}
void main() {}`],

  terrain: [`${HEAD}
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec4 aBiome;
uniform vec3 uOrigin;
out vec3 vRel; out vec4 vBiome;
void main() { vRel = aPosition + (uOrigin - uEye); vBiome = aBiome; gl_Position = uViewProj * vec4(vRel, 1); }`,
  `${HEAD}${NOISE}${COUNTRY}${LIGHT}
in vec3 vRel; in vec4 vBiome; out vec4 color;
void main() {
  vec3 w = vRel + uEye;
  vec3 n = normalize(cross(dFdx(vRel), dFdy(vRel)));
  if (n.y < 0.) n = -n;
  float far = length(vRel);
  float cell = .34 * exp2(floor(log2(max(far / 34., 1.))));
  vec2 p = (floor(w.xz / cell) + .5) * cell;
  float grain = hash(floor(w.xz / cell) + 7.);
  float patches = noise(p / 23.) * .6 + noise(p / 6.) * .4;
  float woods = vBiome.x, wild = vBiome.y, gloom = vBiome.z, wet = vBiome.w;
  float rough = grain - .5;
  float mix1 = smoothstep(.3, .7, patches + rough * .35);
  vec3 meadow = mix(vec3(.42, .57, .27), vec3(.63, .68, .31), mix1);
  vec3 moor = mix(vec3(.33, .48, .28), vec3(.53, .57, .29), mix1);
  moor = mix(moor, mix(vec3(.50, .36, .47), vec3(.63, .46, .55), grain), smoothstep(.62, .7, noise(p / 47. + 9.) + rough * .14) * .75);
  vec3 a = mix(meadow, moor, smoothstep(.2, .7, wild + rough * .3));
  a = mix(a, vec3(.74, .69, .38), smoothstep(.6, .74, noise(p / 71. + 31.) + rough * .16) * .6 * (1. - woods));
  vec3 litter = mix(vec3(.30, .37, .21), vec3(.47, .36, .22), smoothstep(.35, .7, patches + rough * .5));
  vec3 moss = mix(vec3(.17, .28, .18), vec3(.28, .36, .17), smoothstep(.4, .62, patches + rough * .5));
  a = mix(a, litter, smoothstep(.2, .55, woods + rough * .3));
  a = mix(a, moss, smoothstep(.6, .9, woods + rough * .25));
  // In a bog, green humps carry you and dark peat doesn't. Mire in src/systems/mire.js has the same heights.
  vec3 peat = mix(vec3(.17, .14, .11), vec3(.36, .43, .21), smoothstep(.15, .5, w.y + rough * .16));
  a = mix(a, peat, smoothstep(.15, .5, wet + rough * .25));
  a = mix(a, vec3(.17, .20, .22), gloom * .8);
  vec3 rock = mix(vec3(.42, .40, .44), vec3(.56, .53, .53), grain * .5 + patches * .5);
  rock *= .9 + .2 * step(.5, fract(w.y * .45 + patches * 1.4)); // layers
  a = mix(a, rock, 1. - smoothstep(.72, .84, n.y + rough * .08));
  a = mix(a, rock * .92, smoothstep(200., 330., w.y + patches * 60.));
  a = mix(a, vec3(.90, .93, .98), smoothstep(470., 560., w.y + patches * 120. + n.y * 90.) * smoothstep(.35, .6, n.y));
  if (w.y < 2.4) a = mix(a, mix(vec3(.74, .67, .47), vec3(.83, .76, .55), grain), (1. - smoothstep(1.3, 2.3, w.y + grain * .5)) * (1. - smoothstep(.05, .2, wet)));
  if (w.y < -.1) a = mix(a, mix(vec3(.25, .42, .42), vec3(.13, .13, .10), smoothstep(.1, .3, wet)), 1. - smoothstep(-2., -.1, w.y - wet * 1.4));
  vec4 water = waterAt(p);
  // Fields: bare earth, and ripe wheat on some
  a = mix(a, mix(vec3(.43, .33, .23), vec3(.55, .43, .30), grain * .7 + patches * .3), smoothstep(.2, .34, water.a));
  a = mix(a, mix(vec3(.78, .63, .30), vec3(.88, .74, .38), grain * .6 + patches * .4), smoothstep(.72, .84, water.a));
  float inCity = 1. - smoothstep(uCity.z - 6., uCity.z - 1., length(w.xz - uCity.xy) + rough * 3.);
  vec2 city = w.xz - uCity.xy;
  float paved = max(1. - smoothstep(75., 80., length(city) + rough * 3.), 1. - smoothstep(11., 14., (city.y > 0. ? min(abs(city.x), abs(city.y)) : abs(city.y)) + rough * 3.));
  inCity *= paved; // see isPaved in city.js
  if (inCity > 0.) { // cobbles between the houses
    vec2 stone = floor(p / .9 + vec2(floor(p.y / .9) * .5, 0));
    a = mix(a, mix(vec3(.50, .48, .46), vec3(.66, .63, .58), hash(stone) * .75 + grain * .25), inCity);
  }
  vec2 road = roadAt(p);
  float worn = 1. - smoothstep(road.y - .35, road.y + .35, road.x + rough * .9);
  // Carts leave two ruts with grass between them. Footpaths are patchy.
  if (road.y > 2. && inCity < .5) worn *= 1. - .75 * (1. - smoothstep(.35, .75, road.x + rough * .5));
  else if (road.y < 2.) worn *= smoothstep(.12, .34, patches + rough * .3);
  a = mix(a, mix(vec3(.60, .49, .34), vec3(.72, .61, .43), grain), worn);
  // From afar the land is too coarse for a stream.
  if (far > 150. && riverGap(waterAt(w.xz)) < (far > 500. ? 13. : 10.) && w.y < 9.) a = vec3(.36, .55, .62);
  color = vec4(encode(fogged(lit(a, n, vRel, 0.), vRel)), 1);
}`],

  water: [`${HEAD}
layout(location = 0) in vec2 aCorner;
out vec3 vRel;
void main() { vRel = vec3(aCorner.x * 9000., -uEye.y, aCorner.y * 9000.); gl_Position = uViewProj * vec4(vRel, 1); }`,
  `${HEAD}${NOISE}${COUNTRY}${LIGHT}
in vec3 vRel; out vec4 color;
void main() {
  vec3 w = vRel + uEye;
  float far = length(vRel);
  float cell = .3 * exp2(floor(log2(max(far / 30., 1.))));
  vec2 p = floor(w.xz / cell) * cell;
  vec4 water = waterAt(p);
  float gap = riverGap(water);
  bool pool = gap > 56.; // standing water in a bog
  vec2 along = water.gb * 2. - 1.;
  vec2 flow = gap < 30. ? -along * uTime * 1.6 : vec2(uTime * .5, uTime * .2);
  // Ripples are drawn out along the current.
  vec2 drift = gap < 30. ? vec2(dot(p + flow, vec2(along.y, -along.x)), dot(p + flow, along) * .4) : (p + flow) * vec2(1, .4);
  float ripple = noise(drift * .9) * .6 + noise((p - flow * .6) * .8) * .4;
  vec3 a = mix(vec3(.16, .36, .44), vec3(.30, .53, .58), ripple);
  if (pool) a = mix(vec3(.15, .17, .13), vec3(.27, .31, .22), ripple);
  a = mix(a, vec3(.85, .93, .95), step(.72, ripple) * (pool ? .12 : .55));
  if (gap > 9.4 && gap < 15.) a = mix(a, vec3(.9, .95, .95), step(.45, noise((p + flow) * 1.4)) * .7);
  vec3 dir = vRel / far;
  vec3 mirror = reflect(dir, normalize(vec3((ripple - .5) * .3, 1, (ripple - .5) * .2)));
  float glint = pow(max(dot(mirror, uSunDir), 0.), 60.);
  vec3 c = lit(a, vec3(0, 1, 0), vRel, 0.) + uSunColor * glint * .8;
  c = mix(c, uFogColor, pow(1. - abs(dir.y), 4.) * .45);
  color = vec4(encode(fogged(c, vRel)), 1);
}`],

  dots: [`${HEAD}
layout(location = 0) in vec4 aPlace;
layout(location = 1) in vec4 aColor;
uniform float uLines;
out vec4 vColor; out float vFar;
void main() {
  vec3 rel = aPlace.xyz - uEye;
  gl_Position = uViewProj * vec4(rel, 1);
  gl_PointSize = clamp(aPlace.w * uLines / max(gl_Position.w, .2), 1., 40.);
  vColor = aColor; vFar = length(rel);
  gl_PointSize *= smoothstep(1., 4., vFar);
}`, `${HEAD}
in vec4 vColor; in float vFar; out vec4 color;
void main() {
  if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y) * 2., 4.) / 4. >= vColor.a) discard;
  color = vec4(mix(vColor.rgb, pow(uFogColor, vec3(.4545)), 1. - exp(-vFar * (uFog + uMist * .4))), 1);
}`],

  sky: [`${HEAD}
layout(location = 0) in vec2 aCorner;
uniform vec3 uRight, uUp, uForward;
out vec3 vDir;
void main() { vDir = uForward + uRight * aCorner.x + uUp * aCorner.y; gl_Position = vec4(aCorner, .99999, 1); }`,
  `${HEAD}${NOISE}${LIGHT}
uniform vec3 uZenith;
in vec3 vDir; out vec4 color;
void main() {
  vec3 d = normalize(vDir);
  vec3 horizon = mix(uFogColor, uFogSun, pow(max(dot(d, uSunDir), 0.), 5.) * .7);
  vec3 c = mix(horizon, uZenith, smoothstep(-.02, .5, d.y));
  vec2 star = floor(vec2(atan(d.x, d.z) * 90., d.y * 130.));
  c += vec3(.9, .95, 1.) * step(.994, hash(star)) * uNight * smoothstep(.02, .3, d.y) * (.5 + .5 * sin(uTime * 2. + hash(star + 3.) * 40.));
  float disc = dot(d, uSunDir);
  c += uSunColor * (smoothstep(.9985, .999, disc) * 2. + pow(max(disc, 0.), 90.) * .25);
  if (d.y > .02) {
    vec2 p = floor((d.xz / (d.y + .16) * 2.6 + uTime * .006) * 26.) / 26.;
    float cloud = noise(p) * .55 + noise(p * 2.3) * .3 + noise(p * 5.) * .15;
    c = mix(c, mix(horizon * 1.15, uSunColor * .28 + uSky * .7, .6), smoothstep(.52, .62, cloud) * .75 * smoothstep(.02, .16, d.y));
  }
  color = vec4(encode(mix(c, uFogColor, clamp(uMist * 30., 0., 1.))), 1);
}`],

  post: [`#version 300 es
layout(location = 0) in vec2 aCorner;
out vec2 vAt;
void main() { vAt = aCorner * .5 + .5; gl_Position = vec4(aCorner, 0, 1); }`, `#version 300 es
precision highp float;
uniform sampler2D uColor, uDepth;
uniform vec2 uSize, uRange;
uniform float uHidden, uDread, uHurt, uTired, uHungry, uShade, uTime;
in vec2 vAt; out vec4 color;
float far(vec2 at) { float d = texture(uDepth, at).x * 2. - 1.; return 2. * uRange.x * uRange.y / (uRange.y + uRange.x - d * (uRange.y - uRange.x)); }
void main() {
  vec2 px = 1. / uSize;
  vec4 drawn = texture(uColor, vAt);
  vec3 c = drawn.rgb;
  float here = far(vAt);
  float gap = max(max(far(vAt + vec2(px.x, 0)), far(vAt - vec2(px.x, 0))), max(far(vAt + vec2(0, px.y)), far(vAt - vec2(0, px.y)))) - here;
  float outline = smoothstep(.05, .14, gap / here) * (1. - smoothstep(50., 130., here)) * step(.9, drawn.a);
  c *= 1. - .42 * outline;
  float grey = dot(c, vec3(.3, .55, .15));
  c = mix(c, mix(vec3(grey), vec3(.55, .62, .95) * (grey * 1.15 + .05), .75), uHidden * .85);
  vec2 q = vAt - .5;
  float rim = dot(q, q);
  c *= 1. - rim * (.55 + uHidden * .8 + uDread * 1.5);
  c = mix(c, c * vec3(.62, .70, .78), uDread * .6);
  c = mix(c, vec3(.75, .16, .12), uHurt * smoothstep(.05, .5, rim));
  c = mix(c, vec3(.10, .62, .36) * (.5 + grey * .6), sqrt(uHungry) * .75 * (1. - smoothstep(0., .22 + .3 * uHungry, vAt.y))); // deeper than grass
  c = mix(c, vec3(.30, .48, .88), uTired * .5 * smoothstep(.08, .5, rim));
  c *= uShade;
  ivec2 i = ivec2(gl_FragCoord.xy) & 3;
  float bayer[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
  c = floor(c * 26. + (bayer[i.y * 4 + i.x] + .5) / 16.) / 26.;
  color = vec4(c, 1);
}`],
};
