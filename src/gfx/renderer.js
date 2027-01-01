/** Draws a frame: shadows, sky, land, props, water, dots, then the pixel-art finish. */

import { cameraBasis, frustumPlanes, multiply, orthographic, perspective, viewMatrix } from '../core/math.js';
import { Batch, Dots, Program, Target } from './gl.js';
import { SHADERS } from './shaders.js';

const FOV = 0.86;
const NEAR = 0.4;
const FAR = 9500;
const SHADOW_SIZE = 1536;
const SHADOW_HALF = 62;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This game needs WebGL2. Please update your browser.');
    this.gl = gl;
    this.programs = Object.fromEntries(Object.entries(SHADERS).map(([name, [v, f]]) => [name, new Program(gl, v, f)]));
    this.shadow = new Target(gl, SHADOW_SIZE, SHADOW_SIZE, { color: false });
    this.batches = [];
    this.dots = new Dots(gl);
    this.corner = this.#fullscreen();
    this.lines = 300;
    this.resize();
  }

  /**
   * @returns {Batch} a batch that is drawn every frame. `scenery` turns see-through in front of the
   *   hero. `warp` is above 0 for plants, which then all grow a little differently.
   */
  batch(shape, { scenery = false, warp = 0, ...options } = {}) {
    const batch = new Batch(this.gl, shape, options);
    Object.assign(batch, { scenery, warp });
    this.batches.push(batch);
    return batch;
  }

  /**
   * Gives the land shader its pictures of the country.
   * @param {{roads:{data,width,height}, water:{data,width,height}, bounds:{west,east,north,south}, city:{x,z,radius}}} country
   */
  setCountry({ roads, water, bounds: { west, east, north, south }, city }) {
    const { gl } = this;
    this.pictures ??= [gl.createTexture(), gl.createTexture()];
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    [[gl.TEXTURE2, roads, gl.RG8, gl.RG], [gl.TEXTURE3, water, gl.RGBA8, gl.RGBA]].forEach(([unit, picture, kept, given], i) => {
      gl.activeTexture(unit);
      gl.bindTexture(gl.TEXTURE_2D, this.pictures[i]);
      gl.texImage2D(gl.TEXTURE_2D, 0, kept, picture.width, picture.height, 0, given, gl.UNSIGNED_BYTE, picture.data);
      for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    });
    gl.activeTexture(gl.TEXTURE0);
    this.country = { uRoads: 2, uWater: 3, uCountryAt: [west, north, east - west, south - north], uCity: [city.x, city.z, city.radius] };
  }

  setLines(lines) {
    this.lines = lines;
    this.resize();
  }

  resize() {
    const ratio = window.devicePixelRatio || 1;
    const fullWidth = Math.max(1, Math.round(innerWidth * ratio));
    const fullHeight = Math.max(1, Math.round(innerHeight * ratio));
    const scale = Math.max(1, Math.round(fullHeight / this.lines));
    const width = Math.ceil(fullWidth / scale);
    const height = Math.ceil(fullHeight / scale);
    this.target?.dispose();
    this.target = new Target(this.gl, width, height);
    Object.assign(this.canvas, { width, height });
    this.canvas.style.width = `${(width * scale) / ratio}px`;
    this.canvas.style.height = `${(height * scale) / ratio}px`;
  }

  /** Where a point of the world was on screen in the last frame: 0 to 1 from the top left, or null if behind you. */
  project([x, y, z]) {
    if (!this.seen) return null;
    const { viewProj: m, eye } = this.seen;
    const p = [x - eye[0], y - eye[1], z - eye[2]];
    const row = (i) => m[i] * p[0] + m[i + 4] * p[1] + m[i + 8] * p[2] + m[i + 12];
    const w = row(3);
    return w > 0.1 ? [0.5 + row(0) / w / 2, 0.5 - row(1) / w / 2] : null;
  }

  /**
   * @param {{eye:number[], forward:number[]}} camera
   * @param {object} sky uniforms from `skyAt`
   * @param {{terrain, focus:number[], feet:number[], lamps:object[], time:number, mist:number, seeThrough:boolean, effects:object}} scene
   */
  draw(camera, sky, scene) {
    const { gl, programs, target } = this;
    const aspect = target.width / target.height;
    const basis = cameraBasis(camera.forward);
    const viewProj = multiply(perspective(FOV, aspect, NEAR, FAR), viewMatrix(basis));
    this.seen = { viewProj, eye: camera.eye };
    const toFocus = scene.focus.map((v, i) => v - camera.eye[i]);
    const sunBasis = cameraBasis(sky.uSunDir.map((v) => -v));
    const sunProj = multiply(orthographic(SHADOW_HALF, 220), viewMatrix(sunBasis, this.#snapped(toFocus, camera.eye, sunBasis)));
    const frame = {
      ...sky, ...this.country, uViewProj: viewProj, uSunProj: sunProj, uEye: camera.eye, uTime: scene.time, uMist: scene.mist,
      uFeet: [...scene.feet, 0], uShadow: 0, uLines: target.height / (2 * Math.tan(FOV / 2)),
      ...this.#lampUniforms(scene.lamps, camera.eye),
    };

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    this.shadow.begin();
    gl.clear(gl.DEPTH_BUFFER_BIT);
    programs.shadow.use(frame);
    for (const batch of this.batches) {
      if (!batch.castsShadow || !batch.count) continue;
      programs.shadow.use({ uWarp: batch.warp });
      batch.draw();
    }

    target.begin();
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.shadow.depth);
    programs.prop.use(frame, { uHero: toFocus });
    for (const batch of this.batches) {
      if (!batch.count) continue;
      programs.prop.use({ uSeeThrough: batch.scenery && scene.seeThrough ? 1 : 0, uWarp: batch.warp });
      batch.draw();
    }
    scene.terrain.draw(programs.terrain.use(frame), camera.eye, frustumPlanes(viewProj));
    gl.disable(gl.CULL_FACE);
    programs.water.use(frame);
    this.#drawCorner();
    programs.dots.use(frame);
    this.dots.draw();
    const tall = Math.tan(FOV / 2);
    gl.depthFunc(gl.LEQUAL);
    programs.sky.use(frame, {
      uRight: basis.right.map((v) => v * tall * aspect), uUp: basis.up.map((v) => v * tall), uForward: camera.forward,
    });
    this.#drawCorner();
    gl.depthFunc(gl.LESS);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, target.width, target.height);
    gl.disable(gl.DEPTH_TEST);
    gl.bindTexture(gl.TEXTURE_2D, target.color);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, target.depth);
    programs.post.use({
      uColor: 0, uDepth: 1, uSize: [target.width, target.height], uRange: [NEAR, FAR], uTime: scene.time, ...scene.effects,
    });
    this.#drawCorner();
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
  }

  /** Moves the shadow camera in whole texels, so that shadow edges don't crawl. */
  #snapped(toFocus, eye, { right, up }) {
    const texel = (SHADOW_HALF * 2) / SHADOW_SIZE;
    const out = [...toFocus];
    for (const axis of [right, up]) {
      const along = axis[0] * (eye[0] + out[0]) + axis[1] * (eye[1] + out[1]) + axis[2] * (eye[2] + out[2]);
      const shift = Math.round(along / texel) * texel - along;
      for (let i = 0; i < 3; i++) out[i] += axis[i] * shift;
    }
    return out;
  }

  #lampUniforms(lamps, eye) {
    const places = new Float32Array(32);
    const colors = new Float32Array(24);
    const gap = (l) => Math.hypot(l.x - eye[0], l.y - eye[1], l.z - eye[2]);
    [...lamps].sort((a, b) => gap(a) - gap(b)).slice(0, 8).forEach((lamp, i) => {
      places.set([lamp.x - eye[0], lamp.y - eye[1], lamp.z - eye[2], lamp.reach], i * 4);
      colors.set(lamp.color, i * 3);
    });
    return { uLamps: places, uLampColors: colors };
  }

  #fullscreen() {
    const { gl } = this;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    return vao;
  }

  #drawCorner() {
    this.gl.bindVertexArray(this.corner);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 6);
  }
}
