/** A thin layer over WebGL2: programs, instanced batches and render targets. */

const SETTERS = {
  0x1406: (gl, at, v) => gl.uniform1f(at, v),
  0x8b50: (gl, at, v) => gl.uniform2fv(at, v),
  0x8b51: (gl, at, v) => gl.uniform3fv(at, v),
  0x8b52: (gl, at, v) => gl.uniform4fv(at, v),
  0x8b5c: (gl, at, v) => gl.uniformMatrix4fv(at, false, v),
  0x8b5e: (gl, at, v) => gl.uniform1i(at, v),
  0x8b62: (gl, at, v) => gl.uniform1i(at, v),
};

export class Program {
  constructor(gl, vertex, fragment) {
    this.gl = gl;
    this.handle = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source.trim());
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(this.handle, shader);
    }
    gl.linkProgram(this.handle);
    if (!gl.getProgramParameter(this.handle, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(this.handle));
    this.uniforms = new Map();
    for (let i = 0; i < gl.getProgramParameter(this.handle, gl.ACTIVE_UNIFORMS); i++) {
      const { name, type } = gl.getActiveUniform(this.handle, i);
      this.uniforms.set(name.replace('[0]', ''), { at: gl.getUniformLocation(this.handle, name), set: SETTERS[type] });
    }
  }

  /** Makes this the active program and sets every value it knows. */
  use(...groups) {
    this.gl.useProgram(this.handle);
    for (const values of groups) {
      for (const name in values) {
        const uniform = this.uniforms.get(name);
        if (uniform) uniform.set(this.gl, uniform.at, values[name]);
      }
    }
    return this;
  }
}

const INSTANCE_FLOATS = 16;

/** Many copies of one shape, drawn in one call. */
export class Batch {
  constructor(gl, shape, { castsShadow = true } = {}) {
    this.gl = gl;
    this.castsShadow = castsShadow;
    this.vertices = shape.data.length / 11;
    this.data = new Float32Array(INSTANCE_FLOATS * 16);
    this.count = 0;
    this.dirty = true;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shape.data), gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 2, 36]].forEach(([at, size, offset]) => {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, 44, offset);
    });
    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(4 + i);
      gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 64, i * 16);
      gl.vertexAttribDivisor(4 + i, 1);
    }
    gl.bindVertexArray(null);
  }

  clear() {
    this.count = 0;
    this.dirty = true;
  }

  /** @param {number[]} matrix 3x4, from `placed` or `jointed` */
  add(matrix, r = 1, g = 1, b = 1, alpha = 1) {
    const at = this.#room(1);
    this.data.set(matrix, at);
    this.data[at + 12] = r;
    this.data[at + 13] = g;
    this.data[at + 14] = b;
    this.data[at + 15] = alpha;
    this.count++;
    this.dirty = true;
  }

  /** Many copies at once, already packed: 12 numbers of matrix and 4 of tint each. */
  addAll(packed) {
    const at = this.#room(packed.length / INSTANCE_FLOATS);
    this.data.set(packed, at);
    this.count += packed.length / INSTANCE_FLOATS;
    this.dirty = true;
  }

  /** Makes room for more copies. Returns where they go. */
  #room(many) {
    const at = this.count * INSTANCE_FLOATS;
    const needed = at + many * INSTANCE_FLOATS;
    if (needed > this.data.length) {
      const bigger = new Float32Array(Math.max(needed, this.data.length * 2));
      bigger.set(this.data);
      this.data = bigger;
    }
    return at;
  }

  draw() {
    const { gl } = this;
    if (!this.count) return;
    if (this.dirty) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, this.count * INSTANCE_FLOATS), gl.DYNAMIC_DRAW);
      this.dirty = false;
    }
    gl.bindVertexArray(this.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, this.vertices, this.count);
  }
}

/** Square dots that always face the camera: moths, sparks, smoke. */
export class Dots {
  constructor(gl, capacity = 2048) {
    this.gl = gl;
    this.data = new Float32Array(capacity * 8);
    this.capacity = capacity;
    this.count = 0;
    this.vao = gl.createVertexArray();
    this.buffer = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
    gl.bindVertexArray(null);
  }

  clear() {
    this.count = 0;
  }

  add(x, y, z, size, r, g, b, alpha = 1) {
    if (this.count < this.capacity) this.data.set([x, y, z, size, r, g, b, alpha], this.count++ * 8);
  }

  draw() {
    const { gl } = this;
    if (!this.count) return;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, this.count * 8));
    gl.drawArrays(gl.POINTS, 0, this.count);
  }
}

function makeTexture(gl, width, height, internal, format, type, filter) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, internal, width, height, 0, format, type, null);
  for (const [key, value] of [
    [gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ]) gl.texParameteri(gl.TEXTURE_2D, key, value);
  return texture;
}

/** Something to draw into, with a readable depth texture. */
export class Target {
  constructor(gl, width, height, { color = true } = {}) {
    Object.assign(this, { gl, width, height });
    this.frame = gl.createFramebuffer();
    this.depth = makeTexture(gl, width, height, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST);
    if (color) this.color = makeTexture(gl, width, height, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.depth, 0);
    if (color) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.color, 0);
    else {
      gl.drawBuffers([gl.NONE]);
      gl.bindTexture(gl.TEXTURE_2D, this.depth);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  begin() {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this.frame);
    this.gl.viewport(0, 0, this.width, this.height);
  }

  dispose() {
    this.gl.deleteFramebuffer(this.frame);
    this.gl.deleteTexture(this.depth);
    if (this.color) this.gl.deleteTexture(this.color);
  }
}
