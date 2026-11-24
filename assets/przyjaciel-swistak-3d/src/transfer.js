import * as THREE from "../vendor/three.module.js";
import { makePose } from "./scenes.js";
const ease = (t) => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};
export class TransferAct {
  constructor(actor) {
    this.actor = actor;
    this.phase = "idle";
    this.rest = makePose();
    this.paper = actor.player.props.przelew;
    this.pencil = actor.player.props.olowek;
    this.follow = { L: null, R: null };
    this.point = new THREE.Vector3();
    this.offset = new THREE.Vector3();
    this.hand = new THREE.Vector3();
    this.writeFollow = { obj: this.paper, local: this.point };
    this.roll = 0;
    this.ink = 0;
    this.writeUntil = 0;
  }
  get active() {
    return this.phase !== "idle";
  }
  transition(phase) {
    this.phase = phase;
    this.started = this.actor.clock;
  }
  resetPose(pose) {
    for (const key of Object.keys(this.rest)) if (key !== "arm") pose[key] = this.rest[key];
    for (const side of ["L", "R"]) Object.assign(pose.arm[side], this.rest.arm[side]);
  }
  attach(prop, hand, pos, rot, duration = 0.7) {
    const s = prop.userData.base;
    this.actor.player.retarget(prop, this.actor.model.bones["hand" + hand], { pos: new THREE.Vector3(...pos).multiplyScalar(s), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, "YXZ")), scale: new THREE.Vector3(s, s, s) }, duration);
  }
  enter() {
    const a = this.actor;
    a.queue = [];
    a.pendingReaction = null;
    a.reaction = null;
    a.player.finishNow();
    this.resetPose(a.player.pose);
    this.roll = 0;
    this.ink = 0;
    this.closeAfter = false;
    this.wrapAfter = false;
    this.paper.userData.setInk(0);
    this.paper.userData.setRoll(0);
    for (const [prop, side] of [[this.paper, "L"], [this.pencil, "R"]]) {
      a.model.anchors["pocket" + side].add(prop);
      prop.position.set(0, 0, 0);
      prop.quaternion.identity();
      prop.scale.setScalar(0.35 * prop.userData.base);
    }
    this.attach(this.paper, "L", [-0.05, 0.045, 0.03], [1.25, 0, 0], 1);
    this.attach(this.pencil, "R", [0, -0.01, 0.02], [-1.1, 0, 0], 1);
    this.transition("extracting");
  }
  act(action) {
    if (this.actor.reduced || this.actor.hidden) return false;
    if (["editing", "typing"].includes(action)) {
      if (!this.active || this.phase === "stowing") this.enter();
      this.wrapAfter = false;
      this.closeAfter = false;
      if (["rolling", "packed"].includes(this.phase)) {
        this.fromRoll = this.roll;
        this.transition("unrolling");
        this.attach(this.pencil, "R", [0, -0.01, 0.02], [-1.1, 0, 0], 0.5);
      }
      if (action === "typing") this.writeUntil = this.actor.clock + 1.1;
    } else if (["review", "send", "success"].includes(action)) {
      if (!this.active) this.enter();
      this.wrapAfter = true;
      this.closeAfter = action === "success" || this.closeAfter;
      if (["writing", "unrolling"].includes(this.phase)) {
        this.fromRoll = this.roll;
        this.transition("rolling");
      }
      if (this.phase === "packed" && this.closeAfter) this.stow();
    }
    this.actor.startLoop();
    return true;
  }
  stow() {
    this.transition("stowing");
    for (const [prop, side] of [[this.paper, "L"], [this.pencil, "R"]]) {
      const s = 0.35 * prop.userData.base;
      this.actor.player.retarget(prop, this.actor.model.anchors["pocket" + side], { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), scale: new THREE.Vector3(s, s, s) }, 0.75, () => prop.visible = false);
    }
  }
  cancel() {
    this.phase = "idle";
    this.roll = 0;
    this.ink = 0;
    this.writeUntil = 0;
    this.wrapAfter = false;
    this.closeAfter = false;
    this.paper.userData.setInk(0);
    this.follow.R = null;
    this.paper.visible = false;
    this.pencil.visible = false;
    this.paper.userData.setRoll(0);
    this.actor.player.blends.delete(this.paper);
    this.actor.player.blends.delete(this.pencil);
    this.paper.userData.blend = null;
    this.pencil.userData.blend = null;
    this.resetPose(this.actor.player.pose);
  }
  apply(pose, dt) {
    const a = this.actor;
    let t = a.clock - this.started;
    this.resetPose(pose);
    let weight = 1;
    if (this.phase === "extracting") {
      weight = ease(t / 1.15);
      if (t >= 1.15) {
        this.transition(this.wrapAfter ? "rolling" : "writing");
        this.fromRoll = 0;
        t = 0;
      }
    }
    if (this.phase === "unrolling") {
      this.roll = this.fromRoll * (1 - ease(t / 0.8));
      if (t >= 0.8) this.transition("writing");
    }
    if (this.phase === "rolling") {
      this.roll = this.fromRoll + (1 - this.fromRoll) * ease(t / 1.35);
      if (t > 0.25) this.pencil.visible = false;
      if (t >= 1.35) {
        this.transition("packed");
        if (this.closeAfter) {
          this.stow();
          t = 0;
        }
      }
    }
    if (this.phase === "stowing") {
      weight = 1 - ease(t / 0.9);
      if (t >= 0.9) {
        this.cancel();
        this.resetPose(pose);
        return;
      }
    }
    this.paper.userData.setRoll(this.roll);
    const writing = this.phase === "writing" && a.clock < this.writeUntil, stroke = writing ? Math.sin(a.clock * 15) : 0;
    if (writing) {
      this.ink = Math.min(1, this.ink + dt * 0.13);
      this.paper.userData.ink = this.ink;
      this.paper.userData.setInk(this.ink);
    }
    const L = { x: 0.105, y: 0.505, z: 0.34, rx: -0.75, ry: 0.35, rz: 0 }, R = { x: -0.03 + stroke * 9e-3, y: 0.585, z: 0.37, rx: -0.95, ry: -0.35, rz: 0 };
    if (["rolling", "packed"].includes(this.phase)) {
      R.x = -0.055;
      R.y = 0.54 + Math.sin(Math.min(1, t / 1.35) * Math.PI * 4) * 0.012;
      R.z = 0.36;
      L.rx = -0.75 + this.roll * 0.22;
    }
    for (const [side, target] of [["L", L], ["R", R]]) for (const [key, value] of Object.entries(target)) pose.arm[side][key] += (value - pose.arm[side][key]) * weight;
    for (const side of ["L", "R"]) pose.arm[side].ow += (1 - pose.arm[side].ow) * weight;
    pose.hp = 0.28 * weight;
    pose.eyeP = 0.12 * weight;
    pose.look = 1 - weight;
    pose.arm.L.fing += (0.7 - pose.arm.L.fing) * weight;
    pose.arm.R.fing += ((this.pencil.visible ? 0.8 : 0.3) - pose.arm.R.fing) * weight;
    this.follow.R = null;
    if (this.phase === "writing") {
      this.paper.updateWorldMatrix(true, false);
      this.pencil.updateWorldMatrix(true, false);
      this.pencil.localToWorld(this.offset.copy(this.pencil.userData.tipLocal));
      this.actor.model.bones.handR.getWorldPosition(this.hand);
      this.offset.sub(this.hand);
      this.point.set(-0.02 + stroke * 9e-3, 0.015, -1e-3);
      this.paper.localToWorld(this.point);
      this.point.sub(this.offset);
      this.paper.worldToLocal(this.point);
      this.follow.R = this.writeFollow;
      pose.arm.R.follow = weight;
    }
  }
}
