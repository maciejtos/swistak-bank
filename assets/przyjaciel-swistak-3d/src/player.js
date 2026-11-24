import * as THREE from "../vendor/three.module.js";
import { buildScenes, makePose } from "./scenes.js";
import { sampleChannels } from "./scenes.js";
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ease = (t) => (t = Math.min(1, Math.max(0, t)), t * t * (3 - 2 * t)), MOUNT = { sluchawki: { pos: [0, 0.08, -0.012], rot: [0, 0, 0], scale: 1.8 }, okulary: { pos: null, rot: [0, 0, 0], scale: 1 } }, BASE_SCALE = { przelew: 1.6, aparat: 1.6, notes: 1.6, olowek: 1.6, ksiazka: 1.6, gazeta: 1.3, sluchawki: 1, okulary: 1 }, POCKET_SCALE = 0.35, POCKET_OF = { przelew: "pocketL", aparat: "pocketR", olowek: "pocketR", ksiazka: "pocketR", sluchawki: "pocketR", okulary: "pocketR", notes: "pocketL", gazeta: "pocketL" };
export class Player {
  constructor({ model, props, onFlash }) {
    this.model = model, this.props = props, this.onFlash = onFlash || (() => {
    }), this.scenes = buildScenes(), this.pose = makePose(), this.scene = null, this.t = 0, this.evIdx = 0, this.tweens = [], this.blends = /* @__PURE__ */ new Set(), this.follow = { L: null, R: null }, this.flashV = 0, this.timeScale = 1, this.onEnd = null;
    for (const [name, p] of Object.entries(props)) p.visible = false, p.userData.base = BASE_SCALE[name] ?? 1, model.anchors[POCKET_OF[name]].add(p), p.position.set(0, 0, 0), p.scale.setScalar(POCKET_SCALE * p.userData.base);
    props.aparat.userData.flashMat.emissiveIntensity = 0.15;
  }
  get active() {
    return !!this.scene;
  }
  get sceneName() {
    return this.scene ? this.scene.name : null;
  }
  resolve(name) {
    if (this.scenes[name]) return name;
    for (const [k, s] of Object.entries(this.scenes)) if (s.aliases && s.aliases.includes(String(name).toLowerCase())) return k;
    return null;
  }
  start(name, onEnd) {
    const key = this.resolve(name);
    return key ? (this.finishNow(), this.scene = this.scenes[key], this.scene.name = key, this.t = 0, this.evIdx = 0, this.timeScale = 1, this.onEnd = onEnd || null, true) : false;
  }
  rush(k = 3.5) {
    this.scene && (this.timeScale = k);
  }
  finishNow() {
    this.scene && (this.t = this.scene.duration + 1, this.fireEvents(), this.endScene());
  }
  endScene() {
    const cb = this.onEnd;
    this.scene = null, this.timeScale = 1, this.onEnd = null, this.follow.L = this.follow.R = null, this.tweens.length = 0;
    for (const p of Object.values(this.props)) p.userData.blend && this.completeBlend(p);
    for (const p of Object.values(this.props)) {
      p.visible = false;
      p.userData.setOpen?.(0);
      p.userData.setUnfold?.(0);
      if (p.userData.flip) p.userData.flip.visible = false;
    }
    this.flashV = 0;
    this.props.aparat.userData.flashMat.emissiveIntensity = 0.15;
    this.pose = makePose(), cb && cb();
  }
  handBone(h) {
    return h === "L" ? this.model.bones.handL : this.model.bones.handR;
  }
  retarget(p, newParent, to, dur, onDone) {
    p.visible = true, p.updateWorldMatrix(true, false), newParent.updateWorldMatrix(true, false), newParent.attach(p), p.userData.blend = { t: 0, dur: Math.max(0.01, dur), onDone, fp: p.position.clone(), fq: p.quaternion.clone(), fs: p.scale.clone(), tp: to.pos, tq: to.quat, ts: to.scale }, this.blends.add(p);
  }
  completeBlend(p) {
    const b = p.userData.blend;
    b && (p.position.copy(b.tp), p.quaternion.copy(b.tq), p.scale.copy(b.ts), p.userData.blend = null, this.blends.delete(p), b.onDone && b.onDone());
  }
  gripTarget(grip, p) {
    const b = p.userData.base;
    return { pos: V(...grip.offset).multiplyScalar(b), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(...grip.propRot, "YXZ")), scale: V(b, b, b) };
  }
  handleEvent(e) {
    const p = this.props[e.prop];
    switch (e.type) {
      case "followL":
      case "followR": {
        this.follow[e.type.slice(-1)] = { obj: p, local: V(...e.local) };
        break;
      }
      case "grab": {
        this.retarget(p, this.handBone(e.hand), this.gripTarget(e.grip, p), e.blend ?? 0.3);
        break;
      }
      case "stow": {
        const anchor = this.model.anchors[POCKET_OF[e.prop]];
        this.retarget(p, anchor, { pos: V(0, 0, 0), quat: new THREE.Quaternion(), scale: V(1, 1, 1).multiplyScalar(POCKET_SCALE * p.userData.base) }, e.blend ?? 0.3, () => {
          p.visible = false;
        });
        break;
      }
      case "mount": {
        const m = MOUNT[e.prop], pos = m.pos ? V(...m.pos) : p.userData.mountPos.clone();
        this.retarget(p, this.model.bones.head, { pos, quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(...m.rot)), scale: V(m.scale, m.scale, m.scale) }, e.blend ?? 0.3);
        break;
      }
      case "unmount": {
        const g = this.gripTarget(e.grip, p);
        this.retarget(p, this.handBone(e.hand), g, e.blend ?? 0.3);
        break;
      }
      case "tween": {
        this.tweens.push({ prop: p, param: e.param, from: e.from, to: e.to, dur: e.dur, t: 0 });
        break;
      }
      case "flash": {
        this.flashV = 1, this.onFlash(p);
        break;
      }
      default:
        break;
    }
  }
  fireEvents() {
    const evs = this.scene.events;
    for (; this.evIdx < evs.length && evs[this.evIdx].t <= this.t; ) this.handleEvent(evs[this.evIdx++]);
  }
  applyTween(tw, u) {
    const v = tw.from + (tw.to - tw.from) * ease(u), ud = tw.prop.userData;
    tw.param === "open" ? ud.setOpen(v) : tw.param === "unfold" ? ud.setUnfold(v) : tw.param === "flip" && (ud.flip.visible = v > 1e-3 && v < 0.999, ud.flip.rotation.y = -Math.PI * v, ud.flip.position.z = ud.T / 2 + 2e-3 + Math.sin(Math.PI * v) * 0.02);
  }
  update(dt) {
    dt *= this.timeScale, this.scene && (this.t += dt, sampleChannels(this.scene.chans, Math.min(this.t, this.scene.duration), this.pose), this.fireEvents());
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i];
      tw.t += dt;
      const u = Math.min(1, tw.t / tw.dur);
      this.applyTween(tw, u), u >= 1 && this.tweens.splice(i, 1);
    }
    if (this.blends.size) for (const p of [...this.blends]) {
      const b = p.userData.blend;
      b.t += dt;
      const u = ease(b.t / b.dur);
      p.position.lerpVectors(b.fp, b.tp, u), p.quaternion.slerpQuaternions(b.fq, b.tq, u), p.scale.lerpVectors(b.fs, b.ts, u), b.t >= b.dur && this.completeBlend(p);
    }
    return this.flashV > 0 && (this.flashV = Math.max(0, this.flashV - dt * 5), this.props.aparat.userData.flashMat.emissiveIntensity = 0.15 + this.flashV * 3), this.scene && this.t >= this.scene.duration && this.endScene(), this.pose;
  }
}
