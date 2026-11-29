import "./geometry.js";
export const ARM_KEYS = ["x", "y", "z", "px", "py", "pz", "rx", "ry", "rz", "ow", "fing", "follow", "ik"], BODY_KEYS = ["turn", "yaw", "lean", "roll", "sway", "bob", "hy", "hp", "hr", "eyeY", "eyeP", "lid", "tail", "look"], REST_ARM_L = { x: 0.255, y: 0.35, z: 0.18, px: 0.35, py: -1, pz: 0.25, rx: -0.4, ry: 0.12, rz: 0, ow: 0.12, fing: 0.2, follow: 0, ik: 1 }, mirrorArm = (a) => ({ ...a, x: -a.x, px: -a.px, ry: -(a.ry ?? 0), rz: -(a.rz ?? 0) }), REST_ARM_R = mirrorArm(REST_ARM_L), REST = { turn: 0, yaw: 0, lean: 0, roll: 0, sway: 0, bob: 0, hy: 0, hp: 0, hr: 0, eyeY: 0, eyeP: 0, lid: 0, tail: 0, look: 1, L: { ...REST_ARM_L }, R: { ...REST_ARM_R } }, channelList = () => {
  const out = [...BODY_KEYS];
  for (const s of ["L", "R"]) for (const k of ARM_KEYS) out.push(s + "." + k);
  return out;
};
const ALL = channelList();
const ARM_CHANNEL = Object.fromEntries(ALL.filter((key) => key.includes(".")).map((key) => [key, key.split(".")]));
export function restFlat() {
  const f = {};
  for (const k of BODY_KEYS) f[k] = REST[k];
  for (const s of ["L", "R"]) for (const k of ARM_KEYS) f[s + "." + k] = REST[s][k];
  return f;
}
function pchipTangents(ts, vs) {
  const n = ts.length;
  if (n < 2) return new Array(n).fill(0);
  const h = [], d = [];
  for (let i = 0; i < n - 1; i++) h.push(ts[i + 1] - ts[i]), d.push((vs[i + 1] - vs[i]) / (h[i] || 1e-9));
  const m = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) if (d[i - 1] * d[i] <= 0) m[i] = 0;
  else {
    const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
    m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
  }
  const end = (h0, h1, d0, d1) => {
    let v = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
    return Math.sign(v) !== Math.sign(d0) ? v = 0 : Math.sign(d0) !== Math.sign(d1) && Math.abs(v) > 3 * Math.abs(d0) && (v = 3 * d0), v;
  };
  return n === 2 ? m[0] = m[1] = d[0] : (m[0] = end(h[0], h[1], d[0], d[1]), m[n - 1] = end(h[n - 2], h[n - 3], d[n - 2], d[n - 3])), m;
}
export function compileKeys(keys) {
  const chans = {}, flat = keys.map((k) => {
    const f = {};
    for (const [key, val] of Object.entries(k)) if (key !== "t") if ((key === "L" || key === "R") && typeof val == "object") for (const [ak, av] of Object.entries(val)) f[key + "." + ak] = av;
    else f[key] = val;
    return f.t = k.t, f;
  });
  for (const ch of ALL) {
    const ts = [], vs = [];
    for (const f of flat) f[ch] !== void 0 && (ts.push(f.t), vs.push(f[ch]));
    if (!ts.length) {
      chans[ch] = null;
      continue;
    }
    const idx = ts.map((_, i) => i).sort((a, b) => ts[a] - ts[b] || a - b), ts2 = [], vs2 = [];
    for (const i of idx) {
      if (ts2.length && ts[i] - ts2[ts2.length - 1] < 1e-3) {
        vs2[vs2.length - 1] = vs[i];
        continue;
      }
      ts2.push(ts[i]), vs2.push(vs[i]);
    }
    if (ts2[0] > 0) {
      const first = ts2[0], rest = restFlat()[ch];
      if (first > 0.55) {
        ts2.unshift(first - 0.55);
        vs2.unshift(rest);
      }
      ts2.unshift(0);
      vs2.unshift(rest);
    }
    chans[ch] = { ts: ts2, vs: vs2, m: pchipTangents(ts2, vs2) };
  }
  return chans;
}
export function sampleChannels(chans, t, out) {
  const rest = out.__rest;
  for (const ch of ALL) {
    const c = chans[ch];
    let v;
    if (!c) v = rest[ch];
    else {
      const { ts, vs, m } = c, n = ts.length;
      if (t <= ts[0]) v = vs[0];
      else if (t >= ts[n - 1]) v = vs[n - 1];
      else {
        let i = 0;
        for (; i < n - 2 && t > ts[i + 1]; ) i++;
        const h = ts[i + 1] - ts[i], u = (t - ts[i]) / h, u2 = u * u, u3 = u2 * u;
        v = (2 * u3 - 3 * u2 + 1) * vs[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * vs[i + 1] + (u3 - u2) * h * m[i + 1];
      }
    }
    const arm = ARM_CHANNEL[ch];
    if (arm) out.arm[arm[0]][arm[1]] = v;
    else out[ch] = v;
  }
  return out;
}
export function makePose() {
  const p = { arm: { L: {}, R: {} } };
  Object.defineProperty(p, "__rest", { value: restFlat(), enumerable: false });
  for (const k of BODY_KEYS) p[k] = REST[k];
  for (const s of ["L", "R"]) for (const k of ARM_KEYS) p.arm[s][k] = REST[s][k];
  return p;
}
const sgn = (hand) => hand === "L" ? 1 : -1, armFor = (hand, a) => hand === "L" ? a : mirrorArm(a), POCKET = { L: { x: 0.28, y: 0.36, z: 0.18 }, R: { x: -0.28, y: 0.36, z: 0.18 } }, REST_L = { ...REST_ARM_L, follow: 0 }, REST_R = { ...REST_ARM_R, follow: 0 };
function takeOut({ hand, prop, hold, grip, blend = 0.3, t0 = 0, speed = 1, bodyKeys = true }) {
  const pk = POCKET[hand], T = (x) => t0 + x / speed, side1 = armFor(hand, { x: 0.3, y: 0.37, z: 0.13, px: 0.4, py: -0.8, pz: 0.1, rx: -0.2, ry: 0.5, rz: 0.2 }), side2 = armFor(hand, { x: 0.28, y: 0.46, z: 0.25, px: 0.4, py: -0.7, pz: 0.2, rx: -0.5, ry: 0.4, rz: 0.1 }), pocketArm = armFor(hand, { x: Math.abs(pk.x), y: pk.y, z: pk.z, px: 0.35, py: -1, pz: 0.2, rx: -0.3, ry: 0.5, rz: 0.2 }), open = { fing: 0.15, ow: 0.35, follow: 0 }, closed = { fing: 0.7, ow: 0.45, follow: 0 }, B = (o) => bodyKeys ? o : {}, keys = [{ t: T(0), ...B({ turn: 0, yaw: 0, lean: 0, hy: 0, hp: 0, look: 1 }), [hand]: { ...hand === "L" ? REST_L : REST_R } }, { t: T(0.45), ...B({ turn: -0.05 * sgn(hand), yaw: -0.04, lean: 0.02, hy: -0.08 * sgn(hand), hp: 0, look: 0.2 }), [hand]: { ...side2, ...open } }, { t: T(1), ...B({ turn: -0.18 * sgn(hand), yaw: -0.04 * sgn(hand), lean: 0.06, hy: -0.08 * sgn(hand), hp: 0.05, look: 0 }), [hand]: { ...side1, ...open } }, { t: T(1.3), ...B({ turn: -0.18 * sgn(hand), yaw: -0.04 * sgn(hand), lean: 0.08, hy: -0.06 * sgn(hand), hp: 0.05, look: 0 }), [hand]: { ...pocketArm, ...open } }, { t: T(1.55), ...B({ turn: -0.18 * sgn(hand), yaw: -0.04 * sgn(hand), lean: 0.08, hy: -0.06 * sgn(hand), hp: 0.05, look: 0 }), [hand]: { ...pocketArm, ...closed } }, { t: T(2), ...B({ turn: -0.16 * sgn(hand), yaw: -0.03 * sgn(hand), lean: 0.06, hy: -0.1, hp: 0.05, look: 0 }), [hand]: { ...side1, ...closed } }, { t: T(2.55), ...B({ turn: -0.09 * sgn(hand), yaw: -0.02 * sgn(hand), lean: 0.03, hy: 0.15, hp: 0.05, look: 0.1 }), [hand]: { ...side2, ...closed } }, { t: T(3.1), ...B({ turn: 0, yaw: 0, lean: 0, hy: 0, hp: 0.05, look: 0.2 }), [hand]: { ...hold, ...closed, ow: 1, follow: 0 } }], events = [{ t: T(1.5), type: "grab", prop, hand, grip, blend }];
  return { keys, events, T: 3.1 / speed, t0, speed, hand, prop, grip, hold };
}
function reverseSeq(seq, tStart, onlyHand = false) {
  const map = (t) => tStart + (seq.t0 + seq.T - t), keys = seq.keys.map((k) => {
    const nk = { ...k, t: map(k.t) };
    if (onlyHand) for (const kk of Object.keys(nk)) kk !== "t" && kk !== "L" && kk !== "R" && delete nk[kk];
    return nk;
  }).sort((a, b) => a.t - b.t), events = seq.events.filter((e) => e.type === "grab").map((e) => ({ t: map(e.t), type: "stow", prop: e.prop, hand: e.hand, blend: 0.3 }));
  return { keys, events, T: seq.T };
}
const PLAIN_L = { ...REST_ARM_L, follow: 0 }, PLAIN_R = mirrorArm(PLAIN_L), armOnly = (keys) => keys.map((k) => {
  const o = { t: k.t };
  return k.L && (o.L = k.L), k.R && (o.R = k.R), o;
});
export function buildScenes() {
  const scenes = {};
  scenes.spokoj = { label: "Spokój", aliases: ["calm", "spokoj"], duration: 9, keys: [{ t: 0, hy: 0, hp: 0, tail: 0, eyeY: 0, L: { fing: 0.2 }, R: { fing: 0.2 } }, { t: 1.4, hy: 0, hp: -0.1, tail: 0.05 }, { t: 2.3, hy: 0.55, hp: 0.04, eyeY: 0.2, tail: 0.1 }, { t: 3.6, hy: 0.58, hp: 0, eyeY: 0.2, R: { fing: 0.28 } }, { t: 5, hy: -0.5, hp: 0.06, eyeY: -0.2, tail: -0.1, R: { fing: 0.2 } }, { t: 6.3, hy: -0.46, hp: 0, eyeY: -0.2, L: { fing: 0.28 } }, { t: 7.4, hy: 0, hp: -0.1, eyeY: 0, tail: 0, L: { fing: 0.2 } }, { t: 8, hy: 0, hp: 0.02 }, { t: 9, hy: 0, hp: 0 }], events: [] };
  {
    const holdR = { x: -0.075, y: 0.585, z: 0.345, px: -0.7, py: -0.6, pz: -0.1, rx: -0.55, ry: -0.3, rz: -0.05 }, grip = { handRot: [holdR.rx, holdR.ry, holdR.rz], propRot: [0, 0, 0], offset: [0.072, 0, 0.025] }, seq = takeOut({ hand: "R", prop: "aparat", hold: holdR, grip }), tH = seq.T, Lhold = { follow: 1, px: 0.7, py: -0.6, pz: -0.1, rx: -0.55, ry: 0.3, rz: 0.05, x: 0.075, y: 0.585, z: 0.345, fing: 0.9, ow: 1 }, raise = { ...holdR, y: 0.86, z: 0.32 }, Lraise = { ...Lhold, y: 0.86, z: 0.32 }, lower = { ...holdR, y: 0.66 }, Llower = { ...Lhold, y: 0.66 }, stowStart = tH + 5.9, stow = reverseSeq(seq, stowStart), end = stowStart + stow.T;
    scenes.aparat = { label: "Aparat", aliases: ["camera", "aparat"], duration: end + 0.5, keys: [...seq.keys, { t: tH, L: Lhold }, { t: tH + 0.55, hp: 0 }, { t: tH + 1.1, R: { ...raise, fing: 0.95 }, L: Lraise, hp: -0.05, lid: 0.35, lean: -0.02, look: 0 }, { t: tH + 1.5, hy: 0.06, hp: -0.04, lid: 0.55 }, { t: tH + 2.1, hy: 0.06, hp: -0.04, lid: 0.55 }, { t: tH + 2.3, R: { ...raise, y: 0.855 }, hp: -0.02 }, { t: tH + 2.55, R: { ...raise, y: 0.86 }, hp: -0.06, lean: -0.03 }, { t: tH + 3.05, hp: 0, lean: 0, lid: 0.1 }, { t: tH + 3.7, R: lower, L: Llower, hp: 0.28, eyeP: 0.1, lid: 0 }, { t: tH + 4.9, R: lower, L: Llower, hp: 0.3, hy: -0.12 }, { t: tH + 5.6, R: holdR, L: Lhold, hp: 0.05, hy: 0, eyeP: 0 }, ...stow.keys, { t: stowStart + 0.3, L: { ...PLAIN_L } }, { t: end + 0.5, turn: 0, yaw: 0, lean: 0, look: 1 }], events: [...seq.events, { t: 0, type: "followL", prop: "aparat", local: [0.06, 0, 0] }, { t: tH + 2.55, type: "flash" }, ...stow.events] };
  }
  {
    const holdL = { x: 0.105, y: 0.505, z: 0.34, px: 0.7, py: -0.6, pz: -0.1, rx: -0.75, ry: 0.35, rz: 0 }, holdR = { x: -0.03, y: 0.585, z: 0.37, px: -0.7, py: -0.5, pz: -0.1, rx: -0.95, ry: -0.35, rz: 0 }, gripN = { handRot: [holdL.rx, holdL.ry, holdL.rz], propRot: [1.25, 0, 0], offset: [-0.05, 0.045, 0.03] }, gripP = { handRot: [holdR.rx, holdR.ry, holdR.rz], propRot: [-1.1, 0, 0], offset: [0, -0.01, 0.02] }, sL = takeOut({ hand: "L", prop: "notes", hold: holdL, grip: gripN }), sR = takeOut({ hand: "R", prop: "olowek", hold: holdR, grip: gripP, t0: 0.12, bodyKeys: false }), tH = sL.T, W = holdR, writes = [];
    let t = tH + 0.9;
    for (let i = 0; i < 14; i++) writes.push({ t, R: { ...W, x: W.x + 0.01 * Math.sin(i * 1.7) + 3e-3 * (i % 4 - 1.5), y: W.y - 6e-3 * (i % 3) + 4e-3, fing: 0.95 } }), t += 0.2 + 0.04 * (i * 7 % 3);
    const afterWrite1 = t, think = [{ t: afterWrite1 + 0.1, hp: -0.12, eyeP: -0.05, hy: 0.2, lid: 0, R: { ...W, y: W.y + 0.05, x: W.x - 0.01 } }, { t: afterWrite1 + 1.1, hp: -0.12, hy: 0.2, R: { ...W, y: W.y + 0.06, x: W.x - 0.015 } }, { t: afterWrite1 + 1.9, hp: 0.34, hy: 0, eyeP: 0.18, lid: 0.25, R: W }];
    let t2 = afterWrite1 + 2.1;
    const writes2 = [];
    for (let i = 0; i < 8; i++) writes2.push({ t: t2, R: { ...W, x: W.x + 0.01 * Math.sin(i * 2.1), y: W.y - 5e-3 * (i % 3) + 3e-3, fing: 0.95 } }), t2 += 0.21 + 0.04 * (i * 5 % 3);
    const endWrite = t2 + 0.2, stowStart = endWrite + 0.5, stL = reverseSeq(sL, stowStart), stR = reverseSeq(sR, stowStart + 0.1, true), end = stowStart + stL.T + 0.12;
    scenes.notes = { label: "Notes", aliases: ["notebook", "notes"], duration: end + 0.5, keys: [...sL.keys, ...armOnly(sR.keys), { t: tH + 0.3, hp: 0.12, eyeP: 0.05, look: 0.1 }, { t: tH + 1, hp: 0.34, eyeP: 0.18, lid: 0.25 }, ...writes, ...think, ...writes2, { t: endWrite, hp: 0.05, hy: 0, eyeP: 0, lid: 0, R: W, L: holdL }, ...stL.keys, ...armOnly(stR.keys), { t: end + 0.5, turn: 0, yaw: 0, look: 1 }], events: [...sL.events, ...sR.events, ...stL.events, ...stR.events] };
  }
  {
    const holdR = { x: -0.095, y: 0.5, z: 0.345, px: -0.7, py: -0.6, pz: -0.1, rx: -0.55, ry: -0.45, rz: -0.05 }, Lhold = { follow: 1, x: 0.095, y: 0.5, z: 0.345, px: 0.7, py: -0.6, pz: -0.1, rx: -0.55, ry: 0.45, rz: 0.05, fing: 0.85, ow: 1 }, grip = { handRot: [holdR.rx, holdR.ry, holdR.rz], propRot: [-0.3, Math.PI + 0.55, 0], offset: [0.088, 0.05, 0.035] }, seq = takeOut({ hand: "R", prop: "ksiazka", hold: holdR, grip }), tH = seq.T, stowStart = tH + 13.4, stow = reverseSeq(seq, stowStart), end = stowStart + stow.T, read = [];
    for (let i = 0; i < 14; i++) read.push({ t: tH + 1.8 + i * 0.62, hy: -0.07 + 0.03 * Math.sin(i * 1.3), hp: 0.3 + 0.015 * Math.sin(i * 2.1), eyeY: 0.14 - 0.28 * (i % 3 / 2), eyeP: 0.16, lid: 0.28 });
    scenes.ksiazka = { label: "Książka", aliases: ["book", "ksiazka"], duration: end + 0.5, keys: [...seq.keys, { t: tH, L: Lhold }, { t: tH + 0.9, hp: 0.22, eyeP: 0.1, lid: 0.15, look: 0 }, ...read, { t: tH + 11, hp: 0.3, hy: 0, eyeP: 0.16 }, { t: tH + 12.2, hp: 0.05, hy: 0, eyeP: 0, lid: 0, L: Lhold }, ...stow.keys, { t: stowStart + 0.3, L: { ...PLAIN_L } }, { t: end + 0.5, turn: 0, yaw: 0, look: 1 }], events: [...seq.events, { t: 0, type: "followL", prop: "ksiazka", local: [-0.088, -0.045, 0] }, { t: tH + 0.7, type: "tween", prop: "ksiazka", param: "open", from: 0, to: 1, dur: 1.1 }, { t: tH + 5.6, type: "tween", prop: "ksiazka", param: "flip", from: 0, to: 1, dur: 0.9 }, { t: tH + 9.9, type: "tween", prop: "ksiazka", param: "flip", from: 0, to: 1, dur: 0.9 }, { t: tH + 12, type: "tween", prop: "ksiazka", param: "open", from: 1, to: 0, dur: 1 }, ...stow.events] };
  }
  {
    const holdR = { x: -0.12, y: 0.56, z: 0.34, px: -0.7, py: -0.6, pz: -0.1, rx: -0.5, ry: -0.35, rz: -0.05 }, grip = { handRot: [holdR.rx, holdR.ry, holdR.rz], propRot: [-0.15, 0, 0], offset: [0.12, 0.06, 0.04] }, seq = takeOut({ hand: "R", prop: "sluchawki", hold: holdR, grip }), tH = seq.T, upR = { x: -0.17, y: 0.97, z: 0.1, px: -0.8, py: -0.3, pz: -0.4, rx: -0.2, ry: -0.9, rz: -0.3, fing: 0.9, follow: 0 }, upL = { follow: 0, x: 0.17, y: 0.97, z: 0.1, px: 0.8, py: -0.3, pz: -0.4, rx: -0.2, ry: 0.9, rz: 0.3, fing: 0.8, ow: 1 }, wearT = tH + 1.45, bobs = [];
    for (let i = 0; i < 20; i++) bobs.push({ t: wearT + 1.5 + i * 0.3, hp: 0.06 * (i % 2 ? -1 : 1), hr: 0.1 * Math.sin(i * 1.7), hy: 0.1 * Math.sin(i * 0.9), bob: i % 2 * -0.012, lean: i % 2 * 0.015, roll: 0.03 * Math.sin(i * 1.1), tail: 0.35 * Math.sin(i * 1.5), lid: 0.45 });
    const offT = wearT + 1.5 + 20 * 0.3 + 0.4, stowStart = offT + 2.2, stow = reverseSeq(seq, stowStart), end = stowStart + stow.T;
    scenes.sluchawki = { label: "Słuchawki", aliases: ["headphones", "sluchawki"], duration: end + 0.5, keys: [...seq.keys, { t: tH + 0.2, hp: -0.05 }, { t: tH + 0.9, R: upR, L: upL, hp: -0.12, hy: 0, look: 0 }, { t: wearT, R: { ...upR, y: 0.93, z: 0.085 }, L: { ...upL, y: 0.93, z: 0.085 }, hp: -0.14 }, { t: wearT + 0.45, R: { ...upR, y: 0.9 }, L: { ...upL, y: 0.9, follow: 0 }, hp: -0.1 }, { t: wearT + 1, R: { ...PLAIN_R }, L: { ...PLAIN_L }, hp: 0 }, ...bobs, { t: offT - 0.3, hp: 0, hr: 0, hy: 0, bob: 0, lean: 0, roll: 0, tail: 0, lid: 0, R: { ...PLAIN_R }, L: { ...PLAIN_L } }, { t: offT, R: { ...upR, y: 0.92, z: 0.085, fing: 0.2 }, L: { ...upL, y: 0.92, z: 0.085, follow: 0, fing: 0.2 }, hp: -0.1 }, { t: offT + 0.5, R: { ...upR, y: 0.97, z: 0.1, fing: 0.95 }, L: { ...upL, follow: 0 }, hp: -0.14 }, { t: stowStart - 0.5, R: holdR, L: { ...PLAIN_L }, hp: 0 }, ...stow.keys, { t: stowStart + 0.3, L: { ...PLAIN_L } }, { t: end + 0.5, turn: 0, yaw: 0, look: 1 }], events: [...seq.events, { t: wearT, type: "mount", prop: "sluchawki", bone: "head", blend: 0.4 }, { t: offT + 0.15, type: "unmount", prop: "sluchawki", hand: "R", blend: 0.4, grip }, ...stow.events] };
  }
  {
    const holdG = { x: -0.06, y: 0.7, z: 0.3, px: -0.7, py: -0.6, pz: -0.1, rx: -0.9, ry: -0.5, rz: -0.1 }, gripG = { handRot: [holdG.rx, holdG.ry, holdG.rz], propRot: [0, 0, 0], offset: [0.04, 0.02, 0.04] }, sG = takeOut({ hand: "R", prop: "okulary", hold: holdG, grip: gripG, speed: 1.15 }), tG = sG.T, faceR = { x: -0.07, y: 0.9, z: 0.25, px: -0.7, py: -0.3, pz: -0.4, rx: -0.9, ry: -0.7, rz: -0.1, fing: 0.9, follow: 0 }, putOn = tG + 1, restAfter = putOn + 1, newsStart = putOn + 2, holdNR = { x: -0.13, y: 0.64, z: 0.34, px: -0.7, py: -0.6, pz: -0.1, rx: -0.8, ry: -0.35, rz: -0.05 }, holdNL = mirrorArm(holdNR), gripN = { handRot: [holdNL.rx, holdNL.ry, holdNL.rz], propRot: [-0.22, Math.PI, 0], offset: [-0.125, 0.07, 0.04] }, sN = takeOut({ hand: "L", prop: "gazeta", hold: holdNL, grip: gripN, t0: newsStart }), tN = newsStart + sN.T, readStart = tN + 0.5, readEnd = readStart + 10, Rread = { ...holdNR, follow: 1, fing: 0.85, ow: 1 }, reading = [];
    for (let i = 0; i < 16; i++) reading.push({ t: readStart + 0.3 + i * 0.62, hy: 0.05 * Math.sin(i * 1.3) + 0.03, hp: 0.22 + 0.025 * Math.sin(i * 2.3), hr: 0.03 * Math.sin(i * 0.8), eyeY: 0.14 * Math.sin(i * 2), eyeP: 0.14, lid: 0.22 });
    const stowStartN = readEnd + 0.4, stowN = reverseSeq(sN, stowStartN), endN = stowStartN + stowN.T, offStart = endN + 4, stowG = reverseSeq(sG, offStart + 1), endAll = offStart + 1 + stowG.T;
    scenes.gazeta = { label: "Gazeta i okulary", aliases: ["newspaper", "gazeta"], duration: endAll + 0.5, keys: [...sG.keys, { t: tG + 0.4, hp: -0.04, look: 0 }, { t: tG + 0.9, R: faceR, hp: -0.06, lid: 0 }, { t: putOn, R: faceR, hp: -0.06 }, { t: putOn + 0.4, R: { ...faceR, y: 0.925 }, hp: -0.04 }, { t: restAfter, R: { ...PLAIN_R }, L: { ...PLAIN_L }, hp: 0, look: 0.8 }, ...sN.keys, { t: tN, R: Rread }, { t: readStart, R: Rread, hp: 0.12, look: 0.1 }, ...reading, { t: readEnd, R: Rread, hp: 0.05, hy: 0, eyeP: 0, lid: 0, hr: 0 }, ...stowN.keys.map((k, i) => i === 0 ? { ...k, R: { ...Rread } } : k), { t: endN + 0.4, R: { ...PLAIN_R } }, { t: offStart, hy: 0, look: 1 }, { t: offStart + 0.45, R: { ...faceR, fing: 0.2 }, hp: -0.06, look: 0 }, { t: offStart + 0.9, R: { ...faceR, y: 0.89, z: 0.26, fing: 0.95 }, hp: -0.04 }, ...stowG.keys, { t: endAll + 0.5, turn: 0, yaw: 0, look: 1 }], events: [...sG.events, { t: putOn + 0.1, type: "mount", prop: "okulary", bone: "head", blend: 0.3 }, ...sN.events, { t: newsStart, type: "followR", prop: "gazeta", local: [0.125, -0.025, 0] }, { t: newsStart + 2, type: "tween", prop: "gazeta", param: "unfold", from: 0, to: 1, dur: 1 }, { t: readEnd + 0.1, type: "tween", prop: "gazeta", param: "unfold", from: 1, to: 0, dur: 0.9 }, ...stowN.events, { t: offStart + 0.85, type: "unmount", prop: "okulary", hand: "R", blend: 0.3, grip: gripG }, ...stowG.events] };
  }
  {
    const up = { x: -0.19, y: 0.88, z: 0.2, px: -0.8, py: -0.2, pz: -0.5, rx: -0.35, ry: -0.55, rz: -0.1, fing: 0.1, follow: 0, ow: 1, ik: 1 }, keys = [{ t: 0, R: { ...PLAIN_R } }, { t: 0.6, R: { ...up }, hp: -0.05, lean: -0.02, hy: 0 }];
    let t = 0.85;
    for (let i = 0; i < 7; i++) {
      const sg = i % 2 ? 1 : -1;
      keys.push({ t, R: { ...up, x: up.x + sg * 0.02, rz: sg * 0.5, ry: up.ry + sg * 0.1 }, tail: 0.3 * sg, hr: 0.04 * sg }), t += 0.24;
    }
    keys.push({ t: t + 0.1, R: { ...up }, tail: 0, hr: 0 }), keys.push({ t: t + 0.9, R: { ...PLAIN_R }, hp: 0, lean: 0 }), scenes.powitanie = { label: "Powitanie", aliases: ["wave", "powitanie", "hello"], duration: t + 1.2, keys, events: [] };
  }
  for (const sc of Object.values(scenes)) sc.keys.push({ t: sc.duration, ...REST, L: { ...REST_ARM_L }, R: { ...REST_ARM_R } });
  const pace = 1.25;
  for (const sc of Object.values(scenes)) {
    sc.duration *= pace;
    for (const key of sc.keys) key.t *= pace;
    for (const event of sc.events) {
      event.t *= pace;
      if (event.dur != null) event.dur *= pace;
      if (event.blend != null) event.blend *= pace;
    }
    sc.keys.sort((a, b) => a.t - b.t);
    sc.events.sort((a, b) => a.t - b.t);
    sc.chans = compileKeys(sc.keys);
  }
  return scenes;
}
