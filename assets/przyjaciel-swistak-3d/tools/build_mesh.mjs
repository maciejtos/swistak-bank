import fs from "node:fs";
import { armPositions, legPositions, boneWorldPositions, BONE_NAMES } from "../src/model.js";
const BI = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i])), wp = boneWorldPositions(), arr = (v) => [v.x, v.y, v.z], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a) => Math.hypot(a[0], a[1], a[2]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = (a) => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}, mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
function ell(c, r, bone, mul = 1) {
  const mr = Math.min(...r);
  return { bone, mul, f: (p) => {
    const q = [(p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]], k0 = len(q), k1 = Math.hypot(q[0] / r[0], q[1] / r[1], q[2] / r[2]);
    return k1 < 1e-9 ? -mr : k0 * (k0 - 1) / k1;
  } };
}
function oell(c, axisZ, r, bone, mul = 1) {
  const z = norm(axisZ);
  let x = cross([0, 1, 0], z);
  len(x) < 1e-3 && (x = [1, 0, 0]), x = norm(x);
  const y = cross(z, x), mr = Math.min(...r);
  return { bone, mul, f: (p) => {
    const d = sub(p, c), l = [dot(d, x), dot(d, y), dot(d, z)], q = [l[0] / r[0], l[1] / r[1], l[2] / r[2]], k0 = len(q), k1 = Math.hypot(q[0] / r[0], q[1] / r[1], q[2] / r[2]);
    return k1 < 1e-9 ? -mr : k0 * (k0 - 1) / k1;
  } };
}
function cone(a, b, ra, rb, bone, mul = 1) {
  const ab = sub(b, a), l2 = dot(ab, ab);
  return { bone, mul, f: (p) => {
    const t = clamp(dot(sub(p, a), ab) / l2, 0, 1), q = [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t];
    return len(sub(p, q)) - (ra + (rb - ra) * t);
  } };
}
const U = (list, k) => ({ list, k, f: (p) => {
  let d = list[0].f(p);
  for (let i = 1; i < list.length; i++) d = smin(d, list[i].f(p), k);
  return d;
} }), prims = [], reg = (...ps) => (prims.push(...ps), ps), torso = U(reg(ell([0, 0.285, -0.015], [0.262, 0.236, 0.25], "hips"), ell([0, 0.47, 0.03], [0.238, 0.215, 0.215], "spine1"), ell([0, 0.625, 0], [0.205, 0.14, 0.168], "spine2"), ell([0, 0.76, 0.04], [0.14, 0.1, 0.125], "neck")), 0.11), head = U(reg(ell([0, 0.902, 0.075], [0.182, 0.153, 0.165], "head"), ell([0, 0.858, 0.194], [0.08, 0.063, 0.074], "head"), ell([0, 0.82, 0.17], [0.062, 0.04, 0.055], "head"), ell([0.112, 0.852, 0.128], [0.078, 0.072, 0.086], "head"), ell([-0.112, 0.852, 0.128], [0.078, 0.072, 0.086], "head"), ell([0, 0.96, 0.11], [0.12, 0.05, 0.095], "head")), 0.05), earL = ell([0.12, 1.008, 0.015], [0.041, 0.045, 0.018], "earL", 3), earR = ell([-0.12, 1.008, 0.015], [0.041, 0.045, 0.018], "earR", 3);
reg(earL, earR);
function limbArm(s, suf) {
  const A = armPositions(s), sh = arr(A.sh), el = arr(A.el), wr = arr(A.wr), hd = arr(A.hd), inward = cone(arr(A.sh.clone().add({ x: -0.04 * s, y: 0.03, z: -0.01 })), sh, 0.072, 0.075, "upper" + suf), up = cone(sh, el, 0.074, 0.06, "upper" + suf);
  up.shrink = 0.09;
  const fo = cone(el, wr, 0.06, 0.047, "fore" + suf);
  fo.shrink = 0.035;
  const pw = oell([wr[0] + hd[0] * 0.04, wr[1] + hd[1] * 0.04, wr[2] + hd[2] * 0.04], hd, [0.05, 0.03, 0.058], "hand" + suf), parts = reg(up, fo, pw);
  parts.push(inward);
  const fing = [], FL = [0.017, 0.022, 0.022, 0.016], FR = [0.01, 0.0112, 0.0112, 96e-4];
  for (let i = 0; i < 4; i++) {
    const off = (i - 1.5) * 0.0185, c = [wr[0] + hd[0] * (0.084 + FL[i] * 0.35) + off, wr[1] + hd[1] * (0.084 + FL[i] * 0.35) - 3e-3 - 15e-4 * i * (3 - i), wr[2] + hd[2] * (0.084 + FL[i] * 0.35) - Math.abs(i - 1.5) * 4e-3];
    fing.push(oell(c, [hd[0], hd[1] - 0.12, hd[2]], [FR[i], FR[i] * 0.9, FL[i]], "fing" + suf));
  }
  return reg(...fing), U([...parts, ...fing], 0.035);
}
function limbLeg(s, suf) {
  const L = legPositions(s), hip = arr(L.hip), knee = arr(L.knee), ank = arr(L.ankle), toe = arr(L.toe), parts = reg(ell([hip[0], hip[1] + 0.01, hip[2]], [0.105, 0.115, 0.115], "thigh" + suf), cone(hip, knee, 0.098, 0.068, "thigh" + suf), cone(knee, ank, 0.068, 0.05, "shin" + suf), oell([(ank[0] + toe[0]) / 2, (ank[1] + toe[1]) / 2 + 4e-3, (ank[2] + toe[2]) / 2 + 0.01], [0, -0.04, 1], [0.052, 0.036, 0.1], "foot" + suf));
  return U(parts, 0.04);
}
const tail = U(reg(cone([0, 0.24, -0.19], [0, 0.16, -0.27], 0.062, 0.078, "tail1"), cone([0, 0.16, -0.27], [0, 0.1, -0.335], 0.078, 0.088, "tail2"), cone([0, 0.1, -0.335], [0, 0.07, -0.395], 0.088, 0.064, "tail3")), 0.04), armL = limbArm(1, "L"), armR = limbArm(-1, "R"), legL = limbLeg(1, "L"), legR = limbLeg(-1, "R"), body = (p) => {
  let d = smin(torso.f(p), head.f(p), 0.07);
  return d = smin(d, earL.f(p), 0.012), d = smin(d, earR.f(p), 0.012), d = smin(d, armL.f(p), 0.022), d = smin(d, armR.f(p), 0.022), d = smin(d, legL.f(p), 0.06), d = smin(d, legR.f(p), 0.06), d = smin(d, tail.f(p), 0.05), d;
}, H = 0.0115, lo = [-0.46, -0.03, -0.5], hi = [0.46, 1.1, 0.42], nx = Math.ceil((hi[0] - lo[0]) / H), ny = Math.ceil((hi[1] - lo[1]) / H), nz = Math.ceil((hi[2] - lo[2]) / H), sx = nx + 1, sy = ny + 1, sz = nz + 1, vals = new Float32Array(sx * sy * sz), gi = (i, j, k) => (k * sy + j) * sx + i;
console.log("siatka", nx, ny, nz);
for (let k = 0; k < sz; k++) for (let j = 0; j < sy; j++) for (let i = 0; i < sx; i++) vals[gi(i, j, k)] = body([lo[0] + i * H, lo[1] + j * H, lo[2] + k * H]);
const cellVert = new Int32Array(nx * ny * nz).fill(-1), ci = (i, j, k) => (k * ny + j) * nx + i, P = [], cornerOff = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
  const v = cornerOff.map((o) => vals[gi(i + o[0], j + o[1], k + o[2])]);
  let mask = 0;
  for (let c = 0; c < 8; c++) v[c] < 0 && (mask |= 1 << c);
  if (mask === 0 || mask === 255) continue;
  const acc = [0, 0, 0];
  let n = 0;
  for (const [a, b] of edges) {
    if (v[a] < 0 == v[b] < 0) continue;
    const t = v[a] / (v[a] - v[b]), pa = cornerOff[a], pb = cornerOff[b];
    acc[0] += pa[0] + (pb[0] - pa[0]) * t, acc[1] += pa[1] + (pb[1] - pa[1]) * t, acc[2] += pa[2] + (pb[2] - pa[2]) * t, n++;
  }
  cellVert[ci(i, j, k)] = P.length, P.push([lo[0] + (i + acc[0] / n) * H, lo[1] + (j + acc[1] / n) * H, lo[2] + (k + acc[2] / n) * H]);
}
const tris = [], grad = (p, e = 25e-4) => norm([body([p[0] + e, p[1], p[2]]) - body([p[0] - e, p[1], p[2]]), body([p[0], p[1] + e, p[2]]) - body([p[0], p[1] - e, p[2]]), body([p[0], p[1], p[2] + e]) - body([p[0], p[1], p[2] - e])]);
for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) {
  const v0 = vals[gi(i, j, k)] < 0;
  for (let a = 0; a < 3; a++) {
    const e = [0, 0, 0];
    e[a] = 1;
    const v1 = vals[gi(i + e[0], j + e[1], k + e[2])] < 0;
    if (v0 === v1) continue;
    const u = (a + 1) % 3, w = (a + 2) % 3, cell = (du, dw) => {
      const q = [i, j, k];
      return q[u] += du, q[w] += dw, cellVert[ci(q[0], q[1], q[2])];
    }, c00 = cell(0, 0), c10 = cell(-1, 0), c01 = cell(0, -1), c11 = cell(-1, -1);
    if (!(c00 < 0 || c10 < 0 || c01 < 0 || c11 < 0)) for (const t of [[c00, c10, c11], [c00, c11, c01]]) {
      const n = cross(sub(P[t[1]], P[t[0]]), sub(P[t[2]], P[t[0]])), cen = [(P[t[0]][0] + P[t[1]][0] + P[t[2]][0]) / 3, (P[t[0]][1] + P[t[1]][1] + P[t[2]][1]) / 3, (P[t[0]][2] + P[t[1]][2] + P[t[2]][2]) / 3];
      tris.push(dot(n, grad(cen)) >= 0 ? t : [t[0], t[2], t[1]]);
    }
  }
}
const adj = P.map(() =>  new Set());
for (const t of tris) adj[t[0]].add(t[1]).add(t[2]), adj[t[1]].add(t[0]).add(t[2]), adj[t[2]].add(t[0]).add(t[1]);
function project(p, it = 3) {
  for (let s = 0; s < it; s++) {
    const d = body(p), g = grad(p);
    p = [p[0] - g[0] * d, p[1] - g[1] * d, p[2] - g[2] * d];
  }
  return p;
}
for (let it = 0; it < 4; it++) {
  const NP = P.map((p, i) => {
    const a = [...adj[i]];
    if (!a.length) return p;
    const m = [0, 0, 0];
    for (const j of a) m[0] += P[j][0], m[1] += P[j][1], m[2] += P[j][2];
    return [p[0] * 0.4 + m[0] / a.length * 0.6, p[1] * 0.4 + m[1] / a.length * 0.6, p[2] * 0.4 + m[2] / a.length * 0.6];
  });
  for (let i = 0; i < P.length; i++) P[i] = project(NP[i], 2);
}
console.log("wierzchołki", P.length, "trójkąty", tris.length);
const PAL = { dorsal: hex("#8d6a43"), frost: hex("#a79574"), flank: hex("#a98053"), belly: hex("#d5bb8f"), chest: hex("#dcc499"), crown: hex("#4f3829"), cheek: hex("#8f6b45"), muzzle: hex("#f0e0bd"), paw: hex("#5e4332"), tailBase: hex("#6d4f35"), tailTip: hex("#30221a"), ear: hex("#43301f") };
function rngf(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0, a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    return t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t, ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const rnd = rngf(7), N = P.length, normals = P.map((p) => grad(p, 2e-3)), skinI = new Uint8Array(N * 4), skinW = new Float32Array(N * 4), colors = new Float32Array(N * 3), furLen = new Float32Array(N), fam = (b) => /^(head)$/.test(b) ? "head" : /^ear/.test(b) ? "ear" : /^(upper|fore)/.test(b) ? "arm" : /^(hand|fing)/.test(b) ? "paw" : /^(thigh|shin)/.test(b) ? "leg" : /^foot/.test(b) ? "foot" : /^tail/.test(b) ? "tail" : "torso";
for (let i = 0; i < N; i++) {
  const p = P[i], n = normals[i], acc =  new Map(), famW = {};
  let tot = 0;
  for (const pr of prims) {
    const d = Math.max(pr.f(p) + (pr.shrink || 0), 0), w = pr.mul / Math.pow(d + 0.014, 4);
    acc.set(pr.bone, (acc.get(pr.bone) || 0) + w), famW[fam(pr.bone)] = (famW[fam(pr.bone)] || 0) + w, tot += w;
  }
  const top = [...acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, b) => a + b[1], 0);
  for (let j2 = 0; j2 < 4; j2++) skinI[i * 4 + j2] = top[j2] ? BI[top[j2][0]] : 0, skinW[i * 4 + j2] = top[j2] ? top[j2][1] / sum : 0;
  const F = (k) => (famW[k] || 0) / tot, fHead = F("head"), fEar = F("ear"), fPaw = F("paw"), fArm = F("arm"), fLeg = F("leg"), fFoot = F("foot"), fTail = F("tail");
  let col = PAL.dorsal;
  col = mixc(col, PAL.frost, sstep(0.45, 0.95, n[1]) * sstep(0.35, 0.7, p[1]) * 0.55), col = mixc(col, PAL.flank, sstep(0.25, 0.85, Math.abs(n[0])) * 0.8);
  const fb = sstep(0.05, 0.65, n[2]) * sstep(0.12, 0.4, p[1]);
  col = mixc(col, PAL.belly, fb), col = mixc(col, PAL.chest, sstep(0.5, 0.7, p[1]) * sstep(0.1, 0.65, n[2]) * 0.7);
  const hy = p[1] - 0.9, hz = p[2] - 0.075;
  let hc = mixc(PAL.cheek, PAL.crown, sstep(-0.01, 0.07, hy) * (1 - sstep(0.07, 0.2, hz) * 0.7));
  hc = mixc(hc, PAL.muzzle, sstep(0.09, 0.2, hz) * (0.55 + 0.45 * sstep(0.02, -0.05, hy))), hc = mixc(hc, PAL.belly, sstep(-0.05, -0.11, hy) * 0.9), col = mixc(col, hc, clamp(fHead * 1.35, 0, 1)), col = mixc(col, PAL.ear, fEar), col = mixc(col, mixc(PAL.flank, PAL.paw, sstep(0.55, 0.3, p[1]) * 0.9), clamp(fArm * 1.2, 0, 1)), col = mixc(col, PAL.paw, clamp(fPaw * 1.2, 0, 1)), col = mixc(col, mixc(PAL.flank, PAL.paw, sstep(0.14, 0.05, p[1])), clamp(fLeg * 1.15, 0, 1)), col = mixc(col, PAL.paw, clamp(fFoot * 1.2, 0, 1) * 0.95);
  const tt = sstep(0.28, 0.07, p[1]) * 0.55 + sstep(-0.3, -0.42, p[2]) * 0.55;
  col = mixc(col, mixc(PAL.tailBase, PAL.tailTip, tt), clamp(fTail * 1.3, 0, 1));
  const j = 0.93 + rnd() * 0.14;
  colors[i * 3] = col[0] * j, colors[i * 3 + 1] = col[1] * j, colors[i * 3 + 2] = col[2] * j;
  let fl = 1;
  fl = fl * (1 - fHead) + 0.55 * fHead, fl = fl * (1 - fPaw) + 0.14 * fPaw, fl = fl * (1 - fFoot) + 0.16 * fFoot, fl = fl * (1 - fArm * 0.4), fl = fl * (1 - fTail) + 1.6 * fTail, fl = fl * (1 - fEar) + 0.3 * fEar, furLen[i] = fl;
}
const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
for (const p of P) for (let a = 0; a < 3; a++) min[a] = Math.min(min[a], p[a]), max[a] = Math.max(max[a], p[a]);
const pos16 = new Uint16Array(N * 3);
for (let i = 0; i < N; i++) for (let a = 0; a < 3; a++) pos16[i * 3 + a] = Math.round((P[i][a] - min[a]) / (max[a] - min[a]) * 65535);
const nor8 = new Int8Array(N * 3);
for (let i = 0; i < N; i++) for (let a = 0; a < 3; a++) nor8[i * 3 + a] = Math.round(normals[i][a] * 127);
const col8 = new Uint8Array(N * 3);
for (let i = 0; i < N * 3; i++) col8[i] = Math.round(clamp(colors[i], 0, 1) * 255);
const sw8 = new Uint8Array(N * 4);
for (let i = 0; i < N * 4; i++) sw8[i] = Math.round(skinW[i] * 255);
const fl8 = new Uint8Array(N);
for (let i = 0; i < N; i++) fl8[i] = Math.round(clamp(furLen[i] / 2, 0, 1) * 255);
const idx = new Uint32Array(tris.length * 3);
tris.forEach((t, i) => {
  idx[i * 3] = t[0], idx[i * 3 + 1] = t[1], idx[i * 3 + 2] = t[2];
});
const idx16 = N < 65535 ? new Uint16Array(idx) : null, b64 = (ta) => Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength).toString("base64"), out = `export const MESH = ${JSON.stringify({ n: N, tris: tris.length, min, max, idx16: !!idx16 })};
export const MESH_B64 = {
  pos: '${b64(pos16)}',
  nor: '${b64(nor8)}',
  col: '${b64(col8)}',
  si: '${b64(skinI)}',
  sw: '${b64(sw8)}',
  fl: '${b64(fl8)}',
  idx: '${b64(idx16 || idx)}',
};
`;
fs.writeFileSync(new URL("../src/mesh_data.js", import.meta.url), out), console.log("zapisano src/mesh_data.js", (out.length / 1024).toFixed(0), "KB");
