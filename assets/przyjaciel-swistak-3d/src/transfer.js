import * as THREE from "../vendor/three.module.js";
import { makePose } from "./scenes.js";
const ease = (t) => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};
const ARM_FIELDS = ["x", "y", "z", "rx", "ry", "rz"];
const TRANSFER_SPEED = 0.8;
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
    this.restKeys = Object.keys(this.rest).filter((key) => key !== "arm");
    this.leftTarget = { x: 0.105, y: 0.505, z: 0.34, rx: -0.75, ry: 0.35, rz: 0 };
    this.rightTarget = { x: -0.03, y: 0.585, z: 0.37, rx: -0.95, ry: -0.35, rz: 0 };
    this.armStart = { x: -0.03, y: 0.585, z: 0.37 };
    this.previousArm = { x: 0, y: 0, z: 0 };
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
  captureArm(arm = this.actor.player.pose.arm.R) {
    this.armStart.x = arm.x;
    this.armStart.y = arm.y;
    this.armStart.z = arm.z;
  }
  resetPose(pose) {
    for (const key of this.restKeys) pose[key] = this.rest[key];
    Object.assign(pose.arm.L, this.rest.arm.L);
    Object.assign(pose.arm.R, this.rest.arm.R);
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
    this.fadeFollow = false;
    this.pencilPutAway = false;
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
        this.captureArm();
        this.transition("unrolling");
        this.pencilPutAway = false;
        this.attach(this.pencil, "R", [0, -0.01, 0.02], [-1.1, 0, 0], 0.8);
      }
      if (action === "typing") this.writeUntil = this.actor.clock + 1.4;
    } else if (["review", "send", "success"].includes(action)) {
      if (!this.active) this.enter();
      this.wrapAfter = true;
      this.closeAfter = action === "success" || this.closeAfter;
      if (["writing", "unrolling"].includes(this.phase)) {
        this.fromRoll = this.roll;
        this.captureArm();
        this.fadeFollow = this.phase === "writing" ? this.actor.player.pose.arm.R.follow : 0;
        this.transition("rolling");
        this.pencilPutAway = false;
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
    this.fadeFollow = false;
    this.closeAfter = false;
    this.pencilPutAway = false;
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
    let t = (a.clock - this.started) * TRANSFER_SPEED;
    this.previousArm.x = pose.arm.R.x;
    this.previousArm.y = pose.arm.R.y;
    this.previousArm.z = pose.arm.R.z;
    this.resetPose(pose);
    let weight = 1;
    if (this.phase === "extracting") {
      weight = ease(t / 1.15);
      if (t >= 1.15) {
        if (this.wrapAfter) this.captureArm(this.previousArm);
        this.transition(this.wrapAfter ? "rolling" : "writing");
        this.pencilPutAway = false;
        this.fromRoll = 0;
        t = 0;
      }
    }
    if (this.phase === "unrolling") {
      this.roll = this.fromRoll * (1 - ease(t / 0.8));
      if (t >= 0.8) {
        this.transition("writing");
        t = 0;
      }
    }
    if (this.phase === "rolling") {
      this.roll = this.fromRoll + (1 - this.fromRoll) * ease(t / 1.35);
      if (t >= 0.75 && !this.pencilPutAway) {
        this.pencilPutAway = true;
        const s = 0.35 * this.pencil.userData.base;
        this.actor.player.retarget(this.pencil, a.model.anchors.pocketR, { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), scale: new THREE.Vector3(s, s, s) }, 0.35, () => this.pencil.visible = false);
      }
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
    const writing = this.phase === "writing" && a.clock < this.writeUntil, stroke = writing ? Math.sin(a.clock * 11) : 0;
    if (writing) {
      this.ink = Math.min(1, this.ink + dt * 0.13);
      this.paper.userData.ink = this.ink;
      this.paper.userData.setInk(this.ink);
    }
    const L = this.leftTarget, R = this.rightTarget;
    L.rx = -0.75;
    R.x = -0.03 + stroke * 9e-3;
    R.y = 0.585;
    R.z = 0.37;
    if (["rolling", "packed"].includes(this.phase)) {
      const away = this.phase === "packed" ? 1 : ease(t / 0.8);
      R.x = this.armStart.x + (-0.28 - this.armStart.x) * away;
      R.y = this.armStart.y + (0.365 - this.armStart.y) * away;
      R.z = this.armStart.z + (0.19 - this.armStart.z) * away;
      L.rx = -0.75 + this.roll * 0.22;
    } else if (this.phase === "unrolling") {
      const back = ease(t / 0.8);
      R.x = this.armStart.x + (R.x - this.armStart.x) * back;
      R.y = this.armStart.y + (R.y - this.armStart.y) * back;
      R.z = this.armStart.z + (R.z - this.armStart.z) * back;
    } else if (this.phase === "stowing") {
      R.x = -0.28;
      R.y = 0.365;
      R.z = 0.19;
    }
    for (const key of ARM_FIELDS) {
      pose.arm.L[key] += (L[key] - pose.arm.L[key]) * weight;
      pose.arm.R[key] += (R[key] - pose.arm.R[key]) * weight;
    }
    pose.arm.L.ow += (1 - pose.arm.L.ow) * weight;
    pose.arm.R.ow += (1 - pose.arm.R.ow) * weight;
    pose.hp = 0.28 * weight;
    pose.eyeP = 0.12 * weight;
    pose.look = 1 - weight;
    pose.arm.L.fing += (0.7 - pose.arm.L.fing) * weight;
    pose.arm.R.fing += ((this.pencil.visible ? 0.8 : 0.3) - pose.arm.R.fing) * weight;
    this.follow.R = null;
    if (this.phase === "rolling" && this.fadeFollow > 0 && t < 0.2 && this.pencil.visible) {
      this.follow.R = this.writeFollow;
      pose.arm.R.follow = this.fadeFollow * (1 - ease(t / 0.2));
    }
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
      pose.arm.R.follow = weight * ease(t / 0.45);
    }
  }
}
