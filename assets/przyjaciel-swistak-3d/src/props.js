import * as THREE from "../vendor/three.module.js";
import { makeNewspaperTexture, makeNotebookTexture, makeBookPageTexture, makeCoverTexture } from "./textures.js";
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), col = (h) => new THREE.Color(h);
export function buildProps(model) {
  const disposables = [], track = (o) => (disposables.push(o), o), std = (opts) => track(new THREE.MeshStandardMaterial(opts)), props = {}, mesh = (geo, mat, parent, pos, rot, scale) => {
    track(geo);
    const m = new THREE.Mesh(geo, mat);
    return pos && m.position.set(...pos), rot && m.rotation.set(...rot), scale && m.scale.set(...scale), parent && parent.add(m), m;
  };
  {
    const g = new THREE.Group();
    g.name = "aparat";
    const body = std({ color: col("#2e3238"), roughness: 0.45, metalness: 0.35 }), silver = std({ color: col("#c8ccd2"), roughness: 0.3, metalness: 0.85 }), glass = std({ color: col("#10151f"), roughness: 0.05, metalness: 0.2 }), grip = std({ color: col("#1a1c20"), roughness: 0.9 }), bodyGeo = new THREE.BoxGeometry(0.118, 0.074, 0.044, 1, 1, 1);
    mesh(bodyGeo, body, g), mesh(new THREE.BoxGeometry(0.119, 0.02, 0.0445), silver, g, [0, 0.028, 0]), mesh(new THREE.BoxGeometry(0.03, 0.062, 0.05), grip, g, [0.043, -4e-3, 3e-3]);
    const lens = new THREE.Group();
    lens.position.set(-8e-3, -2e-3, 0.022), g.add(lens), mesh(new THREE.CylinderGeometry(0.027, 0.029, 0.026, 28).rotateX(Math.PI / 2), silver, lens, [0, 0, 0.011]), mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 28).rotateX(Math.PI / 2), body, lens, [0, 0, 0.026]), mesh(new THREE.CylinderGeometry(0.0165, 0.0165, 4e-3, 28).rotateX(Math.PI / 2), glass, lens, [0, 0, 0.033]);
    const flashMat = std({ color: col("#ffffff"), emissive: col("#ffffff"), emissiveIntensity: 0.15, roughness: 0.3 }), flash = mesh(new THREE.BoxGeometry(0.02, 0.012, 4e-3), flashMat, g, [-0.04, 0.026, 0.0225]);
    mesh(new THREE.BoxGeometry(0.016, 0.01, 0.01), glass, g, [0.02, 0.03, -0.014]);
    const shutter = mesh(new THREE.CylinderGeometry(85e-4, 85e-4, 8e-3, 14), std({ color: col("#d94a3d"), roughness: 0.4 }), g, [0.03, 0.043, 0]);
    g.userData = { flashMat, flash, shutter, size: [0.118, 0.074, 0.044] }, props.aparat = g;
  }
  {
    const g = new THREE.Group();
    g.name = "notes";
    const paperTex = track(makeNotebookTexture()), paper = std({ map: paperTex, roughness: 0.9 }), cover = std({ color: col("#3d6f9e"), roughness: 0.7 }), metal = std({ color: col("#b7bcc4"), roughness: 0.35, metalness: 0.9 });
    mesh(new THREE.BoxGeometry(0.092, 0.12, 4e-3), cover, g, [0, 0, -45e-4]), mesh(new THREE.BoxGeometry(0.088, 0.116, 9e-3), paper, g, [0, 0, 5e-4]);
    for (let i = -4; i <= 4; i++) mesh(new THREE.TorusGeometry(55e-4, 11e-4, 6, 12), metal, g, [i * 95e-4, 0.06, -1e-3], [0, Math.PI / 2, 0]);
    g.userData = { size: [0.092, 0.12, 0.012] }, props.notes = g;
    const p = new THREE.Group();
    p.name = "olowek";
    const wood = std({ color: col("#e8b53a"), roughness: 0.6 }), tip = std({ color: col("#e9d3a8"), roughness: 0.8 }), lead = std({ color: col("#2a2a2c"), roughness: 0.5 }), eraser = std({ color: col("#e58a96"), roughness: 0.8 }), ferrule = std({ color: col("#bfc4cc"), roughness: 0.3, metalness: 0.9 });
    mesh(new THREE.CylinderGeometry(42e-4, 42e-4, 0.088, 6), wood, p, [0, 0, 0]), mesh(new THREE.ConeGeometry(42e-4, 0.014, 6), tip, p, [0, -0.051, 0], [Math.PI, 0, 0]), mesh(new THREE.ConeGeometry(16e-4, 45e-4, 6), lead, p, [0, -0.0605, 0], [Math.PI, 0, 0]), mesh(new THREE.CylinderGeometry(44e-4, 44e-4, 7e-3, 8), ferrule, p, [0, 0.0475, 0]), mesh(new THREE.CylinderGeometry(41e-4, 41e-4, 8e-3, 8), eraser, p, [0, 0.055, 0]), p.userData = { size: [0.01, 0.12, 0.01], tipLocal: V(0, -0.0625, 0) }, props.olowek = p;
  }
  {
    const g = new THREE.Group();
    g.name = "ksiazka";
    const coverTex = track(makeCoverTexture("#3b6ea5")), pageTex = track(makeBookPageTexture()), cover = std({ color: col("#3b6ea5"), roughness: 0.7 }), coverFront = std({ map: coverTex, roughness: 0.7 }), pageBlock = std({ color: col("#efe7d0"), roughness: 0.9 }), pageFace = std({ map: pageTex, roughness: 0.9 }), W = 0.092, H = 0.128, T = 0.0125, halfL = new THREE.Group(), halfR = new THREE.Group();
    g.add(halfL, halfR);
    const mkHalf = (grp, side) => (mesh(new THREE.BoxGeometry(W, H, 22e-4), side > 0 ? coverFront : cover, grp, [side * W / 2, 0, -T / 2 - 11e-4]), mesh(new THREE.BoxGeometry(W - 4e-3, H - 6e-3, T), pageBlock, grp, [side * (W / 2 + 1e-3), 0, 0]), mesh(new THREE.PlaneGeometry(W - 6e-3, H - 0.01), pageFace, grp, [side * (W / 2 + 1e-3), 0, T / 2 + 4e-4]));
    mkHalf(halfR, 1), mkHalf(halfL, -1);
    const flip = new THREE.Group();
    g.add(flip);
    const flipMesh = mesh(new THREE.PlaneGeometry(W - 6e-3, H - 0.01).translate((W - 6e-3) / 2, 0, 0), std({ map: pageTex, side: THREE.DoubleSide, roughness: 0.9 }), flip);
    flip.visible = false, g.userData = { halfL, halfR, flip, W, H, T, open: 0 }, g.userData.setOpen = (u) => {
      const ang = u * Math.PI * 0.46;
      halfR.rotation.y = -(1 - u) * 0, halfL.rotation.y = (1 - u) * Math.PI - u * 0, g.userData.open = u;
    }, g.userData.setOpen(0), props.ksiazka = g;
  }
  {
    const g = new THREE.Group();
    g.name = "sluchawki";
    const black = std({ color: col("#23252a"), roughness: 0.55, metalness: 0.2 }), pad = std({ color: col("#34363c"), roughness: 0.9 }), accent = std({ color: col("#d8483a"), roughness: 0.5 }), W = 0.205, arc = new THREE.TorusGeometry(0.108, 72e-4, 10, 40, Math.PI);
    mesh(arc, black, g, [0, -0, 0]);
    for (const s of [1, -1]) {
      const cup = new THREE.Group();
      cup.position.set(s * W / 2, -4e-3, 0), g.add(cup), mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.02, 28).rotateZ(Math.PI / 2), black, cup, [s * 6e-3, 0, 0]), mesh(new THREE.CylinderGeometry(0.0385, 0.0385, 0.01, 28).rotateZ(Math.PI / 2), pad, cup, [-s * 0.01, 0, 0]), mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 4e-3, 20).rotateZ(Math.PI / 2), accent, cup, [s * 0.0165, 0, 0]), mesh(new THREE.BoxGeometry(8e-3, 0.026, 0.01), black, cup, [s * 3e-3, 0.04, 0]);
    }
    g.userData = { W }, props.sluchawki = g;
  }
  {
    const g = new THREE.Group();
    g.name = "gazeta";
    const texF = track(makeNewspaperTexture(true)), texB = track(makeNewspaperTexture(false)), matF = std({ map: texF, roughness: 0.92, side: THREE.FrontSide }), matB = std({ map: texB, roughness: 0.92, side: THREE.BackSide }), W = 0.25, H = 0.3, geo = track(new THREE.PlaneGeometry(W, H, 20, 10)), base = geo.attributes.position.array.slice(), mF = new THREE.Mesh(geo, matF), mB = new THREE.Mesh(geo, matB);
    g.add(mF, mB);
    const setUnfold = (u, bend = 1) => {
      const arr = geo.attributes.position.array, sx = 0.4 + 0.6 * u;
      for (let i = 0; i < arr.length; i += 3) {
        const x = base[i] * sx, y = base[i + 1], nx = x / (W / 2);
        arr[i] = x, arr[i + 1] = y - (1 - u) * 0.02 * (y > 0, 0), arr[i + 2] = -0.02 * bend * nx * nx + 6e-3 * Math.sin(y * 14 + nx * 3) * (0.3 + 0.7 * u) * 0.5;
      }
      geo.attributes.position.needsUpdate = true, geo.computeVertexNormals(), g.userData.unfold = u;
    };
    g.userData = { W, H, setUnfold, unfold: 0 }, setUnfold(0), props.gazeta = g;
  }
  {
    const g = new THREE.Group();
    g.name = "okulary";
    const frame = std({ color: col("#1d1d22"), roughness: 0.35, metalness: 0.4 }), lensMat = std({ color: col("#bfd4e6"), roughness: 0.05, metalness: 0, transparent: true, opacity: 0.14, depthWrite: false }), eyes = model.eyes, bridgeLocal = (() => {
      const d = V(0, 0.4, 0.92).normalize();
      return model.headLocal(model.headSurface(d).add(V(...model.HEAD_C)).addScaledVector(d, 6e-3));
    })(), lensPts = [];
    for (const k of ["L", "R"]) {
      const e = eyes[k], out = V(0, 0, 1).applyQuaternion(e.group.quaternion), c = e.group.position.clone().addScaledVector(out, 0.03), lens = new THREE.Group();
      lens.position.copy(c.clone().sub(bridgeLocal)), lens.quaternion.copy(e.group.quaternion), g.add(lens), track(new THREE.TorusGeometry(0.037, 32e-4, 8, 32));
      const ring = new THREE.Mesh(disposables[disposables.length - 1], frame);
      lens.add(ring);
      const glass = mesh(new THREE.CircleGeometry(0.0365, 28), lensMat, lens);
      lensPts.push({ c: lens.position.clone(), out, k });
    }
    const [a, b] = lensPts, mid = a.c.clone().add(b.c).multiplyScalar(0.5), bridgeCurve = new THREE.CatmullRomCurve3([a.c.clone().addScaledVector(a.out, 2e-3).add(V(-0.031 * 0, 0.012, 0)).lerp(mid, 0.55), mid.clone().add(V(0, 0.016, 0.012)), b.c.clone().addScaledVector(b.out, 2e-3).add(V(0, 0.012, 0)).lerp(mid, 0.55)]);
    mesh(new THREE.TubeGeometry(bridgeCurve, 12, 28e-4, 6), frame, g);
    for (const p of lensPts) {
      const s = p.k === "L" ? 1 : -1, earBase = V(0.15 * s, 0.075, -0.085).sub(bridgeLocal).add(V(0, 0, 0)), start = p.c.clone().add(V(0.034 * s * 0.6, 0.012, -0.012)), mid2 = start.clone().lerp(earBase, 0.5).add(V(0.012 * s, 4e-3, 0)), cur = new THREE.CatmullRomCurve3([start, mid2, earBase]);
      mesh(new THREE.TubeGeometry(cur, 14, 26e-4, 6), frame, g);
    }
    g.userData = { mountPos: bridgeLocal.clone() }, props.okulary = g;
  }
  {
    const g = new THREE.Group();
    g.name = "przelew";
    const W = 0.135, H = 0.17, c = document.createElement("canvas");
    c.width = 384;
    c.height = 512;
    const context = c.getContext("2d"), texture = track(new THREE.CanvasTexture(c));
    texture.colorSpace = THREE.SRGBColorSpace;
    const paperMat = std({ map: texture, side: THREE.DoubleSide, roughness: 0.85 }), geo = new THREE.PlaneGeometry(W, H, 8, 40), base = geo.attributes.position.array.slice();
    mesh(geo, paperMat, g);
    const silver = std({ color: 13160646, metalness: 0.7, roughness: 0.3, transparent: true, opacity: 0, side: THREE.DoubleSide });
    const sleeve = mesh(new THREE.CylinderGeometry(0.018, 0.018, W + 8e-3, 28, 1, true).rotateZ(Math.PI / 2), silver, g);
    sleeve.visible = false;
    let lastInk = -1, lastRoll = -1;
    const setInk = (value) => {
      const ink = Math.max(0, Math.min(1, value));
      if (Math.abs(ink - lastInk) < 0.025) return;
      lastInk = ink;
      context.fillStyle = "#fff8e5";
      context.fillRect(0, 0, 384, 512);
      context.fillStyle = "#315541";
      context.font = "bold 32px system-ui";
      context.fillText("ŚWISTAK BANK", 24, 53);
      context.font = "600 25px system-ui";
      context.fillText("PRZELEW", 24, 102);
      context.strokeStyle = "#c1b797";
      context.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        context.beginPath();
        context.moveTo(24, 160 + i * 48);
        context.lineTo(355, 160 + i * 48);
        context.stroke();
      }
      context.strokeStyle = "#315541";
      context.lineWidth = 4;
      for (let i = 0; i < 6; i++) {
        const amount = Math.max(0, Math.min(1, ink * 6 - i));
        if (!amount) continue;
        context.beginPath();
        context.moveTo(30, 148 + i * 48);
        for (let x = 0; x < 270 * amount; x += 6) context.lineTo(30 + x, 146 + i * 48 + Math.sin(x * 0.22 + i) * 4);
        context.stroke();
      }
      texture.needsUpdate = true;
    };
    g.userData = { size: [W, H, 0.04], setInk, ink: 0, roll: 0, setRoll(value) {
      const u = Math.max(0, Math.min(1, value));
      if (Math.abs(u - lastRoll) < 1e-4) return;
      lastRoll = u;
      const edge = H / 2 - H * u, r = 0.016, positions = geo.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        const x = base[i * 3], y = base[i * 3 + 1], length = Math.max(0, y - edge), angle = length / r;
        positions.setXYZ(i, x, length ? edge + r * Math.sin(angle) : y, length ? r * (1 - Math.cos(angle)) : 0);
      }
      positions.needsUpdate = true;
      geo.computeVertexNormals();
      sleeve.position.set(0, edge, r);
      sleeve.visible = u > 0.65;
      silver.opacity = Math.max(0, (u - 0.65) / 0.35);
      g.userData.roll = u;
    } };
    setInk(0);
    g.userData.setRoll(0);
    props.przelew = g;
  }
  function dispose() {
    for (const o of disposables) o.dispose && o.dispose();
    for (const p of Object.values(props)) p.traverse((n) => {
      n.geometry && n.geometry.dispose();
    });
  }
  return { props, dispose };
}
