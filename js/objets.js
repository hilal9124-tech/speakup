// Les objets des autres écrans : guirlande de mots, répertoire téléphonique, ligne de métro inventée.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex, halo, combine } from './cabine.js';
const M = (g, geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = !m.isMeshBasicMaterial; g.add(o); return o; };
const mat = (c, r = .6, m = 0) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const rond = (w, h, d, r = .03) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
const doux = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const TAN = Math.tan(14 * Math.PI / 180);

/* ---------- guirlande : une ampoule au-dessus de chaque mot (1 unité = 100 px) ---------- */
export function guirlande() {
  const g = new T.Group(), pool = [], fils = [], S = .01;
  const verre = new T.LatheGeometry([[0, -.34], [.09, -.325], [.15, -.25], [.165, -.17], [.13, -.08], [.07, 0], [.06, .03]].map(p => new T.Vector2(...p)), 24);
  const douille = new T.CylinderGeometry(.068, .062, .13, 20), noir = mat(0x15110f, .5), fil = mat(0x0c0d12, .8);
  const ampoule = () => { const o = new T.Group(), v = new T.MeshPhysicalMaterial({ color: 0x9fb2d8, roughness: .08, transparent: true, opacity: .42, emissive: 0xff9a35, emissiveIntensity: 0 }), f = new T.MeshBasicMaterial({ color: 0x3a2a20 });
    M(o, verre, v).castShadow = false; M(o, douille, noir, 0, .08, 0); M(o, new T.TorusGeometry(.045, .009, 8, 20), f, 0, -.17, 0); const h = halo(0xffa640, 1.7, 0); h.position.set(0, -.17, .1); o.add(h); o.userData = { v, f, h, k: 0, s: Math.random() * 6 }; g.add(o); return o; };
  const eteint = new T.Color(0x3a2a20), allume = new T.Color(0xfff0c8); let cle = '';
  return { g, cadre(cam, W, H, t, dt) {
    const boite = document.querySelector('#phrase'); if (!boite?.offsetParent) return false; const b = boite.getBoundingClientRect(); if (b.bottom < 0 || b.top > H) return false;
    cam.fov = 28; cam.clearViewOffset(); cam.position.set(0, 0, H * S / (2 * TAN)); cam.rotation.set(0, 0, 0);
    const mots = [...boite.querySelectorAll('button')], r = mots.map(m => m.getBoundingClientRect()).map(q => ({ x: q.left + q.width / 2 - b.left, y: q.top - b.top }));
    const petit = W < 700 ? .72 : 1, neuve = r.map(q => (q.x | 0) + ',' + (q.y | 0)).join() + W; g.position.set((b.left - W / 2) * S, (H / 2 - b.top) * S, 0);
    while (pool.length < mots.length) pool.push(ampoule());
    if (neuve !== cle) { cle = neuve; fils.splice(0).forEach(f => { f.geometry.dispose(); g.remove(f); }); const lignes = new Map(); r.forEach(q => { const k = Math.round(q.y / 8); (lignes.get(k) || lignes.set(k, []).get(k)).push(q); });
      for (const l of lignes.values()) { const y = -(l[0].y - 34 * petit) * S, pts = [new T.Vector3((-b.left - 40) * S, y + .55, -.4)]; l.forEach((q, i) => { if (i) pts.push(new T.Vector3((l[i - 1].x + q.x) / 2 * S, y + .02 - Math.min(.16, (q.x - l[i - 1].x) * S * .06), 0)); pts.push(new T.Vector3(q.x * S, y + .10, 0)); }); pts.push(new T.Vector3((W - b.left + 40) * S, y + .55, -.4)); const f = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, 'centripetal'), pts.length * 14, .013, 8), fil); g.add(f); fils.push(f); } }
    pool.forEach((o, i) => { const q = r[i]; o.visible = !!q; if (!q) return; const u = o.userData, e = mots[i].dataset.etat, but = e === 'oui' ? 1 : e === 'non' ? 0 : .22; u.k = doux(u.k, but, 7, dt); o.scale.setScalar(petit); o.position.set(q.x * S, -(q.y - 34 * petit) * S, 0); o.rotation.z = Math.sin(t * 1.1 + u.s) * .045; u.v.emissiveIntensity = u.k * 1.5; u.v.opacity = .38 + u.k * .5; u.f.color.lerpColors(eteint, allume, Math.min(1, u.k * 1.6)); u.h.material.opacity = u.k * .62; });
    return true;
  } };
}

/* ---------- répertoire : les vraies phrases du carnet, classées par lettre ---------- */
export function repertoire(api) {
  const g = new T.Group(), L = 1.62, P = 2.2, N = 26, cache = new Map(); let pages = [], k = 0, tour = null;
  const rouge = mat(0xa5121a, .55), laiton = mat(0xd6a552, .28, 1), tranche = mat(0xe8dfca, .9);
  M(g, rond(5.2, .18, 3.5, .08), mat(0x6b3f26, .5), 0, -.30, 0); for (const x of [-1, 1]) M(g, rond(5.0, .012, .012), mat(0x3d2214, .6), 0, -.205, x * .85);
  M(g, rond(L * 2 + .22, .06, P + .2, .03), rouge, 0, -.17, 0); for (const s of [-1, 1]) M(g, rond(L - .02, .12, P, .02), tranche, s * L / 2, -.085, 0);
  for (let i = 0; i < 6; i++) { const a = M(g, new T.TorusGeometry(.085, .013, 10, 28), laiton, 0, .0, -.85 + i * .34); a.rotation.y = 0; }
  const main = combine(); main.scale.setScalar(5.2); main.position.set(-1.0, .02, -1.42); main.rotation.set(-1.35, 0, .12); g.add(main); main.userData.lampes?.(0, 0);
  const crayon = new T.Group(); M(crayon, new T.CylinderGeometry(.035, .035, 1.0, 6), mat(0xe0a34a, .5)); M(crayon, new T.ConeGeometry(.035, .12, 6), mat(0xf0dcb8), 0, .56, 0); M(crayon, new T.CylinderGeometry(.036, .036, .08, 12), rouge, 0, -.53, 0); crayon.rotation.set(1.57, 0, 1.2); crayon.position.set(1.4, -.17, 1.42); g.add(crayon);
  const couper = (l, n) => l.length > n ? [...l.slice(0, n - 1), l[n - 1].replace(/[\s.,?!]*$/, '') + '…'] : l;
  const lignes = (c, t, w) => { const o = []; let l = ''; for (const m of t.split(/\s+/)) { if (l && c.measureText(l + ' ' + m).width > w) { o.push(l); l = m; } else l = l ? l + ' ' + m : m; } if (l) o.push(l); return o; };
  const texture = i => { if (cache.has(i)) return cache.get(i); const p = pages[i], t = canvasTex(780, 1060, (c, W, H) => {
    c.fillStyle = '#fbf6ea'; c.fillRect(0, 0, W, H); const d = c.createLinearGradient(i % 2 ? 0 : W, 0, i % 2 ? 90 : W - 90, 0); d.addColorStop(0, 'rgba(70,45,20,.30)'); d.addColorStop(1, 'rgba(70,45,20,0)'); c.fillStyle = d; c.fillRect(0, 0, W, H);
    const x = 74, w = W - 140; if (!p) { c.strokeStyle = '#ddd2ba'; c.lineWidth = 2; for (let y = 190; y < H - 60; y += 72) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.stroke(); } return; }
    c.fillStyle = '#a5121a'; c.font = '700 104px Cabin'; c.textAlign = i % 2 ? 'right' : 'left'; c.fillText(p.lettre, i % 2 ? x + w : x, 128); c.textAlign = 'left'; let y = 176;
    for (const e of p.e) { c.strokeStyle = '#d8ccb2'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.stroke(); y += 60; c.fillStyle = '#0e1626'; c.font = '700 52px Cabin'; const a = couper(lignes(c, e.en, w), 2); a.forEach(l => { c.fillText(l, x, y); y += 58; }); c.fillStyle = '#4a5064'; c.font = '500 40px Cabin'; couper(lignes(c, e.fr || '', w), 1).forEach(l => { c.fillText(l, x, y - 4); y += 46; }); y += 4; }
  }); t.anisotropy = 8; cache.set(i, t); return t; };
  const page = () => new T.MeshStandardMaterial({ roughness: .9, color: 0xffffff }); const plan = new T.PlaneGeometry(L - .02, P - .04).rotateX(-Math.PI / 2);
  const G = M(g, plan, page(), -L / 2, -.02, 0), D = M(g, plan, page(), L / 2, -.02, 0);
  const geo = new T.PlaneGeometry(1, P - .04, N, 1), dos = geo.clone(); { const u = dos.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); }
  const av = M(g, geo, Object.assign(page(), { side: T.FrontSide })), ar = M(g, dos, Object.assign(page(), { side: T.BackSide })); av.visible = ar.visible = false; av.frustumCulled = ar.frustumCulled = false;
  const met = (m, i) => { m.material.map = texture(i); m.material.needsUpdate = true; };
  function courbe(a) { const w = L - .02, s = w / N, X = [0], Y = [0]; for (let i = 0; i < N; i++) { const q = i / N, th = a + Math.sin(a) * .95 * (.5 - q); X.push(X[i] + Math.cos(th) * s); Y.push(Y[i] + Math.sin(th) * s); } for (const f of [geo, dos]) { const p = f.attributes.position; for (let j = 0; j < 2; j++) for (let i = 0; i <= N; i++) p.setXYZ(j * (N + 1) + i, X[i], Math.max(-.012, Y[i]), (j ? 1 : -1) * (P - .04) / 2); p.needsUpdate = true; f.computeVertexNormals(); } }
  const poser = () => { met(G, k * 2); met(D, k * 2 + 1); };
  return { g, pages(l) { pages = l; cache.forEach(t => t.dispose()); cache.clear(); k = Math.min(k, Math.max(0, Math.ceil(l.length / 2) - 1)); tour = null; av.visible = ar.visible = false; poser(); return k; },
    aller(n) { if (n === k) return; if (tour) { tour = null; av.visible = ar.visible = false; } const s = n > k ? 1 : -1; tour = { s, t: 0, n }; if (s > 0) { met(av, k * 2 + 1); met(ar, n * 2); met(G, k * 2); met(D, n * 2 + 1); } else { met(av, n * 2 + 1); met(ar, k * 2); met(G, n * 2); met(D, k * 2 + 1); } k = n; courbe(s > 0 ? .02 : 3.12); av.visible = ar.visible = true; },
    cadre(cam, W, H, t, dt, E, r) { if (!r) return false; cam.fov = 24; const tan = Math.tan(12 * Math.PI / 180), el = .98, f = Math.max(3.95 * H / r.width, 3.1 * H / r.height) / (2 * tan), a = E.px * .10; cam.position.set(Math.sin(a) * Math.cos(el) * f, Math.sin(el) * f, Math.cos(a) * Math.cos(el) * f); cam.lookAt(0, -.05, -.05); cam.setViewOffset(W, H, W / 2 - r.left - r.width / 2, H / 2 - r.top - r.height / 2, W, H);
      if (tour) { tour.t += dt / .75; const e = tour.t < 1 ? 1 - Math.pow(1 - tour.t, 2.4) : 1; courbe(tour.s > 0 ? .02 + e * 3.10 : 3.12 - e * 3.10); if (tour.t >= 1) { tour = null; av.visible = ar.visible = false; poser(); } } return true; } };
}

/* ---------- mon chemin : cinq stations sur un viaduc, une par niveau ---------- */
export function ligne() {
  const g = new T.Group(), noms = ['A2', 'B1', 'B2', 'C1', 'C2'], st = [], X = i => (i - 2) * 3.1, acier = mat(0x25304a, .45, .4), pierre = mat(0x5a6480, .8), rouge = mat(0xb3121b, .35), bois = mat(0x8a5230, .6);
  const c = new T.CatmullRomCurve3([-9.6, ...noms.map((_, i) => X(i)), 9.6].map((x, i) => new T.Vector3(x, .15 + i * .20, Math.sin(i * 1.25) * .55)));
  const T0 = c.getSpacedPoints(150), uDe = i => { let b = 0, d = 9; T0.forEach((p, j) => { const e = Math.abs(p.x - X(i)); if (e < d) { d = e; b = j; } }); return b / 150; };
  { const s = new T.Shape([[-.34, 0], [.34, 0], [.34, .16], [-.34, .16]].map(p => new T.Vector2(...p))); const bande = (l, h, m, dy, dz) => { const p = []; const n = 150, pos = [], idx = []; for (let i = 0; i <= n; i++) { const q = T0[i], a = c.getTangentAt(i / n), nx = -a.z, nz = a.x; for (const [k, y] of [[-l / 2, 0], [l / 2, 0], [l / 2, h], [-l / 2, h]]) pos.push(q.x + nx * (k + dz), q.y + y + dy, q.z + nz * (k + dz)); if (i < n) for (let k = 0; k < 4; k++) { const A = i * 4 + k, B = i * 4 + (k + 1) % 4; idx.push(A, B, A + 4, B, B + 4, A + 4); } } const f = new T.BufferGeometry(); f.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); f.setIndex(idx); f.computeVertexNormals(); m.side = T.DoubleSide; return M(g, f, m); };
    bande(.78, .14, pierre, -.14, 0); bande(.035, .05, mat(0xc4cbd8, .25, .9), .03, -.17); bande(.035, .05, mat(0xc4cbd8, .25, .9), .03, .17); }
  const trav = new T.InstancedMesh(rond(.09, .03, .56, .01), mat(0x3b2a22, .9), 150), o3 = new T.Object3D(); for (let i = 0; i < 150; i++) { const u = (i + .5) / 150, p = c.getPointAt(u), a = c.getTangentAt(u); o3.position.set(p.x, p.y + .015, p.z); o3.rotation.y = -Math.atan2(a.z, a.x); o3.updateMatrix(); trav.setMatrixAt(i, o3.matrix); } trav.receiveShadow = true; g.add(trav);
  for (let i = 0; i <= 12; i++) { const p = c.getPointAt(Math.min(1, i / 12)); M(g, rond(.34, 3, .46, .04), pierre, p.x, p.y - 1.64, p.z); }
  noms.forEach((n, i) => { const o = new T.Group(), p = c.getPointAt(uDe(i)); o.position.set(p.x, p.y, p.z - .92); g.add(o); const corps = [];
    M(o, rond(2.15, .22, .94, .05), mat(0x77819c, .8), 0, .02, 0); M(o, rond(2.15, .02, .07, .008), mat(0xf0d9a0, .7), 0, .14, .42); M(o, rond(.4, 3, .6, .04), pierre, 0, -1.55, 0);
    for (const s of [-1, 1]) M(o, rond(.05, 1.0, .05, .01), acier, s * .8, .62, -.25); M(o, rond(2.0, .07, .86, .03), rouge, 0, 1.14, -.05); M(o, rond(1.7, .62, .04, .01), mat(0x8c3b34, .8), 0, .50, -.38); M(o, rond(.8, .05, .22, .01), bois, -.35, .34, -.2); for (const s of [-.68, -.02]) M(o, rond(.04, .2, .2, .01), acier, s, .24, -.2);
    const ens = M(o, rond(1.12, .62, .08, .03), mat(0xf7f3e8, .5), 0, 1.55, .12); const tx = canvasTex(512, 280, (q, W, H) => { q.fillStyle = '#fbf6ea'; q.fillRect(0, 0, W, H); q.fillStyle = '#0e1626'; q.font = '700 230px Cabin'; q.textAlign = 'center'; q.fillText(n, W / 2, H * .81); }); const ec = M(o, new T.PlaneGeometry(1.04, .55), new T.MeshBasicMaterial({ map: tx }), 0, 1.55, .165); for (const s of [-.35, .35]) M(o, rond(.04, .2, .04, .01), acier, s, 1.2, .1);
    const lampes = [-.62, .62].map(x => { const m = new T.MeshBasicMaterial({ color: 0x2a3350 }); M(o, new T.SphereGeometry(.07, 18, 14), m, x, 1.05, .2); const h = halo(0xffb45e, 1.7, 0); h.position.set(x, 1.05, .3); o.add(h); return { m, h }; }); const l = new T.PointLight(0xffb868, 0, 3.6, 1.5); l.position.set(0, 1.0, .75); o.add(l);
    const z = M(g, new T.BoxGeometry(2.6, 3.2, 2.6), new T.MeshBasicMaterial({ visible: false }), p.x, p.y + .7, p.z - .3); z.userData.station = i; st.push({ o, ec, lampes, l, k: 0, z }); });
  const train = new T.Group(); g.add(train); const vitre = new T.MeshBasicMaterial({ color: 0xffdf9e }), wag = [0, 1].map(j => { const w = new T.Group(); M(w, rond(1.02, .56, .46, .12), mat(0xc4131c, .3), 0, .42, 0); M(w, rond(1.04, .07, .47, .02), mat(0xf4efe4, .4), 0, .30, 0); M(w, rond(.94, .06, .40, .03), mat(0x2a3140, .5), 0, .72, 0); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) M(w, rond(.16, .18, .01, .004), vitre, -.33 + i * .22, .48, s * .232); for (const x of [-.3, .3]) M(w, rond(.26, .12, .34, .03), mat(0x10131a, .7), x, .10, 0); if (!j) { M(w, rond(.01, .2, .3, .004), vitre, .512, .5, 0); const h = halo(0xffe2a8, .9, .6); h.position.set(.56, .3, 0); w.add(h); } train.add(w); return w; });
  const eteint = new T.Color(0x2a3350), chaud = new T.Color(0xffe9bd), T1 = [0, 1, 2, 3, 4].map(uDe); let ici = 0, vise = 0, u = null, cx = 0, cy = 0;
  return { g, zones: st.map(s => s.z), etat(niveau, choix) { ici = Math.max(0, noms.indexOf(niveau)); vise = Math.max(0, noms.indexOf(choix)); if (u === null) { u = T1[ici]; cx = X(vise); } },
    cadre(cam, W, H, t, dt, E, r) { if (!r) return false; const large = r.width / r.height > 1.75; cam.fov = 24; const tan = Math.tan(12 * Math.PI / 180), f = Math.max((large ? 15.6 : 4.4) * H / r.width, (large ? 4.6 : 4.3) * H / r.height) / (2 * tan), a = -.16 + E.px * .07 + (E.vue || 0), el = .24;
      cx = doux(cx, large ? 0 : X(vise), 4, dt); cy = doux(cy, large ? 1.05 : .95 + vise * .2, 4, dt); cam.position.set(cx + Math.sin(a) * Math.cos(el) * f, cy + Math.sin(el) * f, Math.cos(a) * Math.cos(el) * f); cam.lookAt(cx, cy, 0); cam.setViewOffset(W, H, W / 2 - r.left - r.width / 2, H / 2 - r.top - r.height / 2, W, H);
      u = doux(u ?? T1[ici], T1[ici], 1.5, dt); wag.forEach((w, j) => { const v = Math.max(.002, Math.min(.998, u + (j ? -.029 : .029))), p = c.getPointAt(v), d = c.getTangentAt(v); w.position.set(p.x, p.y + .06, p.z); w.rotation.set(0, -Math.atan2(d.z, d.x), Math.asin(d.y)); });
      st.forEach((s, i) => { s.k = doux(s.k, i === ici ? 1 : 0, 3, dt); s.lampes.forEach(l => { l.m.color.lerpColors(eteint, chaud, s.k); l.h.material.opacity = s.k * .75; }); s.l.intensity = s.k * 9; const v = i === vise ? 1 : 0; s.o.userData.v = doux(s.o.userData.v || 0, v, 8, dt); s.ec.material.color.setScalar(.42 + .22 * s.o.userData.v + .36 * s.k); }); return true; } };
}
