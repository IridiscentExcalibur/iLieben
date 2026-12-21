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
const rest = (u, th) => th * (1 - Math.exp(-12 * u)) + 18 * Math.sin(Math.PI * u ** 0.6);
// baked lighting from the upper left, so a flat page keeps its true colour
function light(col, i, nx, nz, extra = 1) {
  const l = Math.hypot(nx, nz), dot = (-0.4 * nx + 0.82 * nz) / l / 0.82;
  const b = Math.min(1.06, 0.38 + 0.62 * Math.max(0, dot)) * extra;
  col.setXYZ(i, b ** 2.2, b ** 2.2, b ** 2.2);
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
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 10, 9000), ray = new T.Raycaster();
  const add = (geo, opts) => { const m = new T.Mesh(geo, new T.MeshBasicMaterial(opts)); scene.add(m); return m; };

  const leather = tex(256, 256, g => { g.fillStyle = '#4c1b18'; g.fillRect(0, 0, 256, 256); noise(g, 256, 256, 5000, '0,0,0', 0.4); noise(g, 256, 256, 2500, '230,160,120', 0.12); });
  leather.wrapS = leather.wrapT = T.RepeatWrapping; leather.repeat.set(1 / 200, 1 / 200);
  const s = new T.Shape(), x = W + 24, y = H / 2 + 18, r = 18;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  add(new T.ExtrudeGeometry(s, {depth: 12, bevelSize: 3, bevelThickness: 3}), {map: leather}).position.z = -16;

  const flatShape = (pts, color, z) => { add(new T.ShapeGeometry(new T.Shape(pts.map(a => new T.Vector2(...a)))), {color}).position.z = z; };
  const ring = (kx, ky) => s.getPoints().map(q => new T.Vector2(q.x * kx, q.y * ky));
  const gilt = new T.Shape(ring(0.981, 0.976)); gilt.holes = [new T.Path(ring(0.972, 0.964))];
  add(new T.ShapeGeometry(gilt), {color: '#b8934c'}).position.z = -0.6;
  for (const a of [-1, 1]) for (const b of [-1, 1]) flatShape([[a * x, b * (y - 46)], [a * x, b * (y - 8)], [a * (x - 8), b * y], [a * (x - 46), b * y]], '#9c7a3c', -0.4);

  const stripes = tex(4, 64, g => { for (let i = 0; i < 64; i += 4) { g.fillStyle = '#e9e0c8'; g.fillRect(0, i, 4, 3); g.fillStyle = '#a89a7a'; g.fillRect(0, i + 3, 4, 1); } });
  const wall = sx => add(new T.PlaneGeometry(1, 1, sx, 1), {map: stripes, side: T.DoubleSide});
  const walls = [wall(SX), wall(SX), wall(1), wall(1)];
  const left = sheet(), right = sheet(), front = sheet(), back = sheet(T.BackSide);
  scene.add(left, right, front, back);
  const ribbon = add(new T.ShapeGeometry(new T.Shape([[-8, -0.5], [0, -0.45], [8, -0.5], [8, 0.5], [-8, 0.5]].map(a => new T.Vector2(...a)))), {color: '#28432f'});

  const cache = new Map();
  function page(n, text, caret, notes, sel, all) {
    const strokes = all.filter(k => k.note ? notes.some(o => o.id === k.note) : k.page === n);
    let e = cache.get(n);
    if (!e) cache.set(n, e = {t: tex(880, 1200)});
    const key = JSON.stringify([text, caret, notes, sel, strokes]);
    if (e.key !== key) { drawPage(e.t.image, n, text, caret, notes, sel, strokes); e.t.needsUpdate = true; e.key = key; }
    return e.t;
  }
  function flat(m, dir, th, tip, t) {
    const p = m.geometry.attributes.position, col = m.geometry.attributes.color;
    for (let i = 0; i < p.count; i++) {
      const ix = i % (SX + 1), u = dir > 0 ? ix / SX : 1 - ix / SX, z = rest(u, th);
      const slope = (rest(u + 0.01, th) - z) / (0.01 * W);
      let shade = 1 - 0.42 * Math.exp(-u * 18);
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
        const zz = z + rest(u, thR) * (1 - tv) + rest(u, thL) * tv + 0.8;
        const shade = 1 - 0.4 * Math.exp(-u * 18);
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
  function edges(thL, thR) {
    [[-1, thL], [1, thR]].forEach(([dir, th], k) => {
      for (const [m, outer] of [[walls[k], false], [walls[k + 2], true]]) {
        const p = m.geometry.attributes.position, uv = m.geometry.attributes.uv, n = p.count / 2;
        for (let i = 0; i < p.count; i++) {
          const f = (i % n) / (n - 1), top = i < n;
          const u = outer ? 1 : f, z = top ? rest(u, th) : -2;
          p.setXYZ(i, dir * u * W, outer ? H / 2 - f * H : -H / 2, z);
          uv.setXY(i, f, z / 64 * 3);
        }
        done(m);
      }
    });
    stripes.wrapT = T.RepeatWrapping;
  }

  return {
    reset: () => cache.forEach(e => { e.key = null; }),
    draw({pages, notes, strokes, s, mark, flip, caret}) {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      renderer.setPixelRatio(devicePixelRatio); renderer.setSize(w, h, false);
      cam.aspect = w / h;
      const d = Math.max(352, 500 / cam.aspect) / Math.tan(Math.PI / 12);
      cam.position.set(0, -18 - d * 0.22, d * 0.975); cam.lookAt(0, -18, 0); cam.updateProjectionMatrix();
      const at = flip ? flip.lo + (flip.hi - flip.lo) * flip.t : s, thL = 10 + 30 * at / 96, thR = 40 - 30 * at / 96;
      const l = flip ? flip.lo : s, r = flip ? flip.hi + 1 : s + 1;
      const show = (m, n) => { m.material.map = page(n, pages[n], !flip && caret?.n === n ? caret.pos : null, notes.filter(o => o.page === n), !flip && caret?.n === n ? caret.id : null, strokes); m.userData.n = n; };
      show(left, l); show(right, r);
      front.visible = back.visible = !!flip;
      let tip = 0;
      if (flip) { show(front, flip.lo + 1); show(back, flip.hi); tip = turning(flip.t, thL, thR); }
      flat(left, -1, thL, tip, flip?.t); flat(right, 1, thR, tip, flip?.t);
      edges(thL, thR);
      const here = mark === s, top = here ? H / 2 : -H / 2 + 4, bottom = -H / 2 - 54;
      ribbon.scale.y = top - bottom; ribbon.position.set(9, (top + bottom) / 2, rest(0.04, thR) + 1);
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
