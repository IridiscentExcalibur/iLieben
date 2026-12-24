import * as T from 'three';
import {curl} from './curl.js';
import {drawPage, noise} from './paper.js';
const W = 440, H = 600, SX = 40, SY = 16;

function tex(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint?.(c.getContext('2d'));
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16;
  return t;
}
// open-book profile: dips into the spine, swells, settles toward the outer edge
const rest = (u, th) => th * (1 - Math.exp(-12 * u)) + 30 * Math.sin(Math.PI * u ** 0.6);
const gutter = u => 1 - 0.2 * Math.exp(-u * 7) - 0.32 * Math.exp(-u * 60);
// baked lighting from the upper left, so a flat page keeps its true colour
function light(col, i, nx, nz, extra = 1) {
  const l = Math.hypot(nx, nz), dot = (-0.4 * nx + 0.82 * nz) / l / 0.82;
  const b = Math.min(1.06, 0.38 + 0.62 * Math.max(0, dot)) * extra;
  col.setXYZ(i, b ** 2, b ** 2.35, b ** 2.9); // shadows fall warm, not grey
}
function sheet(side = T.FrontSide) {
  const g = new T.PlaneGeometry(W, H, SX, SY);
  g.setAttribute('color', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
  const m = new T.Mesh(g, new T.MeshBasicMaterial({vertexColors: true, side}));
  m.frustumCulled = false;
  return m;
}
const done = m => { for (const a of Object.values(m.geometry.attributes)) a.needsUpdate = true; m.geometry.boundingSphere = null; };

export function createBook(canvas) {
  const renderer = new T.WebGLRenderer({canvas, antialias: true, alpha: true});
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(20, 1, 100, 9000), ray = new T.Raycaster();
  const add = (geo, opts) => { const m = new T.Mesh(geo, new T.MeshBasicMaterial(opts)); scene.add(m); return m; };

  const s = new T.Shape(), x = W + 44, y = H / 2 + 40, r = 22;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  const soft = tex(560, 410, g => { g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 24; g.shadowOffsetX = 1000; g.fillRect(38 - 1000, 35, 484, 340); });
  add(new T.PlaneGeometry(1120, 820), {map: soft, transparent: true}).position.set(8, -16, -22);
  add(new T.ExtrudeGeometry(s, {depth: 12, bevelSize: 2, bevelThickness: 3}), {color: '#240b09'}).position.z = -16;

  const cover = tex(1936, 1360, g => {
    g.scale(2, 2); g.beginPath(); g.roundRect(0, 0, 968, 680, r); g.clip();
    const hide = g.createRadialGradient(360, 220, 80, 484, 340, 640);
    hide.addColorStop(0, '#6b2a21'); hide.addColorStop(1, '#2e0e0c'); g.fillStyle = hide; g.fillRect(0, 0, 968, 680);
    noise(g, 968, 680, 26000, '10,0,0', 0.4); noise(g, 968, 680, 12000, '240,170,130', 0.11);
    const gilt = g.createLinearGradient(0, 0, 968, 680);
    ['#8a6628', '#f0d48c', '#8a6628', '#e5c678', '#7a581f'].forEach((c, i) => gilt.addColorStop(i / 4, c));
    g.strokeStyle = g.fillStyle = gilt;
    g.lineWidth = 3; g.strokeRect(9, 9, 950, 662); g.lineWidth = 1; g.strokeRect(16, 16, 936, 648);
    g.setLineDash([6, 5]); g.strokeStyle = 'rgba(235,200,150,.3)'; g.strokeRect(4, 4, 960, 672); g.setLineDash([]);
    for (const [cx, cy, kx, ky] of [[0, 0, 1, 1], [968, 0, -1, 1], [0, 680, 1, -1], [968, 680, -1, -1]]) {
      g.save(); g.translate(cx, cy); g.scale(kx, ky); g.fillStyle = gilt;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(68, 0); g.bezierCurveTo(40, 8, 36, 18, 30, 30); g.bezierCurveTo(18, 36, 8, 40, 0, 68); g.fill();
      g.strokeStyle = 'rgba(60,35,5,.6)'; g.lineWidth = 1.5;
      for (const k of [26, 40]) { g.beginPath(); g.arc(0, 0, k, 0, Math.PI / 2); g.stroke(); }
      g.fillStyle = '#4a3310'; g.beginPath(); g.arc(13, 13, 3.5, 0, 7); g.fill();
      g.restore();
    }
  });
  add(new T.PlaneGeometry(968, 680), {map: cover, transparent: true}).position.z = -0.8;

  const silk = tex(48, 8, g => { for (let i = 0; i < 48; i += 8) { g.fillStyle = i % 16 ? '#d8b25e' : '#7c201c'; g.fillRect(i, 0, 8, 8); } });
  for (const side of [1, -1]) add(new T.CylinderGeometry(5, 5, 38, 12), {map: silk}).position.set(0, side * (H / 2 + 3), 2);
  scene.children.slice(-2).forEach(m => { m.rotation.z = Math.PI / 2; });

  const left = sheet(), right = sheet(), front = sheet(), back = sheet(T.BackSide);
  // gilt fore-edge: one smooth wall round the outer and bottom edge of each page block
  const gilt = tex(8, 64, g => {
    const f = g.createLinearGradient(0, 0, 0, 64);
    f.addColorStop(0, '#f6ead0'); f.addColorStop(0.3, '#d9bd7c'); f.addColorStop(0.7, '#b8924e'); f.addColorStop(1, '#5e4420');
    g.fillStyle = f; g.fillRect(0, 0, 8, 64);
    g.fillStyle = 'rgba(95,65,20,.22)'; for (let y = 6; y < 64; y += 5) g.fillRect(0, y, 8, 1.5);
  });
  const blocks = [-1, 1].map(() => { const m = add(new T.PlaneGeometry(1, 1, SX + 1, 1), {map: gilt, side: T.DoubleSide}); m.frustumCulled = false; return m; });
  function block(m, dir, th) {
    const p = m.geometry.attributes.position, flare = 4 + th * 0.22;
    for (let i = 0; i < SX + 2; i++) {
      const u = i ? 1 - (i - 1) / SX : 1, y = i ? -H / 2 : H / 2;
      p.setXYZ(i, dir * u * W, y, rest(u, th));
      p.setXYZ(i + SX + 2, dir * (u * W + flare * u ** 0.2), i ? y - flare : y - 3, -1);
    }
    done(m);
  }
  scene.add(left, right, front, back);
  const satin = tex(32, 4, g => {
    const f = g.createLinearGradient(0, 0, 32, 0);
    ['#0f2417', '#54805f', '#2c4f37', '#3f6a4a', '#0f2417'].forEach((c, i) => f.addColorStop(i / 4, c));
    g.fillStyle = f; g.fillRect(0, 0, 32, 4);
  });
  satin.repeat.set(1 / 24, 1); satin.offset.x = 0.5;
  const strip = top => {
    const q = new T.Shape();
    q.moveTo(-11, top); q.lineTo(11, top); q.lineTo(11, -300); q.quadraticCurveTo(11, -332, 21, -362);
    q.lineTo(8, -353); q.lineTo(-2, -368); q.quadraticCurveTo(-11, -334, -11, -300);
    return new T.ShapeGeometry(q);
  };
  const tail = strip(-292), full = strip(300), ribbon = add(tail, {map: satin});
  const cache = new Map();
  function page(n, text, caret, notes, sel, all, meta) {
    const strokes = all.filter(k => k.note ? notes.some(o => o.id === k.note) : k.page === n);
    let e = cache.get(n);
    if (!e) cache.set(n, e = {t: tex(880, 1200)});
    const key = JSON.stringify([text, caret, notes, sel, strokes, meta]);
    if (e.key !== key) { drawPage(e.t.image, n, text, caret, notes, sel, strokes, meta); e.t.needsUpdate = true; e.key = key; }
    return e.t;
  }
  function flat(m, dir, th, tip, t) {
    const p = m.geometry.attributes.position, col = m.geometry.attributes.color;
    for (let i = 0; i < p.count; i++) {
      const ix = i % (SX + 1), u = dir > 0 ? ix / SX : 1 - ix / SX, z = rest(u, th);
      const slope = (rest(u + 0.01, th) - rest(u, th)) / (0.01 * W);
      let shade = gutter(u);
      if (tip * dir > 0) shade *= 1 - 0.3 * Math.sin(Math.PI * t) * Math.exp(-Math.max(0, u * W - Math.abs(tip)) / 90);
      p.setXYZ(i, dir * u * W, p.getY(i), z);
      light(col, i, -dir * slope, 1, shade);
    }
    done(m);
  }
  function turning(t, thL, thR) {
    let tip = 0;
    for (let iy = 0; iy <= SY; iy++) {
      // the bottom corner leads, like a page pinched there
      const tv = Math.max(0, Math.min(1, t + 0.09 * Math.sin(Math.PI * t) * (iy / SY - 0.5)));
      const {start, step} = curl(tv);
      let x = 0, z = 0;
      for (let ix = 0; ix <= SX; ix++) {
        const u = ix / SX, a = (start + step * 13 * u) * Math.PI / 180, i = iy * (SX + 1) + ix;
        if (ix) { x += Math.cos(a) * W / SX; z += Math.sin(a) * W / SX; }
        const zz = z * 0.55 + rest(u, thR) * (1 - tv) + rest(u, thL) * tv + 0.8;
        const shade = gutter(u);
        for (const [m, sign] of [[front, 1], [back, -1]]) {
          m.geometry.attributes.position.setXYZ(i, x, H / 2 - iy * H / SY, zz);
          const th = sign > 0 ? thR : thL, slope = (rest(u + 0.01, th) - rest(u, th)) / (0.01 * W) * (sign > 0 ? 1 - tv : tv);
          light(m.geometry.attributes.color, i, -sign * (Math.sin(a) + slope), sign * Math.cos(a), shade);
          m.geometry.attributes.uv.setX(i, sign > 0 ? u : 1 - u);
        }
      }
      if (iy === SY) tip = x;
    }
    done(front); done(back);
    return tip;
  }
  return {
    reset: () => cache.forEach(e => { e.key = null; }),
    draw({pages, notes, strokes, meta, s, mark, flip, caret}) {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      renderer.setPixelRatio(devicePixelRatio); renderer.setSize(w, h, false);
      cam.aspect = w / h;
      const d = Math.max(412, 545 / cam.aspect) / Math.tan(Math.PI / 18);
      cam.position.set(0, -14 - d * 0.34, d * 0.94); cam.lookAt(0, -14, 0); cam.updateProjectionMatrix();
      const at = flip ? flip.lo + (flip.hi - flip.lo) * flip.t : s, thL = 10 + 30 * at / 96, thR = 40 - 30 * at / 96;
      const l = flip ? flip.lo : s, r = flip ? flip.hi + 1 : s + 1;
      const show = (m, n) => { m.material.map = page(n, pages[n], !flip && caret?.n === n ? caret.pos : null, notes.filter(o => o.page === n), !flip && caret?.n === n ? caret.id : null, strokes, meta[n]); m.userData.n = n; };
      show(left, l); show(right, r);
      front.visible = back.visible = !!flip;
      let tip = 0;
      if (flip) { show(front, flip.lo + 1); show(back, flip.hi); tip = turning(flip.t, thL, thR); }
      flat(left, -1, thL, tip, flip?.t); flat(right, 1, thR, tip, flip?.t);
      block(blocks[0], -1, thL); block(blocks[1], 1, thR);
      ribbon.geometry = mark === s ? full : tail; ribbon.position.set(12, 0, rest(0.055, thR) + 1);
      renderer.render(scene, cam);
    },
    cast(e) {
      const b = canvas.getBoundingClientRect();
      ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam);
      const hit = ray.intersectObjects([left, right])[0];
      const p = ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 0, 1), -30), new T.Vector3());
      return {x: p?.x / W, page: hit && {n: hit.object.userData.n, px: hit.uv.x * W, py: (1 - hit.uv.y) * H}};
    },
    dispose: () => renderer.dispose(),
  };
}
