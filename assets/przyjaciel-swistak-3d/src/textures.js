import * as THREE from "../vendor/three.module.js";
import { rng } from "./geometry.js";
function canvas(w, h) {
  const c = document.createElement("canvas");
  return c.width = w, c.height = h, c;
}
function tex(c, { srgb = true, repeat = true, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(c);
  return repeat && (t.wrapS = t.wrapT = THREE.RepeatWrapping), t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, t.anisotropy = aniso, t.generateMipmaps = true, t.minFilter = THREE.LinearMipmapLinearFilter, t.needsUpdate = true, t;
}
function wrapped(ctx, size, x, y, w, h, drawFn) {
  for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) x + ox + w < 0 || x + ox > size || y + oy + h < 0 || y + oy > size || drawFn(x + ox, y + oy);
}
export function makeFurAlbedo(size = 512, seed = 11) {
  const r = rng(seed), c = canvas(size, size), ctx = c.getContext("2d");
  ctx.fillStyle = "rgb(188,188,188)", ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 70; i++) {
    const x = r() * size, y = r() * size, rad = 30 + r() * 70, g = 150 + r() * 80;
    wrapped(ctx, size, x - rad, y - rad, rad * 2, rad * 2, (X, Y) => {
      const grd = ctx.createRadialGradient(X, Y, 0, X, Y, rad);
      grd.addColorStop(0, `rgba(${g},${g},${g},0.20)`), grd.addColorStop(1, `rgba(${g},${g},${g},0)`), ctx.fillStyle = grd, ctx.fillRect(X - rad, Y - rad, rad * 2, rad * 2);
    });
  }
  for (let i = 0; i < 16e3; i++) {
    const x = r() * size, y = r() * size, len = 7 + r() * 16, w = 0.8 + r() * 1.1, g = Math.floor(95 + r() * 160), a = 0.25 + r() * 0.4, dx = (r() - 0.5) * 3;
    wrapped(ctx, size, x - 4, y, 8 + Math.abs(dx), len, (X, Y) => {
      ctx.strokeStyle = `rgba(${g},${g},${g},${a})`, ctx.lineWidth = w, ctx.beginPath(), ctx.moveTo(X, Y), ctx.lineTo(X + dx, Y + len), ctx.stroke();
    });
  }
  return tex(c);
}
export function makeFurStrands(size = 64, seed = 29) {
  const r = rng(seed), c = canvas(size, size), ctx = c.getContext("2d"), img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const h = Math.pow(r(), 0.75);
    img.data[i * 4] = Math.floor(h * 255), img.data[i * 4 + 1] = Math.floor(110 + r() * 145), img.data[i * 4 + 2] = 0, img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = tex(c, { srgb: false });
  return t.minFilter = THREE.LinearFilter, t.magFilter = THREE.LinearFilter, t.generateMipmaps = false, t;
}
export function makeEyeTexture() {
  const c = canvas(8, 256), ctx = c.getContext("2d"), g = ctx.createLinearGradient(0, 0, 0, 256);
  return g.addColorStop(0, "#050304"), g.addColorStop(0.2, "#070405"), g.addColorStop(0.25, "#2b160c"), g.addColorStop(0.42, "#3a1f10"), g.addColorStop(0.5, "#14090a"), g.addColorStop(1, "#0a0506"), ctx.fillStyle = g, ctx.fillRect(0, 0, 8, 256), tex(c, { repeat: false });
}
export function makeNewspaperTexture(front = true) {
  const c = canvas(512, 720), ctx = c.getContext("2d"), r = rng(front ? 5 : 6);
  ctx.fillStyle = "#e9e4d3", ctx.fillRect(0, 0, 512, 720);
  for (let i = 0; i < 400; i++) ctx.fillStyle = `rgba(120,100,60,${r() * 0.05})`, ctx.fillRect(r() * 512, r() * 720, 20 + r() * 80, 20 + r() * 80);
  ctx.fillStyle = "#1b1b1b", front && (ctx.font = '900 54px Georgia, "Times New Roman", serif', ctx.textAlign = "center", ctx.fillText("ŚWISTAK DNIA", 512 / 2, 74), ctx.fillRect(24, 88, 464, 3), ctx.fillRect(24, 94, 464, 1), ctx.font = "700 22px Georgia, serif", ctx.fillText("Nowe oszczędności dla małych skarbników", 512 / 2, 128));
  const top = front ? 150 : 40;
  if (front) {
    const g = ctx.createLinearGradient(0, top, 0, top + 160);
    g.addColorStop(0, "#8a8f84"), g.addColorStop(1, "#4a4f48"), ctx.fillStyle = g, ctx.fillRect(28, top, 210, 160), ctx.fillStyle = "rgba(255,255,255,0.35)", ctx.beginPath(), ctx.arc(110, top + 62, 26, 0, Math.PI * 2), ctx.fill(), ctx.fillRect(70, top + 92, 80, 60), ctx.fillStyle = "#1b1b1b";
  }
  const cols = 3, colW = 428 / cols;
  for (let ci = 0; ci < cols; ci++) {
    const x0 = 28 + ci * (colW + 14);
    let y = top + (front && ci === 0 ? 176 : 0);
    for (ctx.fillRect(x0, y, colW * (0.55 + r() * 0.4), 9), y += 20; y < 680; ) {
      const w = colW * (0.82 + r() * 0.18);
      ctx.fillStyle = "rgba(30,30,30,0.78)", ctx.fillRect(x0, y, w, 3), y += 8, r() < 0.1 && (y += 10), r() < 0.045 && y < 600 && (ctx.fillStyle = "#1b1b1b", ctx.fillRect(x0, y + 6, colW * 0.6, 8), y += 24);
    }
    ctx.fillStyle = "#1b1b1b";
  }
  if (front) for (let y = top; y < top + 160; y += 8) ctx.fillStyle = "rgba(30,30,30,0.78)", ctx.fillRect(250, y, 232 * (0.8 + r() * 0.2), 3);
  return tex(c, { repeat: false });
}
export function makeNotebookTexture() {
  const c = canvas(256, 320), ctx = c.getContext("2d");
  ctx.fillStyle = "#f6f2e4", ctx.fillRect(0, 0, 256, 320), ctx.strokeStyle = "rgba(80,130,200,0.55)", ctx.lineWidth = 1.2;
  for (let y = 36; y < 320; y += 20) ctx.beginPath(), ctx.moveTo(0, y), ctx.lineTo(256, y), ctx.stroke();
  return ctx.strokeStyle = "rgba(210,70,70,0.6)", ctx.beginPath(), ctx.moveTo(36, 0), ctx.lineTo(36, 320), ctx.stroke(), tex(c, { repeat: false });
}
export function makeBookPageTexture() {
  const c = canvas(256, 320), ctx = c.getContext("2d"), r = rng(77);
  ctx.fillStyle = "#f3ecd8", ctx.fillRect(0, 0, 256, 320), ctx.fillStyle = "rgba(40,35,30,0.8)";
  for (let y = 26; y < 296; y += 9) {
    const w = 200 * (y % 63 < 9 ? 0.55 : 0.88 + r() * 0.1);
    ctx.fillRect(28, y, w, 2.6);
  }
  return tex(c, { repeat: false });
}
export function makeCoverTexture(color = "#3b6ea5") {
  const c = canvas(256, 320), ctx = c.getContext("2d");
  return ctx.fillStyle = color, ctx.fillRect(0, 0, 256, 320), ctx.fillStyle = "rgba(255,255,255,0.88)", ctx.fillRect(34, 70, 188, 6), ctx.fillRect(34, 86, 188 * 0.6, 6), ctx.beginPath(), ctx.arc(256 / 2, 200, 38, 0, Math.PI * 2), ctx.fill(), ctx.fillStyle = color, ctx.beginPath(), ctx.arc(256 / 2 - 12, 192, 7, 0, Math.PI * 2), ctx.arc(256 / 2 + 12, 192, 7, 0, Math.PI * 2), ctx.fill(), tex(c, { repeat: false });
}
export function makeShadowTexture() {
  const c = canvas(128, 128), ctx = c.getContext("2d"), g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  return g.addColorStop(0, "rgba(0,0,0,0.55)"), g.addColorStop(0.5, "rgba(0,0,0,0.25)"), g.addColorStop(1, "rgba(0,0,0,0)"), ctx.fillStyle = g, ctx.fillRect(0, 0, 128, 128), tex(c, { repeat: false });
}
