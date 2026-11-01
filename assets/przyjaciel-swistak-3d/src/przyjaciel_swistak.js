import * as THREE from "../vendor/three.module.js";
import { buildSwistak } from "./model.js";
import { buildProps } from "./props.js";
import { Rig } from "./rig.js";
import { Player } from "./player.js";
import { makeShadowTexture } from "./textures.js";
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), REST_YAW = -0.55, SCENE_NAMES = ["spokoj", "powitanie", "aparat", "notes", "ksiazka", "sluchawki", "gazeta"], CSS = `
.ps-wrap{position:relative;display:inline-block;line-height:0;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.ps-wrap canvas{display:block;width:100%;height:100%;background:transparent}
.ps-bubble{position:absolute;left:50%;top:2%;transform:translate(-50%,-6px) scale(.92);max-width:86%;min-width:60px;padding:8px 12px;
 background:#fffdf6;color:#3a2a1c;font:600 14px/1.25 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center;border-radius:14px;
 box-shadow:0 2px 10px rgba(0,0,0,.18);opacity:0;pointer-events:none;transition:opacity .22s ease,transform .22s ease;z-index:2;line-height:1.25}
.ps-bubble::after{content:"";position:absolute;left:50%;bottom:-7px;width:14px;height:14px;background:inherit;transform:translateX(-50%) rotate(45deg);border-radius:0 0 4px 0}
.ps-bubble.ps-on{opacity:1;transform:translate(-50%,0) scale(1)}
.ps-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@media (prefers-reduced-motion:reduce){.ps-bubble{transition:none}}
`;
let cssInjected = false;
function injectCss() {
  if (cssInjected || typeof document > "u") return;
  const st = document.createElement("style");
  st.setAttribute("data-przyjaciel-swistak", ""), st.textContent = CSS, document.head.appendChild(st), cssInjected = true;
}
const wob = (t, a, b, c) => Math.sin(t * a) * 0.5 + Math.sin(t * b + 1.3) * 0.3 + Math.sin(t * c + 4.1) * 0.2;
export class PrzyjacielSwistak {
  constructor(target, opts = {}) {
    const el = typeof target == "string" ? document.querySelector(target) : target;
    if (!el) throw new Error("przyjaciel_swistak: nie znaleziono kontenera");
    injectCss(), this.opts = { size: 320, followCursor: true, autoPlay: true, gap: [7, 15], shadow: true, respectReducedMotion: true, ...opts }, this.container = el, this.destroyed = false, this.paused = false, this.handlers = [], this.listeners = {}, this.last = null, this.onFrame = (t) => this.frame(t), this.clock = 0, this.nextAuto = this.rand(2.5, 5), this.queue = [], this.cursor = { x: 0, y: 0, has: false }, this.look = { yaw: 0, pitch: 0, eyeYaw: 0, eyePitch: 0 }, this.blink = { next: 1.2, t: -1, double: false }, this.bubbleTimer = 0, this.pageVisible = !document.hidden, this.inView = true, this.followCursor = this.opts.followCursor;
    const coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    this.quality = opts.quality ?? (coarse || Math.min(screen.width, screen.height) < 700 ? 1 : 2), this.mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null, this.reduced = !!(this.mq && this.mq.matches && this.opts.respectReducedMotion), this.wrap = document.createElement("div"), this.wrap.className = "ps-wrap", this.wrap.setAttribute("role", "img"), this.wrap.setAttribute("aria-label", "Maskotka: przyjazny świstak"), this.canvas = document.createElement("canvas"), this.bubble = document.createElement("div"), this.bubble.className = "ps-bubble", this.bubble.setAttribute("aria-hidden", "true"), this.live = document.createElement("div"), this.live.className = "ps-sr", this.live.setAttribute("aria-live", "polite"), this.wrap.append(this.canvas, this.bubble, this.live), el.appendChild(this.wrap), this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: this.quality > 1, premultipliedAlpha: true, powerPreference: "low-power" }), this.renderer.setClearColor(0, 0), this.renderer.outputColorSpace = THREE.SRGBColorSpace, this.scene3 = new THREE.Scene(), this.camera = new THREE.PerspectiveCamera(25, 0.9, 0.1, 20), this.camera.position.set(0, 0.6, 3.75), this.camera.lookAt(0, 0.52, 0), this.scene3.add(new THREE.HemisphereLight(16774112, 10126438, 1.9));
    const key = new THREE.DirectionalLight(16774890, 2.1);
    key.position.set(1.5, 2.5, 3);
    const rim = new THREE.DirectionalLight(12572927, 1);
    rim.position.set(-2, 1.5, -2), this.flashLight = new THREE.PointLight(16777215, 0, 3, 1.6), this.scene3.add(key, rim, this.flashLight), this.model = buildSwistak({ shells: this.quality > 1 ? 12 : 6 }), this.scene3.add(this.model.group), this.propsBuild = buildProps(this.model), this.player = new Player({ model: this.model, props: this.propsBuild.props, onFlash: (p) => {
      this.flashT = 1, this.flashProp = p;
    } }), this.rig = new Rig(this.model), this.flashT = 0, this.flashProp = null, this.opts.shadow && (this.shadowTex = makeShadowTexture(), this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false, opacity: 0.55 })), this.shadow.position.set(-0.03, 2e-3, -0.02), this.shadow.renderOrder = -1, this.scene3.add(this.shadow)), this.setSize(this.opts.size), this.bind(), this.rig.apply(this.player.pose, this.idleFrame(0), 0, this.player.follow), this.model.group.updateMatrixWorld(true), this.render(), this.loopRunning = false, this.startLoop(), this.emit("ready");
  }
  setSize(size) {
    if (size === "auto") {
      this.autoSize = true, "ResizeObserver" in window && !this.ro && (this.ro = new ResizeObserver(() => this.fitToContainer()), this.ro.observe(this.container)), this.fitToContainer();
      return;
    }
    this.autoSize = false, this.ro && (this.ro.disconnect(), this.ro = null);
    const h = clamp(Number(size) || 320, 80, 2e3);
    this.applySize(h * 0.9, h);
  }
  fitToContainer() {
    const r = this.container.getBoundingClientRect(), h = Math.max(80, Math.min(r.height || r.width / 0.9, (r.width || 320) / 0.9));
    this.applySize(h * 0.9, h);
  }
  applySize(w, h) {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, this.quality > 1 ? 2 : 1.5);
    if (Math.round(w) === Math.round(this.w) && Math.round(h) === Math.round(this.h) && pixelRatio === this.pixelRatio) return;
    this.pixelRatio = pixelRatio, this.lookRect = null, this.wrap.style.width = Math.round(w) + "px", this.wrap.style.height = Math.round(h) + "px";
    const pr = Math.min(window.devicePixelRatio || 1, this.quality > 1 ? 2 : 1.5);
    this.renderer.setPixelRatio(pr), this.renderer.setSize(Math.round(w), Math.round(h), false), this.camera.aspect = w / h, this.camera.updateProjectionMatrix(), this.w = w, this.h = h, this.paused || this.render();
  }
  play(name) {
    if (this.destroyed) return false;
    const key = this.player.resolve(name);
    return key ? this.player.active ? (this.queue = [key], true) : (this.startScene(key), this.startLoop(), true) : false;
  }
  stop() {
    this.queue.length = 0, this.player.active && this.player.rush(4);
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
    this.vis = this.vis ?? 1, this.visTarget = 0, this.hideBubble(), this.startLoop();
  }
  show() {
    this.vis = this.vis ?? 0, this.visTarget = 1, this.startLoop();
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
      this.shadow && (this.shadow.geometry.dispose(), this.shadow.material.dispose(), this.shadowTex.dispose()), this.scene3.traverse((o) => {
        o.geometry && o.geometry.dispose(), o.material && (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      }), this.scene3.clear(), this.renderer.dispose(), this.renderer.forceContextLoss(), this.wrap.remove(), this.emit("destroy"), this.listeners = {};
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
      e.preventDefault(), this.stopLoop();
    }), add(this.canvas, "webglcontextrestored", () => {
      this.startLoop();
    }), this.onMq = () => {
      this.reduced = !!(this.mq.matches && this.opts.respectReducedMotion), this.startLoop();
    }, this.mq) try {
      this.mq.addEventListener("change", this.onMq);
    } catch {
    }
    "IntersectionObserver" in window && (this.io = new IntersectionObserver((en) => {
      this.inView = en[0].isIntersecting, this.last = null, this.inView ? this.startLoop() : this.stopLoop();
    }, { threshold: 0.01 }), this.io.observe(this.wrap)), add(this.canvas, "click", () => {
      this.player.active || this.play(this.pickScene());
    });
  }
  shouldRun() {
    return !this.destroyed && !this.paused && this.pageVisible && this.inView;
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
    return L.eyeYaw += (wantEyeYaw - L.eyeYaw) * ke, L.eyePitch += (wantEyePitch - L.eyePitch) * ke, I.hy = L.yaw * k + wob(t, 0.41, 0.77, 1.31) * 0.05 * k, I.hp = L.pitch * k + wob(t, 0.37, 0.69, 1.17) * 0.03 * k, I.hr = wob(t, 0.31, 0.53, 0.91) * 0.03 * k, I.eyeY = L.eyeYaw + wob(t, 1.9, 3.3, 5.1) * 0.03 * k, I.eyeP = L.eyePitch * k, this.reduced && (I.eyeY = 0, I.blink = 0), I;
  }
  frame(now) {
    if (this.raf = 0, !this.loopRunning) return;
    const interval = this.quality > 1 ? 1e3 / 60 : 1e3 / 30;
    if (this.last != null && now - this.last < interval - 0.8) {
      this.raf = requestAnimationFrame(this.onFrame);
      return;
    }
    let dt = this.last == null ? 1 / 60 : (now - this.last) / 1e3;
    if (this.last = now, this.advance(clamp(dt, 0, 0.05)), this.render(), this.vis === 0 && this.visTarget === 0) {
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
    this.opts.autoPlay && !this.reduced && !this.player.active && !this.queue.length && this.clock >= this.nextAuto && this.startScene(this.pickScene());
    const pose = this.player.update(dt);
    pose.rest = REST_YAW;
    const idle = this.idleFrame(dt);
    this.rig.speedScale = this.player.timeScale, this.rig.apply(pose, idle, dt, this.player.follow), this.model.group.updateMatrixWorld(true), this.updateFlash(dt);
  }
  updateFlash(dt) {
    this.flashT > 0 && this.flashProp ? (this.flashT = Math.max(0, this.flashT - dt * 4.5), this.flashProp.getWorldPosition(this.flashLight.position), this.flashLight.position.z += 0.35, this.flashLight.intensity = this.flashT * 10) : this.flashLight.intensity = 0;
  }
  render() {
    this.destroyed || this.renderer.render(this.scene3, this.camera);
  }
}
typeof window < "u" && (window.PrzyjacielSwistak = PrzyjacielSwistak);
export default PrzyjacielSwistak;
