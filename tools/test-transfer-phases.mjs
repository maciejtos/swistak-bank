import assert from 'node:assert/strict';
import * as THREE from '../assets/przyjaciel-swistak-3d/vendor/three.module.js';
import { makePose } from '../assets/przyjaciel-swistak-3d/src/scenes.js';
import { TransferAct } from '../assets/przyjaciel-swistak-3d/src/transfer.js';

const root = new THREE.Object3D();
const anchors = { pocketL: new THREE.Object3D(), pocketR: new THREE.Object3D() };
const bones = { handL: new THREE.Object3D(), handR: new THREE.Object3D() };
for (const object of [...Object.values(anchors), ...Object.values(bones)]) root.add(object);

const paper = new THREE.Object3D();
paper.userData = { base: 1.6, setInk(value) { this.ink = value; }, setRoll(value) { this.roll = value; } };
const pencil = new THREE.Object3D();
pencil.userData = { base: 1.6, tipLocal: new THREE.Vector3(0, 0, 0) };
const player = {
  props: { przelew: paper, olowek: pencil }, pose: makePose(), blends: new Set(),
  finishNow() {},
  retarget(prop, parent, to, _duration, onDone) {
    parent.attach(prop);
    prop.position.copy(to.pos);
    prop.quaternion.copy(to.quat);
    prop.scale.copy(to.scale);
    prop.visible = true;
    onDone?.();
  }
};
const actor = { clock: 0, player, model: { anchors, bones }, reduced: false, hidden: false, startLoop() {} };
const act = new TransferAct(actor);
const step = (seconds) => { actor.clock += seconds; act.apply(player.pose, seconds); };

act.act('editing');
step(1.46);
assert.equal(act.phase, 'writing');
act.act('typing');
step(0.1);
assert(act.ink > 0 && paper.visible && pencil.visible);

act.act('review');
step(0.5);
assert.equal(act.phase, 'rolling');
assert(pencil.visible, 'pencil should remain visible while folding starts');
step(0.5);
assert(!pencil.visible, 'pencil should be put away during folding');
step(0.71);
assert.equal(act.phase, 'packed');
assert.equal(paper.userData.roll, 1);

act.act('editing');
assert.equal(act.phase, 'unrolling');
assert(pencil.visible);
step(1.01);
assert.equal(act.phase, 'writing');
assert.equal(paper.userData.roll, 0);

act.act('success');
step(1.71);
assert.equal(act.phase, 'stowing');
step(1.14);
assert.equal(act.phase, 'idle');
assert(!paper.visible && !pencil.visible);
console.log('PASS: edit, write, fold, put pencil away, unfold and stow');
