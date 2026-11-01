import * as THREE from "../vendor/three.module.js";
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0, a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    return t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t, ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export function sweep(path, rx, rz, opts = {}) {
  const seg = opts.seg ?? 20, rings = opts.rings ?? 18, capA = opts.capStart ?? 0.9, capB = opts.capEnd ?? 0.9, capRings = 5, tile = opts.tile ?? 0.22, curve = new THREE.CatmullRomCurve3(path.map((p) => V(...p)), false, "centripetal"), radiusAt = (arr, t) => {
    const n = arr.length;
    if (n === 1) return arr[0];
    const f = t * (n - 1), i = Math.min(n - 2, Math.floor(f)), u = f - i, p0 = arr[Math.max(0, i - 1)], p1 = arr[i], p2 = arr[i + 1], p3 = arr[Math.min(n - 1, i + 2)], m1 = (p2 - p0) * 0.5, m2 = (p3 - p1) * 0.5, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * p1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2 + (u3 - u2) * m2;
  }, ringsList = [], refDefault = V(0, 0, 1), len = curve.getLength(), frameAt = (t) => {
    const c = curve.getPointAt(t), T = curve.getTangentAt(t).normalize();
    let ref = opts.ref ? V(...opts.ref) : refDefault;
    Math.abs(T.dot(ref)) > 0.92 && (ref = V(0, 1, 0));
    const N = new THREE.Vector3().crossVectors(T, ref).normalize(), B = new THREE.Vector3().crossVectors(N, T).normalize();
    return { c, T, N, B };
  }, first = frameAt(0), last = frameAt(1), r0x = rx[0], r0z = rz[0], r1x = rx[rx.length - 1], r1z = rz[rz.length - 1];
  if (capA > 0) for (let k = capRings; k >= 1; k--) {
    const ph = k / capRings * (Math.PI / 2), s = Math.sin(ph), co = Math.cos(ph), c = first.c.clone().addScaledVector(first.T, -Math.max(r0x, r0z) * capA * s);
    ringsList.push({ c, N: first.N, B: first.B, rx: r0x * co, rz: r0z * co, t: 0 });
  }
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, f = frameAt(t);
    ringsList.push({ ...f, rx: radiusAt(rx, t), rz: radiusAt(rz, t), t });
  }
  if (capB > 0) for (let k = 1; k <= capRings; k++) {
    const ph = k / capRings * (Math.PI / 2), s = Math.sin(ph), co = Math.cos(ph), c = last.c.clone().addScaledVector(last.T, Math.max(r1x, r1z) * capB * s);
    ringsList.push({ c, N: last.N, B: last.B, rx: r1x * co, rz: r1z * co, t: 1 });
  }
  const positions = [], uvs = [], indices = [], avgR = (rx.reduce((a, b) => a + b, 0) + rz.reduce((a, b) => a + b, 0)) / (rx.length + rz.length), nu = Math.max(1, Math.round(2 * Math.PI * avgR / tile));
  ringsList.forEach((r, ri) => {
    for (let j = 0; j <= seg; j++) {
      const a = j / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), p = r.c.clone().addScaledVector(r.N, ca * r.rx).addScaledVector(r.B, sa * r.rz);
      positions.push(p.x, p.y, p.z), uvs.push(j / seg * nu, ri / (ringsList.length - 1) * (len / tile));
    }
  });
  const stride = seg + 1;
  for (let i = 0; i < ringsList.length - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * stride + j, b = a + 1, c = a + stride, d = c + 1;
    indices.push(a, b, c, b, d, c);
  }
  return { positions, uvs, indices };
}
export function deformedSphere(fn, wSeg = 56, hSeg = 40, uvScale = 3) {
  const positions = [], uvs = [], indices = [];
  for (let y = 0; y <= hSeg; y++) {
    const v = y / hSeg, th = v * Math.PI;
    for (let x = 0; x <= wSeg; x++) {
      const u = x / wSeg, ph = u * Math.PI * 2, d = V(Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph)), p = fn(d);
      positions.push(p.x, p.y, p.z), uvs.push(u * uvScale * 2, v * uvScale);
    }
  }
  const stride = wSeg + 1;
  for (let y = 0; y < hSeg; y++) for (let x = 0; x < wSeg; x++) {
    const a = y * stride + x, b = a + 1, c = a + stride, d = c + 1;
    indices.push(a, c, b, b, c, d);
  }
  return { positions, uvs, indices };
}
export function ellipsoid(c, r, rot = [0, 0, 0], wSeg = 20, hSeg = 14, uvScale = 1) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot));
  return deformedSphere((d) => V(d.x * r[0], d.y * r[1], d.z * r[2]).applyQuaternion(q).add(V(...c)), wSeg, hSeg, uvScale);
}
export function mergeParts(parts) {
  const pos = [], uv = [], idx = [], tag = [];
  let off = 0;
  for (const p of parts) {
    for (let i = 0; i < p.positions.length; i++) pos.push(p.positions[i]);
    for (let i = 0; i < p.uvs.length; i++) uv.push(p.uvs[i]);
    for (const i of p.indices) idx.push(i + off);
    const n = p.positions.length / 3;
    for (let i = 0; i < n; i++) tag.push(p.tag ?? 0);
    off += n;
  }
  const g = new THREE.BufferGeometry();
  return g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)), g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)), g.setIndex(idx), g.setAttribute("tag", new THREE.Float32BufferAttribute(tag, 1)), g.computeVertexNormals(), g;
}
export function distSeg(p, a, b) {
  const ab = b.clone().sub(a), t = clamp(p.clone().sub(a).dot(ab) / Math.max(1e-9, ab.lengthSq()), 0, 1);
  return p.distanceTo(a.clone().addScaledVector(ab, t));
}
export function assignWeights(geo, segsByTag) {
  const posA = geo.attributes.position, tagA = geo.attributes.tag, n = posA.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), p = V();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(posA, i);
    const ws = segsByTag[tagA.getX(i)].map((s) => {
      const d = distSeg(p, s.a, s.b), k = s.k ?? 3;
      return { bone: s.bone, w: 1 / (Math.pow(d, k) + 1e-7) * (s.mul ?? 1) };
    });
    ws.sort((a, b) => b.w - a.w);
    const top = ws.slice(0, 4), sum = top.reduce((a, b) => a + b.w, 0);
    for (let j = 0; j < 4; j++) si[i * 4 + j] = top[j] ? top[j].bone : 0, sw[i * 4 + j] = top[j] ? top[j].w / sum : 0;
  }
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4)), geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4));
}
