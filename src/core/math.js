export const TAU = Math.PI * 2;
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const lerp = (a, b, t) => a + (b - a) * t;

export function smoothstep(from, to, v) {
  const t = clamp((v - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Moves `a` toward `b` at a rate that does not depend on frame time. */
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));

/** Like `damp`, but takes the short way round for angles. */
export function dampAngle(a, b, rate, dt) {
  return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * (1 - Math.exp(-rate * dt));
}

/** Vectors as [x, y, z]. */
export const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function unit3(v) {
  const length = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
}

export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---- 4x4 matrices, column-major, for cameras

export function perspective(fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY / 2);
  const d = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * d, -1, 0, 0, 2 * far * near * d, 0]);
}

export function orthographic(half, depth) {
  return new Float32Array([1 / half, 0, 0, 0, 0, 1 / half, 0, 0, 0, 0, -1 / depth, 0, 0, 0, 0, 1]);
}

/** Right, up and back directions of a camera that looks along `forward`. */
export function cameraBasis(forward) {
  const [x, y, z] = forward;
  const flat = Math.hypot(x, z) || 1;
  const right = [-z / flat, 0, x / flat];
  const up = [-right[2] * y, right[2] * x - right[0] * z, right[0] * y];
  return { right, up, back: [-x, -y, -z] };
}

/** View matrix for a camera at the origin, shifted by `offset`. */
export function viewMatrix({ right, up, back }, offset = [0, 0, 0]) {
  const along = (axis) => -(axis[0] * offset[0] + axis[1] * offset[1] + axis[2] * offset[2]);
  return new Float32Array([
    right[0], up[0], back[0], 0, right[1], up[1], back[1], 0, right[2], up[2], back[2], 0,
    along(right), along(up), along(back), 1,
  ]);
}

export function multiply(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3];
    }
  }
  return out;
}

/** The six planes of a view-projection matrix, for culling. */
export function frustumPlanes(m) {
  const planes = [];
  for (let axis = 0; axis < 3; axis++) {
    for (const sign of [1, -1]) {
      const p = [0, 1, 2, 3].map((c) => m[c * 4 + 3] + sign * m[c * 4 + axis]);
      const length = Math.hypot(p[0], p[1], p[2]);
      planes.push(p.map((v) => v / length));
    }
  }
  return planes;
}

// ---- 3x4 matrices, row-major, for placing models

/** A model at a point, turned by `yaw`. Models face +z. */
export function placed(x, y, z, yaw = 0, size = 1, tall = size) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [c * size, 0, s * size, x, 0, tall, 0, y, -s * size, 0, c * size, z];
}

/** A part hung on `parent` at a point, swung by `pitch` and tilted by `roll`. */
export function jointed(parent, x, y, z, pitch = 0, roll = 0) {
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  const local = [cr, -sr * cp, sr * sp, x, sr, cr * cp, -cr * sp, y, 0, sp, cp, z];
  const out = new Array(12);
  for (let r = 0; r < 3; r++) {
    const [a, b, c, d] = [parent[r * 4], parent[r * 4 + 1], parent[r * 4 + 2], parent[r * 4 + 3]];
    for (let k = 0; k < 4; k++) out[r * 4 + k] = a * local[k] + b * local[4 + k] + c * local[8 + k] + (k === 3 ? d : 0);
  }
  return out;
}

/**
 * A long course drawn by hand: how far east it lies at each `z`, through the `[z, x]` corners,
 * with the corners rounded off. Worked out once, since the land asks for it all the time.
 * `more` adds to it. Returns `x(z)`.
 */
export function course(corners, more) {
  const [north, step] = [corners[0][0], 4];
  const count = Math.ceil((corners[corners.length - 1][0] - north) / step) + 1;
  let line = new Float32Array(count);
  for (let i = 0, k = 0; i < count; i++) {
    const z = north + i * step;
    while (k < corners.length - 2 && z > corners[k + 1][0]) k++;
    const [[za, a], [zb, b]] = [corners[k], corners[k + 1]];
    line[i] = lerp(a, b, clamp((z - za) / (zb - za), 0, 1));
  }
  for (let pass = 0; pass < 2; pass++) {
    const sums = new Float64Array(count + 1);
    for (let i = 0; i < count; i++) sums[i + 1] = sums[i] + line[i];
    line = line.map((_, i) => {
      const reach = Math.min(70, i, count - 1 - i);
      return (sums[i + reach + 1] - sums[i - reach]) / (2 * reach + 1);
    });
  }
  line = line.map((x, i) => x + more(north + i * step));
  return (z) => {
    const at = clamp((z - north) / step, 0, count - 2);
    const i = Math.floor(at);
    return line[i] + (line[i + 1] - line[i]) * (at - i);
  };
}
