import * as THREE from "../vendor/three.module.js";
import { smoothstep, clamp } from "./geometry.js";
import { makeFurAlbedo, makeFurStrands, makeEyeTexture } from "./textures.js";
import { MESH, MESH_B64 } from "./mesh_data.js";
function b64bytes(str) {
  const bin = atob(str), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}
function decodeMesh() {
  const n = MESH.n, g = new THREE.BufferGeometry(), p16 = new Uint16Array(b64bytes(MESH_B64.pos).buffer), pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) pos[i * 3 + a] = MESH.min[a] + p16[i * 3 + a] / 65535 * (MESH.max[a] - MESH.min[a]);
  const n8 = new Int8Array(b64bytes(MESH_B64.nor).buffer), nor = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = n8[i * 3], y = n8[i * 3 + 1], z = n8[i * 3 + 2], l = Math.hypot(x, y, z) || 1;
    nor[i * 3] = x / l, nor[i * 3 + 1] = y / l, nor[i * 3 + 2] = z / l;
  }
  const c8 = b64bytes(MESH_B64.col), col = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) col[i] = c8[i] / 255;
  const si = b64bytes(MESH_B64.si), sw8 = b64bytes(MESH_B64.sw), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const s = sw8[i * 4] + sw8[i * 4 + 1] + sw8[i * 4 + 2] + sw8[i * 4 + 3] || 1;
    for (let j = 0; j < 4; j++) sw[i * 4 + j] = sw8[i * 4 + j] / s;
  }
  const f8 = b64bytes(MESH_B64.fl), fl = new Float32Array(n);
  for (let i = 0; i < n; i++) fl[i] = f8[i] / 255 * 2;
  const ib = b64bytes(MESH_B64.idx).buffer;
  return g.setAttribute("position", new THREE.BufferAttribute(pos, 3)), g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)), g.setAttribute("color", new THREE.BufferAttribute(col, 3)), g.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint16Array(si), 4)), g.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4)), g.setAttribute("furLen", new THREE.BufferAttribute(fl, 1)), g.setIndex(new THREE.BufferAttribute(MESH.idx16 ? new Uint16Array(ib) : new Uint32Array(ib), 1)), g.computeBoundingSphere(), g;
}
function makeHeadSurface(geo, track) {
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), m = new THREE.Mesh(geo, mat), rc = new THREE.Raycaster(), origin = new THREE.Vector3(0, 0.9, 0.08);
  return track(mat), (d) => {
    const dir = d.clone().normalize();
    rc.set(origin, dir), rc.far = 0.5;
    const hit = rc.intersectObject(m, false)[0];
    return hit ? hit.point.clone().sub(origin) : dir.multiplyScalar(0.15);
  };
}
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = (hex) => new THREE.Color(hex), mirror = (v, s) => [v[0] * s, v[1], v[2]], HEAD_C = [0, 0.9, 0.08];
function armPositions(s) {
  const sh = V(...mirror([0.205, 0.635, 0.06], s)), el = sh.clone().add(V(0.52 * s, -0.84, 0.2).normalize().multiplyScalar(0.175 * 1.25)), wr = el.clone().add(V(0.14 * s, -0.8, 0.56).normalize().multiplyScalar(0.155 * 1.25)), hd = V(0, -0.45, 0.89).normalize(), fg = wr.clone().add(hd.clone().multiplyScalar(0.075)), tip = fg.clone().add(hd.clone().multiplyScalar(0.05));
  return { sh, el, wr, fg, tip, hd };
}
function legPositions(s) {
  return { hip: V(...mirror([0.125, 0.27, 0], s)), knee: V(...mirror([0.145, 0.14, 0.085], s)), ankle: V(...mirror([0.145, 0.06, -0.02], s)), toe: V(...mirror([0.145, 0.032, 0.15], s)) };
}
export const BONE_NAMES = ["root", "hips", "spine1", "spine2", "neck", "head", "earL", "earR", "clavL", "upperL", "foreL", "handL", "fingL", "clavR", "upperR", "foreR", "handR", "fingR", "thighL", "shinL", "footL", "thighR", "shinR", "footR", "tail1", "tail2", "tail3"];
function boneWorldPositions() {
  const aL = armPositions(1), aR = armPositions(-1), lL = legPositions(1), lR = legPositions(-1);
  return { root: V(0, 0, 0), hips: V(0, 0.3, -0.01), spine1: V(0, 0.44, 0), spine2: V(0, 0.6, 0.03), neck: V(0, 0.74, 0.05), head: V(0, 0.82, 0.06), earL: V(0.108, 0.985, 0.035), earR: V(-0.108, 0.985, 0.035), clavL: V(0.1, 0.665, 0.045), upperL: aL.sh, foreL: aL.el, handL: aL.wr, fingL: aL.fg, clavR: V(-0.1, 0.665, 0.045), upperR: aR.sh, foreR: aR.el, handR: aR.wr, fingR: aR.fg, thighL: lL.hip, shinL: lL.knee, footL: lL.ankle, thighR: lR.hip, shinR: lR.knee, footR: lR.ankle, tail1: V(0, 0.24, -0.2), tail2: V(0, 0.16, -0.28), tail3: V(0, 0.1, -0.34) };
}
const PARENT = { root: null, hips: "root", spine1: "hips", spine2: "spine1", neck: "spine2", head: "neck", earL: "head", earR: "head", clavL: "spine2", upperL: "clavL", foreL: "upperL", handL: "foreL", fingL: "handL", clavR: "spine2", upperR: "clavR", foreR: "upperR", handR: "foreR", fingR: "handR", thighL: "hips", shinL: "thighL", footL: "shinL", thighR: "hips", shinR: "thighR", footR: "shinR", tail1: "hips", tail2: "tail1", tail3: "tail2" };
function headSurface(d) {
  const dx = d.x, dy = d.y, dz = d.z;
  let x = 0.164 * dx, y = 0.138 * dy, z = 0.152 * dz;
  const s = smoothstep(0.1, 1, dz);
  z += 0.088 * s, x *= 1 - 0.34 * s, y *= 1 - 0.2 * s, y -= 0.022 * s, y *= 1 - 0.1 * smoothstep(0.7, 1, dy), dy < -0.4 && (y *= 0.92);
  const dir = d.clone().normalize(), puff = (cx, cy, cz, sig, amp) => {
    const cc = V(cx, cy, cz).normalize(), dd = dir.distanceToSquared(cc);
    return amp * Math.exp(-dd / (sig * sig));
  };
  let k = 1;
  for (const sg of [1, -1]) k += puff(0.34 * sg, -0.22, 0.9, 0.32, 0.12), k += puff(0.88 * sg, -0.28, 0.34, 0.5, 0.075), k += puff(0.52 * sg, 0.42, 0.7, 0.28, 0.055);
  return V(x, y, z).multiplyScalar(k);
}
const PAL = { dorsal: C("#8c6841"), flank: C("#a97f52"), belly: C("#d3b88c"), chest: C("#dcc297"), crown: C("#52392a"), cheek: C("#8a6643"), muzzle: C("#e0cca5"), paw: C("#664a36"), tailBase: C("#6c4e34"), tailTip: C("#33241b"), ear: C("#4a3424") }, tmp = new THREE.Color(), mix = (a, b, t) => tmp.copy(a).lerp(b, clamp(t, 0, 1)).clone();
function colorFor(tag, p, n) {
  switch (tag) {
    case 0: {
      let col = PAL.dorsal.clone();
      col = mix(col, PAL.flank, smoothstep(0.15, 0.75, Math.abs(n.x)));
      const fb = smoothstep(0.02, 0.7, n.z) * smoothstep(0.16, 0.5, p.y + 0);
      return col = mix(col, PAL.belly, fb), col = mix(col, PAL.chest, smoothstep(0.55, 0.72, p.y) * smoothstep(0.1, 0.7, n.z) * 0.8), col;
    }
    case 1: {
      const h = { x: p.x - HEAD_C[0], y: p.y - HEAD_C[1], z: p.z - HEAD_C[2] }, snout = smoothstep(0.07, 0.22, h.z), lower = smoothstep(0.02, -0.07, h.y);
      let col = mix(PAL.cheek, PAL.crown, smoothstep(-0.01, 0.075, h.y) * (1 - snout * 0.55));
      return col = mix(col, PAL.muzzle, snout * (0.5 + 0.5 * lower)), col = mix(col, PAL.belly, smoothstep(-0.07, -0.12, h.y) * 0.85), col;
    }
    case 2:
    case 3: {
      const t = smoothstep(0.55, 0.22, p.y);
      return mix(PAL.flank, PAL.paw, t * 1.2);
    }
    case 10:
    case 11:
      return PAL.paw.clone().multiplyScalar(0.92);
    case 4:
    case 5: {
      const t = smoothstep(0.16, 0.05, p.y);
      return mix(PAL.flank, PAL.paw, t);
    }
    case 6: {
      const t = smoothstep(0.3, 0, p.y) * 0.55 + smoothstep(-0.3, -0.46, p.z) * 0.5;
      return mix(PAL.tailBase, PAL.tailTip, t);
    }
    case 7:
    case 8:
      return PAL.ear.clone();
    default:
      return PAL.dorsal.clone();
  }
}
function furLenFor(tag, p) {
  switch (tag) {
    case 0:
      return 1;
    case 1:
      return 0.55;
    case 2:
    case 3:
      return smoothstep(0.2, 0.55, p.y) * 0.6 + 0.2;
    case 10:
    case 11:
      return 0.12;
    case 4:
    case 5:
      return 0.45;
    case 6:
      return 1.7;
    default:
      return 0.3;
  }
}
export function buildSwistak({ shells = 14, seed = 3 } = {}) {
  const disposables = [], track = (o) => (disposables.push(o), o), group = new THREE.Group();
  group.name = "przyjaciel_swistak_model";
  const wp = boneWorldPositions(), bones = {}, boneArr = [];
  for (const name of BONE_NAMES) {
    const b = new THREE.Bone();
    b.name = name, bones[name] = b, boneArr.push(b);
  }
  for (const name of BONE_NAMES) {
    const par = PARENT[name], local = wp[name].clone();
    par && (local.sub(wp[par]), bones[par].add(bones[name])), bones[name].position.copy(local);
  }
  group.add(bones.root), group.updateMatrixWorld(true);
  const boneIndex = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i])), geo = track(decodeMesh()), headSurface2 = makeHeadSurface(geo, track), furAlbedo = track(makeFurAlbedo()), furStrands = track(makeFurStrands()), TRI = `
    varying vec3 vRest; varying vec3 vRestN;
  `, TRIFN = `
    vec4 triTex(sampler2D t, vec3 p, vec3 n, float s){
      vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z + 1e-4);
      return texture2D(t, p.zy * s) * w.x + texture2D(t, p.xz * s) * w.y + texture2D(t, p.xy * s) * w.z;
    }`, baseMat = track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0, color: 11842740 }));
  baseMat.onBeforeCompile = (sh) => {
    sh.uniforms.uAlbedo = { value: furAlbedo }, sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>
` + TRI).replace("#include <begin_vertex>", `#include <begin_vertex>
 vRest = position; vRestN = normal;`), sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
` + TRI + `
uniform sampler2D uAlbedo;` + TRIFN).replace("#include <map_fragment>", `#include <map_fragment>
 diffuseColor.rgb *= 1.32 * triTex(uAlbedo, vRest, normalize(vRestN), 2.4).rgb;`);
  }, baseMat.customProgramCacheKey = () => "swistak-base";
  const skeleton = new THREE.Skeleton(boneArr), baseMesh = new THREE.SkinnedMesh(geo, baseMat);
  baseMesh.name = "swistak_skin", baseMesh.frustumCulled = false, group.add(baseMesh), baseMesh.bind(skeleton, baseMesh.matrixWorld);
  const shellMeshes = [], furLength = 0.021, shellUniformSets = [];
  for (let i = 1; i <= shells; i++) {
    const t = i / (shells + 1), m = track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0 })), uni = { uShellOffset: { value: t * furLength }, uShellT: { value: t }, uStrand: { value: furStrands }, uAlbedo: { value: furAlbedo }, uDroop: { value: 0.3 } };
    shellUniformSets.push(uni), m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uni), sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>
attribute float furLen;
uniform float uShellOffset;
uniform float uDroop;
` + TRI).replace("#include <begin_vertex>", `#include <begin_vertex>
 vRest = position; vRestN = normal;`).replace("#include <skinning_vertex>", `#include <skinning_vertex>
 transformed += normalize(objectNormal) * uShellOffset * furLen; transformed.y -= uShellOffset * furLen * uDroop;`), sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
` + TRI + `
uniform sampler2D uStrand; uniform sampler2D uAlbedo; uniform float uShellT;` + TRIFN).replace("#include <map_fragment>", `#include <map_fragment>
 vec3 rn = normalize(vRestN);
 vec4 stv = triTex(uStrand, vRest, rn, 4.2);
 if (stv.r < uShellT) discard;
 diffuseColor.rgb *= 1.32 * triTex(uAlbedo, vRest, rn, 2.4).rgb * (0.62 + 0.38 * uShellT) * (0.80 + 0.40 * stv.g);`);
    }, m.customProgramCacheKey = () => "swistak-shell";
    const mesh = new THREE.SkinnedMesh(geo, m);
    mesh.frustumCulled = false, mesh.name = "swistak_fur_" + i, group.add(mesh), mesh.bind(skeleton, mesh.matrixWorld), shellMeshes.push(mesh);
  }
  const headBone = bones.head, headLocal = (v) => v.clone().sub(wp.head), eyeTex = track(makeEyeTexture()), eyes = {}, eyeGeo = track(new THREE.SphereGeometry(1, 28, 20).rotateX(Math.PI / 2)), lidGeo = track(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2)), eyeMat = track(new THREE.MeshStandardMaterial({ map: eyeTex, roughness: 0.18, metalness: 0 })), lidMat = track(new THREE.MeshStandardMaterial({ color: PAL.crown.clone().lerp(PAL.cheek, 0.35), roughness: 0.95 })), glintMat = track(new THREE.MeshBasicMaterial({ color: 16777215 })), glintGeo = track(new THREE.SphereGeometry(1, 10, 8)), eyeR = 0.0315;
  for (const s of [1, -1]) {
    const az = THREE.MathUtils.degToRad(50), el = THREE.MathUtils.degToRad(13), d = V(Math.sin(az) * Math.cos(el) * s, Math.sin(el), Math.cos(az) * Math.cos(el)).normalize(), center = headSurface2(d).add(V(...HEAD_C)).clone().addScaledVector(d, -4e-3), g = new THREE.Group();
    g.position.copy(headLocal(center)), g.quaternion.setFromUnitVectors(V(0, 0, 1), d);
    const gaze = new THREE.Group(), ball = new THREE.Mesh(eyeGeo, eyeMat);
    ball.scale.setScalar(eyeR), gaze.add(ball), g.add(gaze);
    const glint = new THREE.Mesh(glintGeo, glintMat);
    glint.scale.setScalar(eyeR * 0.17), glint.position.set(0.3 * eyeR * s * 0, 0, 0).set(-0.34 * eyeR, 0.4 * eyeR, 0.88 * eyeR), g.add(glint);
    const lid = new THREE.Mesh(lidGeo, lidMat);
    lid.scale.setScalar(eyeR * 1.1), g.add(lid), headBone.add(g), eyes[s > 0 ? "L" : "R"] = { group: g, gaze, ball, lid, openRot: -0.42 }, lid.rotation.x = eyes[s > 0 ? "L" : "R"].openRot;
  }
  const noseMat = track(new THREE.MeshStandardMaterial({ color: C("#2a1b1a"), roughness: 0.35 })), noseGeo = track(new THREE.SphereGeometry(1, 20, 14));
  {
    const d = V(0, -0.045, 1).normalize(), surf = headSurface2(d).add(V(...HEAD_C)), nose = new THREE.Mesh(noseGeo, noseMat);
    nose.scale.set(0.026, 0.018, 0.017), nose.position.copy(headLocal(surf.clone().add(V(0, 4e-3, -4e-3)))), headBone.add(nose);
  }
  const mouthMat = track(new THREE.MeshStandardMaterial({ color: C("#2c1b17"), roughness: 0.6 })), onSurf = (dx, dy, dz, off = 15e-4) => {
    const d = V(dx, dy, dz).normalize();
    return headLocal(headSurface2(d).add(V(...HEAD_C)).addScaledVector(d, off));
  };
  for (const s of [1, -1]) {
    const pts = [onSurf(0, -0.22, 1), onSurf(0.04 * s, -0.36, 0.95), onSurf(0.16 * s, -0.43, 0.88), onSurf(0.3 * s, -0.385, 0.84), onSurf(0.46 * s, -0.3, 0.78)], g = track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 24e-4, 6, false));
    headBone.add(new THREE.Mesh(g, mouthMat));
  }
  const toothMat = track(new THREE.MeshStandardMaterial({ color: C("#efe3bd"), roughness: 0.5 })), toothGeo = track(new THREE.CapsuleGeometry(85e-4, 0.01, 4, 8));
  for (const s of [1, -1]) {
    const t = new THREE.Mesh(toothGeo, toothMat);
    t.position.copy(onSurf(0.045 * s, -0.4, 0.92, -2e-3)).add(V(0, -45e-4, 0)), t.name = "swistak-tooth", t.scale.set(1.03, 1.03, 0.721), headBone.add(t);
  }
  const whiskMat = track(new THREE.LineBasicMaterial({ color: C("#d9ccb0"), transparent: true, opacity: 0.75 }));
  {
    const pos = [];
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) {
      const base = onSurf(0.4 * s, -0.2 - i * 0.045, 0.88, 2e-3), dir = V(0.78 * s, 0.1 - i * 0.12, 0.34).normalize().multiplyScalar(0.085 - i * 8e-3), mid = base.clone().add(dir.clone().multiplyScalar(0.55)).add(V(0, 6e-3, 0)), tip = base.clone().add(dir).add(V(0, -0.012, 0));
      pos.push(base.x, base.y, base.z, mid.x, mid.y, mid.z, mid.x, mid.y, mid.z, tip.x, tip.y, tip.z);
    }
    const g = track(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)), headBone.add(new THREE.LineSegments(g, whiskMat));
  }
  const anchors = {}, mkAnchor = (name, parent, pos) => {
    const o = new THREE.Object3D();
    return o.name = name, o.position.copy(pos), parent.add(o), anchors[name] = o, o;
  };
  mkAnchor("pocketR", bones.spine1, V(-0.28, -0.08, 0.18)), mkAnchor("pocketL", bones.spine1, V(0.28, -0.08, 0.18)), mkAnchor("pocketC", bones.spine1, V(0, -0.06, -0.14)), group.updateMatrixWorld(true);
  function dispose() {
    disposables.forEach((o) => o.dispose && o.dispose()), skeleton.dispose && skeleton.dispose();
  }
  return { group, bones, boneArr, skeleton, baseMesh, shellMeshes, eyes, anchors, wp, boneIndex, headSurface: headSurface2, headLocal, HEAD_C, setShellCount: (n) => {
    shellMeshes.forEach((m, i) => {
      m.visible = i < n;
    });
  }, furUniforms: shellUniformSets, dispose };
}
export { armPositions, legPositions, boneWorldPositions, PARENT };
