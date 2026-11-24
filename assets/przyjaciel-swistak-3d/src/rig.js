import * as THREE from "../vendor/three.module.js";
import { armPositions, legPositions, boneWorldPositions } from "./model.js";
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), SIDES = ["L", "R"], RIGHT_FIRST = ["R", "L"], _v5 = V(), _v6 = V(), _v7 = V(), _v8 = V(), _v9 = V(), _v10 = V(), _v11 = V(), _v12 = V(), _v13 = V(), _v14 = V(), _q4 = Q(), _q5 = Q(), _q6 = Q(), _v1 = V(), _v2 = V(), _v3 = V(), _v4 = V(), _q1 = Q(), _q2 = Q(), _q3 = Q(), _e = new THREE.Euler();
const wristIdentity = Q(), wristTwist = Q(), wristSwing = Q(), wristInverse = Q();
export class Rig {
  constructor(model) {
    this.m = model, this.b = model.bones, this.wp = boneWorldPositions(), this.hipsBind = this.b.hips.position.clone(), this.spine1Scale = V(1, 1, 1);
    const lL = legPositions(1), lR = legPositions(-1);
    this.feet = { L: { target: lL.ankle.clone(), a: this.b.thighL, bone: this.b.shinL, c: this.b.footL, pole: V(0, 0.2, 1), toe: lL.toe }, R: { target: lR.ankle.clone(), a: this.b.thighR, bone: this.b.shinR, c: this.b.footR, pole: V(0, 0.2, 1), toe: lR.toe } };
    const mk = (A, B, C) => ({ A, B, C, dirA: B.position.clone().normalize(), dirB: C.position.clone().normalize(), l1: B.position.length(), l2: C.position.length(), bendNormal: V(), hasBend: false });
    this.ik = { armL: mk(this.b.upperL, this.b.foreL, this.b.handL), armR: mk(this.b.upperR, this.b.foreR, this.b.handR), legL: mk(this.b.thighL, this.b.shinL, this.b.footL), legR: mk(this.b.thighR, this.b.shinR, this.b.footR) };
    const hd = armPositions(1).hd;
    this.curlAxis = { L: hd.clone().cross(V(-1, 0, 0)).normalize(), R: hd.clone().cross(V(1, 0, 0)).normalize() }, this.maxJoint = 14, this.speedScale = 1, this.lastTurn = 0, this.stepLift = 0, this.footPhase = 0;
  }
  solve(ik, target, poleWorld, weight = 1, lim = 1 / 0) {
    const { A, B, C, dirA, dirB, l1, l2 } = ik;
    if (weight <= 0) return;
    A.parent.updateWorldMatrix(true, false);
    const pA = A.getWorldPosition(_v1), toT = _v2.copy(target).sub(pA);
    let d = toT.length();
    const maxD = (l1 + l2) * 0.999, minD = Math.abs(l1 - l2) * 1.02 + 1e-4;
    d = Math.min(maxD, Math.max(minD, d));
    if (toT.lengthSq() < 1e-12) {
      C.getWorldPosition(toT).sub(pA);
      if (toT.lengthSq() < 1e-12) toT.set(0, -1, 0);
    }
    const dirAT = toT.normalize(), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), n = _v3.copy(poleWorld);
    n.addScaledVector(dirAT, -n.dot(dirAT));
    if (n.lengthSq() < 1e-4 && ik.hasBend) n.copy(ik.bendNormal).addScaledVector(dirAT, -ik.bendNormal.dot(dirAT));
    if (n.lengthSq() < 1e-8) {
      if (Math.abs(dirAT.x) < 0.7) n.set(1, 0, 0);
      else n.set(0, 1, 0);
      n.addScaledVector(dirAT, -n.dot(dirAT));
    }
    n.normalize();
    ik.bendNormal.copy(n);
    ik.hasBend = true;
    const elbow = _v4.copy(pA).addScaledVector(dirAT, a).addScaledVector(n, h), reach = _v5.copy(pA).addScaledVector(dirAT, d), qPar = A.parent.getWorldQuaternion(_q1), dL = _v6.copy(elbow).sub(pA).normalize().applyQuaternion(_q2.copy(qPar).invert()), qA = _q3.setFromUnitVectors(dirA, dL);
    weight < 1 ? A.quaternion.slerp(qA, weight) : lim < 10 ? A.quaternion.rotateTowards(qA, lim) : A.quaternion.copy(qA), A.updateMatrixWorld(true);
    const qAw = A.getWorldQuaternion(_q1), dL2 = _v7.copy(reach).sub(B.getWorldPosition(_v4)).normalize().applyQuaternion(_q2.copy(qAw).invert()), qB = _q3.setFromUnitVectors(dirB, dL2);
    weight < 1 ? B.quaternion.slerp(qB, weight) : lim < 10 ? B.quaternion.rotateTowards(qB, lim) : B.quaternion.copy(qB), B.updateMatrixWorld(true);
  }
  limitWrist(q, axis) {
    if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    const projection = q.x * axis.x + q.y * axis.y + q.z * axis.z;
    wristTwist.set(axis.x * projection, axis.y * projection, axis.z * projection, q.w);
    if (wristTwist.lengthSq() < 1e-10) wristTwist.identity();
    else wristTwist.normalize();
    wristSwing.copy(q).multiply(wristInverse.copy(wristTwist).invert());
    const swingAngle = wristSwing.angleTo(wristIdentity);
    if (swingAngle > 1) wristSwing.slerp(wristIdentity, 1 - 1 / swingAngle);
    const twistAngle = Math.max(-1.15, Math.min(1.15, 2 * Math.atan2(projection, q.w)));
    wristTwist.setFromAxisAngle(axis, twistAngle);
    q.copy(wristSwing).multiply(wristTwist).normalize();
    const angle = q.angleTo(wristIdentity);
    if (angle > 1.5) q.slerp(wristIdentity, 1 - 1.5 / angle);
    return q;
  }
  apply(pose, idle, dt, followTargets) {
    const b = this.b, P = pose;
    b.root.rotation.set(0, (P.rest ?? 0) + P.turn, 0);
    const lean = P.lean + idle.leanExtra;
    b.hips.position.set(this.hipsBind.x + P.sway + idle.swayX, this.hipsBind.y + P.bob + idle.bob, this.hipsBind.z), b.hips.rotation.set(lean * 0.25, P.yaw * 0.25 + idle.hipYaw, P.roll * 0.55 + idle.hipRoll, "YXZ"), b.spine1.rotation.set(lean * 0.35 + idle.breathPitch, P.yaw * 0.35, P.roll * 0.25, "YXZ"), b.spine2.rotation.set(lean * 0.4 + idle.breathPitch * 0.6, P.yaw * 0.4, P.roll * 0.2, "YXZ"), b.spine1.scale.set(1 + idle.breath * 0.02, 1, 1 + idle.breath * 0.026);
    const hy = P.hy + idle.hy, hp = P.hp + idle.hp, hr = P.hr + idle.hr;
    b.neck.rotation.set(hp * 0.35, hy * 0.4, hr * 0.3, "YXZ"), b.head.rotation.set(hp * 0.65, hy * 0.6, hr * 0.7, "YXZ"), b.earL.rotation.set(0, 0, -0.1 + idle.earL), b.earR.rotation.set(0, 0, 0.1 - idle.earR), b.tail1.rotation.set(0, P.tail + idle.tail, 0), b.tail2.rotation.set(0, (P.tail + idle.tail) * 0.8 + idle.tail2, 0), b.tail3.rotation.set(0, (P.tail + idle.tail) * 0.8 + idle.tail2 * 1.2, 0);
    const E = this.m.eyes;
    for (const k of SIDES) {
      const e = E[k];
      e.gaze.rotation.set(-(idle.eyeP + P.eyeP), idle.eyeY + P.eyeY, 0, "YXZ");
      const droop = P.lid, open = e.openRot + droop * 0.55, blink = Math.min(1, Math.max(0, idle.blink));
      e.lid.rotation.x = open + (Math.PI / 2 - open) * blink;
    }
    this.m.group.updateMatrixWorld(true);
    const lift = this.updateStep(P.turn, dt);
    for (const k of SIDES) {
      const f = this.feet[k], tgt = _v8.copy(f.target), side = k === "L" ? 1 : -1, l = lift * (Math.sin(this.footPhase + (side > 0 ? 0 : Math.PI)) * 0.5 + 0.5);
      tgt.y += l * 0.035;
      const tw = b.root.localToWorld(tgt), poleW = _v9.set(0, 0.15, 1).applyQuaternion(b.root.getWorldQuaternion(_q1));
      this.solve(this.ik["leg" + k], tw, poleW, 1);
      const qB = f.bone.getWorldQuaternion(_q2), qRoot = b.root.getWorldQuaternion(_q3);
      f.c.quaternion.copy(qB.invert().multiply(qRoot)), f.c.updateMatrixWorld(true);
    }
    const s2 = b.spine2;
    s2.updateWorldMatrix(true, false);
    const s2q = s2.getWorldQuaternion(_q4), first = !this.armInit;
    this.armInit = true;
    const kk = first || dt <= 0 ? 1 : 1 - Math.exp(-dt * 16), lim = first || dt <= 0 ? 1 / 0 : this.maxJoint * dt * (this.speedScale || 1);
    this.pole = this.pole || {}, this.handQ = this.handQ || {}, this.fingV = this.fingV || {};
    const order = P.arm.L.follow > 1e-3 && P.arm.R.follow <= 1e-3 ? RIGHT_FIRST : SIDES;
    for (const k of order) {
      const arm = P.arm[k], tgtLocal = _v10.set(arm.x, arm.y, arm.z).sub(this.wp.spine2), tw = s2.localToWorld(_v11.copy(tgtLocal)), poleL = _v12.set(arm.px, arm.py, arm.pz), pole = this.pole[k] || (this.pole[k] = poleL.clone());
      pole.lerp(poleL, kk);
      const poleW = _v13.copy(pole).applyQuaternion(s2q), fo = followTargets && followTargets[k];
      fo && fo.obj.visible && arm.follow > 1e-3 && (fo.obj.updateWorldMatrix(true, false), tw.lerp(fo.obj.localToWorld(_v14.copy(fo.local)), arm.follow)), this.solve(this.ik["arm" + k], tw, poleW, arm.ik, lim);
      const hand = this.ik["arm" + k].C, qFore = this.ik["arm" + k].B.getWorldQuaternion(_q2);
      _e.set(arm.rx, arm.ry, arm.rz, "YXZ");
      const qDes = _q3.copy(s2q).multiply(_q5.setFromEuler(_e)), qLocal = qFore.invert().multiply(qDes), tq = _q6.identity().slerp(qLocal, arm.ow), hq = this.handQ[k] || (this.handQ[k] = tq.clone());
      this.limitWrist(tq, this.ik["arm" + k].dirB);
      if (first || dt <= 0) hq.copy(tq);
      else hq.rotateTowards(tq, 10 * dt * (this.speedScale || 1));
      hand.quaternion.copy(hq), hand.updateMatrixWorld(true);
      const fing = k === "L" ? b.fingL : b.fingR, tf = Math.min(arm.fing, 0.82), fv = this.fingV[k] ?? tf;
      this.fingV[k] = fv + (tf - fv) * kk, fing.quaternion.setFromAxisAngle(this.curlAxis[k], this.fingV[k] * 1.1);
    }
    this.m.group.updateMatrixWorld(true);
  }
  updateStep(turn, dt) {
    const v = dt > 0 ? Math.abs(turn - this.lastTurn) / dt : 0;
    this.lastTurn = turn;
    const target = Math.min(1, v / 1.6);
    return this.stepLift += (target - this.stepLift) * Math.min(1, dt * 12), this.footPhase += dt * 11 * this.stepLift, this.stepLift;
  }
}
