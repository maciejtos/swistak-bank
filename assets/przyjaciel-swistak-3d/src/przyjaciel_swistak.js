import * as THREE from "../vendor/three.module.js";
import { buildSwistak } from "./model.js";
import { buildProps } from "./props.js";
import { Rig } from "./rig.js";
import { TransferAct } from "./transfer.js";
import { Player } from "./player.js";
import { makeShadowTexture } from "./textures.js";
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), REST_YAW = -0.55, SCENE_NAMES = ["spokoj", "powitanie", "aparat", "notes", "ksiazka", "sluchawki", "gazeta"];
const wob = (t, a, b, c) => Math.sin(t * a) * 0.5 + Math.sin(t * b + 1.3) * 0.3 + Math.sin(t * c + 4.1) * 0.2;
const REACTION_DURATIONS = Object.freeze({ approve: 0.9, error: 1.05, wave: 1.4, think: 1.5, celebrate: 1.3, point: 1.1, stretch: 1.6, lookAway: 1.1, listen: 1.5, scout: 1.6, type: 1.5, pinch: 1.1, guard: 1.4, bow: 1.35, shrug: 1.5, peek: 1.3, measure: 1.5, hop: 1.1 });
const REACTION_TARGETS = Object.freeze({ wave: [0.28, 0.94, 0.19], celebrate: [0.28, 0.94, 0.19], point: [0.3, 0.67, 0.36], think: [0.14, 0.84, 0.3], stretch: [0.27, 0.96, 0.13], listen: [0.24, 0.91, 0.15], scout: [0.18, 0.93, 0.23], type: [0.14, 0.62, 0.34], pinch: [0.15, 0.75, 0.34], guard: [0.07, 0.73, 0.31], bow: [0.13, 0.57, 0.28], shrug: [0.3, 0.78, 0.18], peek: [0.21, 0.86, 0.2], measure: [0.3, 0.65, 0.3], hop: [0.22, 0.75, 0.19] });
const ARM_FIELDS = ["x", "y", "z", "rx", "ry", "rz", "ow", "fing"], BOTH_ARMS = ["L", "R"], RIGHT_ARM = ["R"];
export class PrzyjacielSwistak {
  constructor(target, opts = {}) {
    const el = typeof target == "string" ? document.querySelector(target) : target;
    if (!el) throw new Error("przyjaciel_swistak: nie znaleziono kontenera");
    this.opts = { size: 320, followCursor: true, autoPlay: true, gap: [7, 15], shadow: true, respectReducedMotion: true, ...opts }, this.container = el, this.destroyed = false, this.paused = false, this.handlers = [], this.listeners = {}, this.last = null, this.onFrame = (t) => this.frame(t), this.clock = 0, this.nextAuto = this.rand(2.5, 5), this.queue = [], this.cursor = { x: 0, y: 0, has: false }, this.look = { yaw: 0, pitch: 0, eyeYaw: 0, eyePitch: 0 }, this.blink = { next: 1.2, t: -1, double: false }, this.bubbleTimer = 0, this.pageVisible = !document.hidden, this.inView = true, this.followCursor = this.opts.followCursor;
    const coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    this.quality = opts.quality ?? (coarse || Math.min(screen.width, screen.height) < 700 ? 1 : 2), this.mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null, this.reduced = !!(this.mq && this.mq.matches && this.opts.respectReducedMotion), this.wrap = document.createElement("div"), this.wrap.className = "ps-wrap", this.wrap.setAttribute("role", "img"), this.wrap.setAttribute("aria-label", "Maskotka: przyjazny świstak"), this.canvas = document.createElement("canvas"), this.bubble = document.createElement("div"), this.bubble.className = "ps-bubble", this.bubble.setAttribute("aria-hidden", "true"), this.live = document.createElement("div"), this.live.className = "ps-sr", this.live.setAttribute("aria-live", "polite"), this.wrap.append(this.canvas, this.bubble, this.live), el.appendChild(this.wrap), this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: this.quality > 1, premultipliedAlpha: true, powerPreference: "low-power" }), this.renderer.setClearColor(0, 0), this.renderer.outputColorSpace = THREE.SRGBColorSpace, this.scene3 = new THREE.Scene(), this.scene3.matrixWorldAutoUpdate = false, this.camera = new THREE.PerspectiveCamera(25, 0.9, 0.1, 20), this.camera.position.set(0, 0.6, 3.75), this.camera.lookAt(0, 0.52, 0), this.scene3.add(new THREE.HemisphereLight(16774112, 10126438, 1.9));
    const key = new THREE.DirectionalLight(16774890, 2.1);
    key.position.set(1.5, 2.5, 3);
    const rim = new THREE.DirectionalLight(12572927, 1);
    rim.position.set(-2, 1.5, -2), this.flashLight = new THREE.PointLight(16777215, 0, 3, 1.6), this.scene3.add(key, rim, this.flashLight), this.model = buildSwistak({ shells: Math.max(2, Math.min(8, opts.furLayers ?? (this.quality > 1 ? 6 : 3))) }), this.scene3.add(this.model.group), this.propsBuild = buildProps(this.model), this.player = new Player({ model: this.model, props: this.propsBuild.props, onFlash: (p) => {
      this.flashT = 1, this.flashProp = p;
    } }), this.rig = new Rig(this.model), this.transferAct = new TransferAct(this), this.flashT = 0, this.flashProp = null, this.opts.shadow && (this.shadowTex = makeShadowTexture(), this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false, opacity: 0.55 })), this.shadow.position.set(-0.03, 2e-3, -0.02), this.shadow.renderOrder = -1, this.scene3.add(this.shadow)), this.setSize(this.opts.size), this.bind(), this.rig.apply(this.player.pose, this.idleFrame(0), 0, this.player.follow), this.model.group.updateMatrixWorld(true), this.render(), this.loopRunning = false, this.startLoop(), this.emit("ready");
  }
  setSize(size) {
    if (this.destroyed) return;
    if (size === "auto") {
      this.autoSize = true, "ResizeObserver" in window && !this.ro && (this.ro = new ResizeObserver(() => this.fitToContainer()), this.ro.observe(this.container)), this.fitToContainer();
      return;
    }
    this.autoSize = false, this.ro && (this.ro.disconnect(), this.ro = null);
    const h = clamp(Number(size) || 320, 80, 2e3);
    this.applySize(h * 0.9, h);
  }
  fitToContainer() {
    if (this.destroyed) return;
    const r = this.container.getBoundingClientRect(), h = Math.max(80, Math.min(r.height || r.width / 0.9, (r.width || 320) / 0.9));
    this.applySize(h * 0.9, h);
  }
  applySize(w, h) {
    if (this.destroyed) return;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, this.quality > 1 ? 1.5 : 1);
    if (Math.round(w) === Math.round(this.w) && Math.round(h) === Math.round(this.h) && pixelRatio === this.pixelRatio) return;
    this.pixelRatio = pixelRatio, this.lookRect = null, this.wrap.style.width = Math.round(w) + "px", this.wrap.style.height = Math.round(h) + "px";
    const pr = Math.min(window.devicePixelRatio || 1, this.quality > 1 ? 1.5 : 1);
    this.renderer.setPixelRatio(pr), this.renderer.setSize(Math.round(w), Math.round(h), false), this.camera.aspect = w / h, this.camera.updateProjectionMatrix(), this.w = w, this.h = h, this.paused || this.render();
  }
  play(name) {
    if (this.destroyed || this.reduced || this.transferAct?.active) return false;
    const key = this.player.resolve(name);
    if (key && this.reaction) {
      this.pendingReaction = null;
      this.queue = [key];
      this.startLoop();
      return true;
    }
    return key ? this.player.active ? (this.queue = [key], true) : (this.startScene(key), this.startLoop(), true) : false;
  }
  stop() {
    this.queue.length = 0, this.player.active && this.player.rush(2);
  }
  setFollowCursor(on) {
    this.followCursor = !!on;
  }
  setAutoPlay(on) {
    this.opts.autoPlay = !!on;
  }
  pause() {
    this.paused || (this.paused = true, this.last = null, this.stopLoop());
  }
  resume() {
    this.paused && (this.paused = false, this.last = null, this.startLoop());
  }
  say(text, ms = 3200) {
    if (this.destroyed) return;
    const t = String(text).slice(0, 140);
    this.bubble.textContent = t, this.live.textContent = t, this.bubble.classList.add("ps-on"), clearTimeout(this.bubbleTimer), this.bubbleTimer = setTimeout(() => this.bubble.classList.remove("ps-on"), ms);
  }
  hide() {
    if (this.destroyed) return;
    this.transferAct?.cancel();
    this.vis = 0;
    this.visTarget = 0;
    this.wrap.hidden = true;
    this.hideBubble();
    this.stopLoop();
  }
  show() {
    if (this.destroyed) return;
    this.vis = 1;
    this.visTarget = 1;
    this.wrap.hidden = false;
    this.model.group.scale.setScalar(1);
    this.model.group.visible = true;
    this.render();
    this.startLoop();
  }
  get hidden() {
    return (this.visTarget ?? 1) === 0;
  }
  hideBubble() {
    clearTimeout(this.bubbleTimer), this.bubble.classList.remove("ps-on");
  }
  on(evt, fn) {
    return (this.listeners[evt] ||= []).push(fn), this;
  }
  off(evt, fn) {
    return this.listeners[evt] = (this.listeners[evt] || []).filter((f) => f !== fn), this;
  }
  get scenes() {
    return [...SCENE_NAMES];
  }
  get currentScene() {
    return this.player.sceneName;
  }
  destroy() {
    if (!this.destroyed) {
      this.destroyed = true, this.stopLoop(), clearTimeout(this.bubbleTimer);
      for (const [t, ev, fn, o] of this.handlers) t.removeEventListener(ev, fn, o);
      if (this.handlers = [], this.mq) try {
        this.mq.removeEventListener("change", this.onMq);
      } catch {
      }
      this.ro && this.ro.disconnect(), this.io && this.io.disconnect(), this.model.dispose(), this.propsBuild.dispose();
      for (const p of Object.values(this.propsBuild.props)) p.parent && p.parent.remove(p);
      this.shadow && (this.shadow.geometry.dispose(), this.shadow.material.dispose(), this.shadowTex.dispose()), this.scene3.clear(), this.renderer.dispose(), setTimeout(() => {
        try {
          this.renderer.forceContextLoss();
        } catch {
        }
      }, 0), this.wrap.remove(), this.emit("destroy"), this.listeners = {};
    }
  }
  emit(evt, data) {
    (this.listeners[evt] || []).forEach((f) => {
      try {
        f(data);
      } catch (e) {
        console.error(e);
      }
    });
  }
  rand(a, b) {
    return a + Math.random() * (b - a);
  }
  bind() {
    const add = (t, ev, fn, o) => {
      t.addEventListener(ev, fn, o), this.handlers.push([t, ev, fn, o]);
    }, invalidateLook = () => {
      this.lookRect = null;
    };
    if (add(window, "resize", invalidateLook, { passive: true }), add(window, "scroll", invalidateLook, { passive: true, capture: true }), add(window, "pointermove", (e) => {
      this.cursor.x = e.clientX, this.cursor.y = e.clientY, this.cursor.has = true;
    }, { passive: true }), add(window, "pointerleave", () => {
      this.cursor.has = false;
    }, { passive: true }), add(document, "mouseleave", () => {
      this.cursor.has = false;
    }), add(document, "visibilitychange", () => {
      this.pageVisible = !document.hidden, this.last = null, this.pageVisible ? this.startLoop() : this.stopLoop();
    }), add(this.canvas, "webglcontextlost", (e) => {
      e.preventDefault(), this.glLost = true, this.stopLoop();
    }), add(this.canvas, "webglcontextrestored", () => {
      this.glLost = false;
      this.startLoop();
    }), this.onMq = () => {
      this.reduced = !!(this.mq.matches && this.opts.respectReducedMotion);
      if (this.reduced) {
        this.reaction = null;
        this.pendingReaction = null;
        this.reactionWeight = 0;
        this.queue = [];
        this.transferAct?.cancel();
        this.player.finishNow();
        this.rig.armInit = false;
        this.advance(0);
        this.render();
        this.stopLoop();
        return;
      }
      this.startLoop();
    }, this.mq) try {
      this.mq.addEventListener("change", this.onMq);
    } catch {
    }
    "IntersectionObserver" in window && (this.io = new IntersectionObserver((en) => {
      this.inView = en[0].isIntersecting, this.last = null, this.inView ? this.startLoop() : this.stopLoop();
    }, { threshold: 0.01 }), this.io.observe(this.wrap)), add(this.canvas, "click", () => {
      this.opts.managedInteraction || this.player.active || this.play(this.pickScene());
    });
  }
  shouldRun() {
    return !this.destroyed && !this.paused && !this.glLost && !this.hidden && this.pageVisible && this.inView && (!this.reduced || this.player.active || this.queue.length > 0);
  }
  startLoop() {
    this.loopRunning || !this.shouldRun() || (this.loopRunning = true, this.last = null, this.raf = requestAnimationFrame(this.onFrame));
  }
  stopLoop() {
    this.loopRunning = false, this.raf && cancelAnimationFrame(this.raf), this.raf = 0;
  }
  pickScene() {
    const pool = SCENE_NAMES.filter((n) => n !== this.lastScene);
    return pool[Math.floor(Math.random() * pool.length)];
  }
  startScene(key) {
    this.reaction = null;
    this.pendingReaction = null;
    this.reactionWeight = 0;
    this.lastScene = key, this.player.start(key, () => {
      this.emit("sceneend", key), this.nextAuto = this.clock + this.rand(this.opts.gap[0], this.opts.gap[1]), this.queue.length && this.startScene(this.queue.shift());
    }), this.emit("scenestart", key);
  }
  idleFrame(dt) {
    const t = this.clock, P = this.player.pose, k = this.reduced ? 0 : 1, I = this.idle || (this.idle = {});
    I.breath = (Math.sin(t * 1.75) * 0.5 + 0.5) * k, I.breathPitch = Math.sin(t * 1.75) * 6e-3 * k, I.swayX = wob(t, 0.33, 0.51, 0.97) * 0.01 * k, I.hipRoll = wob(t, 0.33, 0.47, 0.83) * 0.03 * k, I.hipYaw = wob(t, 0.29, 0.61, 0.89) * 0.03 * k, I.leanExtra = Math.sin(t * 1.75 + 0.6) * 4e-3 * k, I.bob = -Math.abs(Math.sin(t * 1.75)) * 15e-4 * k, I.tail = wob(t, 0.7, 1.1, 1.9) * 0.1 * k, I.tail2 = wob(t, 0.9, 1.4, 2.3) * 0.14 * k, I.earL = Math.max(0, wob(t, 0.4, 1.7, 3.1)) * 0.1 * k, I.earR = Math.max(0, wob(t, 0.5, 1.3, 2.7)) * 0.1 * k;
    const b = this.blink;
    if (b.t < 0 && t >= b.next && (b.t = 0), b.t >= 0) {
      b.t += dt;
      const u = b.t / 0.17;
      I.blink = u < 1 ? Math.sin(u * Math.PI) : 0, u >= 1 && (b.t = -1, !b.double && Math.random() < 0.18 ? (b.double = true, b.next = t + 0.12) : (b.double = false, b.next = t + this.rand(1.6, 5.2)));
    } else I.blink = 0;
    const bodyYaw = REST_YAW + P.turn;
    let aimYaw = 0, aimPitch = 0;
    if (this.followCursor && !this.reduced && this.cursor.has) {
      const r = this.lookRect || (this.lookRect = this.wrap.getBoundingClientRect()), cx = r.left + r.width * 0.5, cy = r.top + r.height * 0.18, dx = (this.cursor.x - cx) / Math.max(180, Math.max(r.width, window.innerWidth * 0.35)), dy = (this.cursor.y - cy) / Math.max(180, Math.max(r.height, window.innerHeight * 0.35));
      aimYaw = clamp(dx, -1, 1) * 0.95, aimPitch = clamp(dy, -1, 1) * 0.42;
    }
    const lookW = P.look, wantHeadYaw = clamp((aimYaw - bodyYaw) * 0.92, -0.95, 0.95) * lookW, wantHeadPitch = clamp(aimPitch, -0.4, 0.45) * lookW, L = this.look, kh = 1 - Math.exp(-dt * 5), ke = 1 - Math.exp(-dt * 14);
    L.yaw += (wantHeadYaw - L.yaw) * kh, L.pitch += (wantHeadPitch - L.pitch) * kh;
    const wantEyeYaw = clamp((wantHeadYaw - L.yaw) * 1.1, -0.3, 0.3), wantEyePitch = clamp((wantHeadPitch - L.pitch) * 1.2, -0.22, 0.22);
    return L.eyeYaw += (wantEyeYaw - L.eyeYaw) * ke, L.eyePitch += (wantEyePitch - L.eyePitch) * ke, I.hy = L.yaw * k + wob(t, 0.41, 0.77, 1.31) * 0.05 * k, I.hp = L.pitch * k + wob(t, 0.37, 0.69, 1.17) * 0.03 * k, I.hr = wob(t, 0.31, 0.53, 0.91) * 0.03 * k, I.eyeY = L.eyeYaw + wob(t, 1.9, 3.3, 5.1) * 0.03 * k, I.eyeP = L.eyePitch * k, this.reduced && (I.eyeY = 0, I.blink = 0), this.applyReaction(I), I;
  }
  react(kind) {
    if (this.destroyed || this.hidden || this.reduced || this.transferAct?.active) return false;
    if (!REACTION_DURATIONS[kind]) return false;
    if (this.player.active) {
      this.pendingReaction = kind;
      this.player.rush(1.6);
      return true;
    }
    if (this.reaction) {
      this.pendingReaction = this.reaction.kind === kind ? null : kind;
      return true;
    }
    this.reaction = { kind, start: this.clock, duration: REACTION_DURATIONS[kind] * 1.25 };
    this.lastReactionKind = kind;
    this.startLoop();
    return true;
  }
  applyReaction(I) {
    const r = this.reaction;
    if (!r) return;
    const t = (this.clock - r.start) / r.duration;
    if (t >= 1) {
      this.reaction = null;
      this.reactionWeight = 0;
      return;
    }
    const w = Math.sin(Math.PI * Math.max(0, t)) ** 2;
    this.reactionWeight = w;
    if (r.kind === "approve" || r.kind === "celebrate") I.hp += Math.sin(t * Math.PI * 4) * 0.22 * w;
    else if (r.kind === "error") I.hy += Math.sin(t * Math.PI * 5) * 0.3 * w;
    else if (r.kind === "lookAway") {
      I.hy += 0.55 * w;
      I.eyeY += 0.15 * w;
    } else if (r.kind === "think") {
      I.hr += 0.19 * w;
      I.hp -= 0.12 * w;
    } else if (r.kind === "stretch") {
      I.hr += Math.sin(t * Math.PI * 2) * 0.12 * w;
      I.leanExtra -= 0.04 * w;
    } else if (r.kind === "listen") {
      I.hr += 0.22 * w;
      I.earR += 0.2 * w;
      I.hp -= 0.08 * w;
    } else if (r.kind === "scout") {
      I.hy += Math.sin(t * Math.PI * 2) * 0.32 * w;
      I.hp -= 0.14 * w;
    } else if (r.kind === "type") {
      I.hp += 0.18 * w;
      I.hipRoll *= 1 - w;
    } else if (r.kind === "pinch") {
      I.hp += Math.sin(t * Math.PI * 2) * 0.15 * w;
    } else if (r.kind === "guard") {
      I.hp -= 0.12 * w;
      I.leanExtra -= 0.045 * w;
    } else if (r.kind === "bow") {
      I.leanExtra += 0.15 * w;
      I.hp += 0.22 * w;
    } else if (r.kind === "shrug") {
      I.hr -= 0.18 * w;
      I.bob += 0.015 * w;
    } else if (r.kind === "peek") {
      I.hy += 0.34 * w;
      I.hp -= 0.16 * w;
      I.earL += 0.16 * w;
    } else if (r.kind === "measure") {
      I.hp += 0.12 * w;
      I.hy += Math.sin(t * Math.PI * 2) * 0.16 * w;
    } else if (r.kind === "hop") {
      I.bob += 0.045 * Math.pow(Math.sin(t * Math.PI * 2), 2) * w;
      I.tail += 0.16 * w;
      I.hp -= 0.08 * w;
    } else I.hr += Math.sin(t * Math.PI * 3) * 0.08 * w;
  }
  reactionPose(pose) {
    if (!this.reaction || this.player.active) return null;
    const r = this.reaction, w = this.reactionWeight || 0, t = (this.clock - r.start) / r.duration;
    const target = REACTION_TARGETS[r.kind];
    if (!target) return null;
    const both = ["celebrate", "type", "guard", "bow", "shrug", "measure", "hop"].includes(r.kind), sides = both ? BOTH_ARMS : RIGHT_ARM;
    const saved = this.reactionBackup || (this.reactionBackup = { L: {}, R: {} });
    for (const side of sides) {
      const arm = pose.arm[side], copy = saved[side];
      for (const key of ARM_FIELDS) copy[key] = arm[key];
      const sign = side === "L" ? 1 : -1, alternating = side === "L" ? 0 : Math.PI;
      let [x, y, z] = target;
      if (r.kind === "type") y += Math.sin(t * Math.PI * 10 + alternating) * 0.035;
      if (r.kind === "measure") x = 0.13 + 0.17 * Math.sin(t * Math.PI);
      if (r.kind === "pinch") z += 0.035 * Math.sin(t * Math.PI * 2);
      arm.x += (sign * x - arm.x) * w;
      arm.y += (y - arm.y) * w;
      arm.z += (z - arm.z) * w;
      const high = ["wave", "celebrate", "stretch", "listen", "scout", "peek"].includes(r.kind);
      arm.ow += ((high ? 0.4 : 0.8) - arm.ow) * w;
      arm.rx += ((high ? -0.35 : -1.1) - arm.rx) * w;
      arm.ry += (sign * 0.12 - arm.ry) * w;
      arm.fing += ((r.kind === "pinch" ? 0.7 : r.kind === "guard" ? 0.5 : 0.15) - arm.fing) * w;
      if (["wave", "celebrate"].includes(r.kind)) arm.rz += Math.sin(t * Math.PI * 8) * 0.4 * w;
      else if (r.kind === "shrug") arm.rz += sign * 0.5 * w;
      else if (r.kind === "scout") arm.rx -= 0.3 * w;
    }
    return sides;
  }
  restoreReactionPose(pose, sides) {
    if (sides) for (const side of sides) Object.assign(pose.arm[side], this.reactionBackup[side]);
  }
  frame(now) {
    if (this.raf = 0, !this.loopRunning) return;
    const interval = 1e3 / (this.player.active ? this.opts.maxFPS || 30 : this.opts.idleFPS || 30);
    if (this.last != null && now - this.last < interval - 0.8) {
      this.raf = requestAnimationFrame(this.onFrame);
      return;
    }
    let dt = this.last == null ? 1 / 60 : (now - this.last) / 1e3;
    if (this.last = now, this.advance(clamp(dt, 0, 0.12)), this.render(), this.vis === 0 && this.visTarget === 0) {
      this.loopRunning = false, this.raf = 0;
      return;
    }
    if (this.reduced && !this.player.active && !this.queue.length && (this.visTarget === void 0 || this.vis === this.visTarget)) {
      this.loopRunning = false;
      return;
    }
    this.raf = requestAnimationFrame(this.onFrame);
  }
  advance(dt) {
    if (this.clock += dt, this.visTarget !== void 0) {
      this.vis += (this.visTarget - this.vis) * (1 - Math.exp(-dt * 9)), Math.abs(this.visTarget - this.vis) < 4e-3 && (this.vis = this.visTarget);
      const k = Math.max(1e-3, this.vis);
      this.model.group.scale.setScalar(k), this.model.group.visible = this.vis > 2e-3, this.shadow && this.shadow.scale.setScalar(k);
    }
    this.opts.autoPlay && !this.transferAct.active && !this.reduced && !this.player.active && !this.reaction && !this.queue.length && this.clock >= this.nextAuto && this.startScene(this.pickScene());
    if (!this.player.active && !this.reaction && this.queue.length) this.startScene(this.queue.shift());
    const pose = this.player.update(dt);
    if (!this.player.active && !this.reaction && this.pendingReaction) {
      const kind = this.pendingReaction;
      this.pendingReaction = null;
      this.react(kind);
    }
    pose.rest = REST_YAW;
    if (this.transferAct.active) this.transferAct.apply(pose, dt);
    const idle = this.idleFrame(dt);
    if (!this.player.active && !this.reaction && this.pendingReaction) {
      const kind = this.pendingReaction;
      this.pendingReaction = null;
      this.react(kind);
    }
    const reactionSides = this.reactionPose(pose);
    this.rig.speedScale = this.player.timeScale;
    this.rig.apply(pose, idle, dt, this.transferAct.active ? this.transferAct.follow : this.player.follow);
    this.restoreReactionPose(pose, reactionSides);
    this.updateFlash(dt);
  }
  updateFlash(dt) {
    this.flashT > 0 && this.flashProp ? (this.flashT = Math.max(0, this.flashT - dt * 4.5), this.flashProp.getWorldPosition(this.flashLight.position), this.flashLight.position.z += 0.35, this.flashLight.intensity = this.flashT * 10) : this.flashLight.intensity = 0;
  }
  render() {
    if (!this.destroyed) {
      this.scene3.updateMatrixWorld();
      this.renderer.render(this.scene3, this.camera);
      this.renderCount = (this.renderCount || 0) + 1;
      this.emit("render");
    }
  }
}
typeof window < "u" && (window.PrzyjacielSwistak = PrzyjacielSwistak);
export default PrzyjacielSwistak;
