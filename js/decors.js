// Petits décors en coupe, comme des maquettes : café, hôtel, bureau d'entretien, salle de réunion.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex, graine, halo } from './cabine.js';
import { LIEU } from './donnees.js';

const cache = new Map();
const mat = (c, r = .75, m = 0) => { const k = c + '/' + r + '/' + m; if (!cache.has(k)) cache.set(k, new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m })); return cache.get(k); };
const lum = (c) => new T.MeshBasicMaterial({ color: c });
const M = (g, geo, m, x = 0, y = 0, z = 0, ry = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = !m.isMeshBasicMaterial; g.add(o); return o; };
const B = (g, m, w, h, d, x, y, z, ry = 0, r = .018) => M(g, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m, x, y + h / 2, z, ry);
const C = (g, m, r1, r2, h, x, y, z, n = 28) => M(g, new T.CylinderGeometry(r1, r2, h, n), m, x, y + h / 2, z);
const tour = (g, m, pts, x, y, z, n = 32) => M(g, new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n), m, x, y, z);

const BOIS = 0x8a5230, FONCE = 0x3b2418, LAITON = 0xd6a552;

function piece(g, { mur, mur2, sol, bas }) {
  const L = 4.4, H = 2.9;
  B(g, mat(0x141a28), L + .3, .22, L + .3, 0, -.22, 0, 0, .05);
  M(g, new T.PlaneGeometry(L, L).rotateX(-Math.PI / 2), sol, 0, .002, 0);
  B(g, mur, L + .12, H, .12, 0, 0, -L / 2 - .06, 0, .01); B(g, mur2 || mur, .12, H, L, -L / 2 - .06, 0, 0, 0, .01);
  if (bas) { B(g, bas, L, .95, .04, 0, 0, -L / 2 + .02); B(g, bas, .04, .95, L, -L / 2 + .02, 0, 0); B(g, bas, L, .05, .08, 0, .95, -L / 2 + .04); B(g, bas, .08, .05, L, -L / 2 + .04, .95, 0); }
}
function parquet(c1, c2) {
  const r = graine(3), t = canvasTex(1024, 1024, (c) => { for (let y = 0; y < 16; y++) for (let x = -1; x < 5; x++) { const o = (y % 2) * 128 + (y % 3) * 40; c.fillStyle = r() > .5 ? c1 : c2; c.fillRect(x * 256 + o, y * 64, 255, 63); c.fillStyle = `rgba(0,0,0,${r() * .16})`; c.fillRect(x * 256 + o, y * 64, 255, 63); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x * 256 + o + 255, y * 64, 1.5, 64); c.fillRect(x * 256 + o, y * 64 + 62, 256, 2); } });
  return new T.MeshStandardMaterial({ map: t, roughness: .55 });
}
function damier(a, b) { const t = canvasTex(1024, 1024, c => { for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { c.fillStyle = (i + j) % 2 ? a : b; c.fillRect(i * 86, j * 86, 85, 85); } }); return new T.MeshStandardMaterial({ map: t, roughness: .35 }); }
function moquette(c) { const r = graine(9), t = canvasTex(512, 512, x => { x.fillStyle = c; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${r() > .5 ? '255,255,255' : '0,0,0'},.07)`; x.fillRect(r() * 512, r() * 512, 3, 3); } }); return new T.MeshStandardMaterial({ map: t, roughness: 1 }); }

// Fenêtre sur la ville sous la pluie.
function fenetre(g, w, h, x, y, z, ry, cadre = 0xefe6d6) {
  const o = new T.Group(); o.position.set(x, y, z); o.rotation.y = ry; g.add(o); const r = graine(w * 100 + x * 10 | 0);
  const t = canvasTex(512, Math.round(512 * h / w), (c, W, H) => {
    const d = c.createLinearGradient(0, 0, 0, H); d.addColorStop(0, '#0c1a3a'); d.addColorStop(1, '#2a4378'); c.fillStyle = d; c.fillRect(0, 0, W, H);
    for (let k = 0; k < 2; k++) for (let X = 0; X < W;) { const l = 40 + r() * 70, hh = H * (.25 + r() * .4) * (k ? .7 : 1); c.fillStyle = k ? '#0a1328' : '#152548'; c.fillRect(X, H - hh, l, hh); for (let yy = H - hh + 10; yy < H; yy += 20) for (let xx = X + 7; xx < X + l - 10; xx += 16) if (r() > .55) { c.fillStyle = r() > .3 ? '#ffc777' : '#ff9d4d'; c.fillRect(xx, yy, 8, 11); } X += l + 2; }
    for (let i = 0; i < 260; i++) { c.strokeStyle = `rgba(190,215,255,${.1 + r() * .3})`; const a = r() * W, b = r() * H; c.beginPath(); c.moveTo(a, b); c.lineTo(a - 1, b + 4 + r() * 24); c.stroke(); }
  });
  const v = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t })); v.position.z = .005; o.add(v);
  const m = mat(cadre, .5), e = .055;
  for (const s of [-1, 1]) { B(o, m, e, h + e, .09, s * w / 2, -h / 2 - e / 2, .02); B(o, m, w + e, e, .09, 0, s * h / 2 - e / 2, .02); }
  B(o, m, .03, h, .05, 0, -h / 2, .02); B(o, m, w, .03, .05, 0, .1, .02); B(o, m, w + .2, .04, .18, 0, -h / 2 - .06, .07);
}
const suspension = (g, x, y, z, c, haut = 2.9) => { C(g, mat(0x111111), .006, .006, haut - y, x, y, z, 6); tour(g, new T.MeshStandardMaterial({ color: c, roughness: .4, side: T.DoubleSide }), [[.02, .2], [.05, .18], [.17, .04], [.20, 0]], x, y - .12, z); const b = M(g, new T.SphereGeometry(.05, 16, 12), lum(0xffe9bd), x, y - .09, z); const h = halo(0xffb45e, 1.1, .5); h.position.copy(b.position); g.add(h); };
const lampe = (g, x, y, z, c = 0xf3d9a4) => { C(g, mat(LAITON, .3, 1), .07, .08, .02, x, y, z); C(g, mat(LAITON, .3, 1), .01, .01, .24, x, y, z, 10); tour(g, new T.MeshBasicMaterial({ color: c, side: T.DoubleSide }), [[.07, .15], [.12, 0]], x, y + .22, z); const h = halo(0xffa850, .9, .55); h.position.set(x, y + .28, z); g.add(h); };
const plante = (g, x, z, s = 1) => { tour(g, mat(0xb5613b), [[0, 0], [.11, 0], [.15, .24], [.135, .24], [.12, .2], [0, .2]].map(p => p.map(v => v * s)), x, 0, z); const r = graine(x * 99 + z * 7 | 1), f = new T.SphereGeometry(1, 10, 8), v = [mat(0x2f6b45), mat(0x3f8456), mat(0x245339)]; for (let i = 0; i < 22; i++) { const a = r() * 6.28, h = .32 + r() * .62, o = M(g, f, v[i % 3], x + Math.cos(a) * .17 * s * (1.2 - h * .5), h * s, z + Math.sin(a) * .17 * s * (1.2 - h * .5)); o.scale.set(.045 * s, .15 * s, .02 * s); o.rotation.set((r() - .5) * 1.3, a, (r() - .5) * 1.5); } };
const tasse = (g, x, y, z, c = 0xfdf7ea) => { C(g, mat(c, .3), .062, .045, .01, x, y, z); tour(g, mat(c, .3), [[0, .01], [.022, .01], [.038, .055], [.033, .055], [.02, .018]], x, y, z, 20); C(g, mat(0x3a1c0e, .2), .031, .031, .002, x, y + .044, z); };
const cadre = (g, x, y, z, w, h, ry, dessin, bord = FONCE) => { const o = new T.Group(); o.position.set(x, y, z); o.rotation.y = ry; g.add(o); B(o, mat(bord, .5), w + .06, h + .06, .035, 0, -h / 2 - .03, 0); const p = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: canvasTex(512, Math.round(512 * h / w), dessin), roughness: .8 })); p.position.z = .02; o.add(p); return p; };
const chaise = (g, x, z, ry, c, pied = FONCE) => { const o = new T.Group(); o.position.set(x, 0, z); o.rotation.y = ry; g.add(o); for (const a of [-1, 1]) for (const b of [-1, 1]) C(o, mat(pied, .5), .016, .012, .44, a * .17, 0, b * .17, 10); B(o, mat(c, .8), .42, .07, .42, 0, .43, 0, 0, .03); B(o, mat(c, .8), .42, .44, .06, 0, .54, .19, 0, .03); };
const livres = (g, x, y, z, w, ry = 0, s = 1) => { const o = new T.Group(); o.position.set(x, y, z); o.rotation.y = ry; g.add(o); const r = graine(s * 77), c = [0x9c2f2a, 0x2c4a78, 0xe0c791, 0x33604a, 0xc9773a, 0x6d3f5c]; for (let a = 0; a < w - .04;) { const l = .022 + r() * .03, h = .17 + r() * .09; B(o, mat(c[r() * 6 | 0]), l, h, .15, a + l / 2, 0, 0, 0, .004); a += l + .002; } };

// Personnage de maquette, en bois peint.
function perso(g, x, y, z, ry, { corps, peau = 0xc98d62, cheveux = 0x2a1a14, chignon, cravate, tablier, assis }) {
  const o = new T.Group(); o.position.set(x, y, z); o.rotation.y = ry; g.add(o);
  const h = assis ? .62 : 1.12;
  tour(o, mat(corps, .6), [[0, 0], [.20, 0], [.215, .03], [.19, h * .5], [.165, h * .82], [.10, h * .97], [.06, h], [0, h]], 0, 0, 0);
  for (const s of [-1, 1]) { const b = M(o, new T.CapsuleGeometry(.045, .30, 6, 14), mat(corps, .6), s * .20, h * .70, .07); b.rotation.set(-.75, 0, s * .22); M(o, new T.SphereGeometry(.043, 16, 12), mat(peau, .6), s * .165, h * .70 - .10, .22); }
  if (tablier) { const t = M(o, new T.CylinderGeometry(.186, .222, h * .55, 24, 1, true, -.9, 1.8), new T.MeshStandardMaterial({ color: tablier, roughness: .9, side: T.DoubleSide }), 0, h * .30, 0); t.castShadow = false; }
  if (cravate) { const t = M(o, new T.ConeGeometry(.026, .24, 4), mat(cravate, .5), 0, h * .80, .165); t.rotation.x = Math.PI - .16; }
  const tete = new T.Group(); tete.position.y = h + .13; o.add(tete);
  M(tete, new T.SphereGeometry(.135, 32, 24), mat(peau, .55));
  const ch = M(tete, new T.SphereGeometry(.146, 32, 20, 0, 6.29, 0, 1.55), mat(cheveux, .8), 0, .012, -.018); ch.rotation.x = -.42;
  if (chignon) M(tete, new T.SphereGeometry(.062, 20, 16), mat(cheveux, .8), 0, .09, -.14);
  for (const s of [-1, 1]) M(tete, new T.SphereGeometry(.0125, 10, 8), mat(0x16100d, .3), s * .047, .012, .128);
  const bouche = M(tete, new T.SphereGeometry(.02, 14, 10), mat(0x7a2f2a, .5), 0, -.052, .123); bouche.scale.set(1, .22, .4);
  o.userData = { tete, bouche, y }; return o;
}

const D = {
  cafe(g) {
    piece(g, { mur: mat(0x1f4a45), mur2: mat(0x265650), sol: damier('#e9dfc9', '#2b2a2c'), bas: mat(0x173733, .5) });
    fenetre(g, 1.7, 1.25, -2.19, 1.72, .75, Math.PI / 2);
    B(g, mat(FONCE, .5), 2.6, .98, .55, .55, 0, -1.25); B(g, mat(0xe9e1d2, .25), 2.74, .05, .68, .55, .98, -1.25); for (let i = 0; i < 6; i++) B(g, mat(0x5a3622, .5), .36, .72, .02, -.53 + i * .43, .13, -.965);
    B(g, mat(LAITON, .25, 1), 2.6, .02, .02, .55, .2, -.9);
    const a = mat(0xc4cad2, .22, 1); B(g, mat(0xb3201f, .3), .62, .36, .36, 1.25, 1.03, -1.32, 0, .05); B(g, a, .64, .05, .40, 1.25, 1.39, -1.32); B(g, a, .56, .03, .2, 1.25, 1.05, -1.05); for (const s of [-.14, .14]) { C(g, a, .03, .03, .06, 1.25 + s, 1.17, -1.11); const m = C(g, mat(0x111111), .012, .012, .16, 1.25 + s, 1.12, -1.0); m.rotation.x = Math.PI / 2; } for (let i = 0; i < 5; i++) tasse(g, 1.02 + i * .11, 1.44, -1.32);
    C(g, mat(0xf4efe4, .3), .15, .13, .03, -.42, 1.03, -1.18); for (let i = 0; i < 5; i++) { const c = M(g, new T.TorusGeometry(.045, .022, 10, 20, 4.2), mat(0xc77b34, .6), -.42 + Math.cos(i * 1.26) * .07, 1.09, -1.18 + Math.sin(i * 1.26) * .07); c.rotation.x = 1.57; } const cl = M(g, new T.SphereGeometry(.16, 24, 14, 0, 6.29, 0, 1.57), new T.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .16, roughness: .05 }), -.42, 1.05, -1.18); cl.castShadow = false;
    cadre(g, .55, 2.08, -2.15, 1.7, .85, 0, (c, W, H) => { c.fillStyle = '#17201e'; c.fillRect(0, 0, W, H); c.fillStyle = '#f3ead7'; c.font = '700 44px Cabin'; c.textAlign = 'center'; c.fillText('Today', W / 2, 54); c.font = '500 28px Cabin'; [['Flat white', '3.40'], ['Tea & scone', '5.20'], ['Soup of the day', '6.50'], ['Fish pie', '11.90']].forEach(([a, b], i) => { c.textAlign = 'left'; c.fillText(a, 50, 106 + i * 40); c.textAlign = 'right'; c.fillText(b, W - 50, 106 + i * 40); }); });
    for (const x of [-.25, .55, 1.35]) suspension(g, x, 2.38, -1.1, 0xb3201f);
    C(g, mat(0x1b1b1e, .5), .24, .26, .03, -.85, 0, .95); C(g, mat(0x1b1b1e, .5), .03, .03, .7, -.85, 0, .95); C(g, mat(BOIS, .45), .44, .44, .045, -.85, .7, .95, 48); tasse(g, -.68, .745, 1.10); tasse(g, -1.05, .745, .82); lampe(g, -.86, .745, .92); chaise(g, -.85, 1.68, 0, 0xb3201f); chaise(g, -1.55, .55, -2.1, 0xb3201f);
    for (const x of [0, .75]) { C(g, mat(0x1b1b1e, .5), .02, .02, .68, x, 0, -.55); C(g, mat(0x1b1b1e, .5), .16, .17, .02, x, 0, -.55); C(g, mat(0xb3201f, .7), .17, .16, .07, x, .68, -.55); }
    plante(g, 1.75, 1.7, 1.15); plante(g, -1.85, -1.8, 1.2);
    return perso(g, .28, .30, -1.72, 0, { corps: 0xf2ead9, tablier: 0x25211f, cheveux: 0x3a2115, chignon: true });
  },
  hotel(g) {
    piece(g, { mur: mat(0x5c2230), mur2: mat(0x6b2938), sol: parquet('#8a5a36', '#7a4c2c'), bas: mat(0x3a1a18, .45) });
    M(g, new T.PlaneGeometry(2.6, 1.7).rotateX(-Math.PI / 2), moquette('#1f3a5c'), .3, .008, .85);
    B(g, mat(0x4a2a1a, .4), 2.7, 1.02, .6, .4, 0, -1.05); B(g, mat(0x20303a, .15), 2.84, .05, .74, .4, 1.02, -1.05); for (let i = 0; i < 4; i++) { B(g, mat(0x653a22, .45), .56, .74, .02, -.58 + i * .65, .14, -.74); B(g, mat(LAITON, .25, 1), .40, .012, .02, -.58 + i * .65, .74, -.725); }
    B(g, mat(FONCE, .5), 1.7, 1.05, .10, .45, 1.45, -2.12); for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) { const x = -.27 + i * .205, y = 2.32 - j * .23; B(g, mat(0x1d110c), .17, .19, .03, x, y - .10, -2.06); C(g, mat(LAITON, .25, 1), .008, .008, .02, x, y + .03, -2.03, 8); if ((i * 3 + j * 5) % 4) { B(g, mat(LAITON, .25, 1), .022, .09, .012, x, y - .07, -2.02); C(g, mat(0xb3201f, .5), .022, .022, .012, x, y - .10, -2.02).rotation.x = 1.57; } }
    tour(g, mat(LAITON, .2, 1), [[0, 0], [.075, 0], [.075, .012], [.06, .02], [.05, .05], [.02, .068], [.008, .07], [.008, .085], [0, .087]], .05, 1.07, -.88); lampe(g, 1.45, 1.07, -1.0); lampe(g, -.65, 1.07, -1.15); B(g, mat(0xf4ecd8), .34, .02, .24, .62, 1.07, -.90, .12); B(g, mat(0x22304a), .16, .025, .22, .98, 1.07, -.88, -.2);
    const v = (x, z, c, h, w, ry) => { B(g, mat(c, .6), w, h, .24, x, .05, z, ry, .035); const o = B(g, mat(LAITON, .3, 1), .15, .02, .03, x, h + .1, z, ry); o.castShadow = false; for (const s of [-1, 1]) B(g, mat(0x2a1710, .6), .035, h + .008, .248, x + Math.cos(ry) * s * w * .28, .048, z - Math.sin(ry) * s * w * .28, ry); };
    v(-1.05, .55, 0xb5702f, .52, .72, .35); v(-1.35, 1.05, 0x2f5a6b, .40, .56, .1);
    fenetre(g, 1.3, 1.35, -2.19, 1.72, .55, Math.PI / 2); for (const s of [-1, 1]) B(g, mat(0x8d1f28, .95), .10, 1.8, .26, -2.10, .82, .55 + s * .82, 0, .05); B(g, mat(LAITON, .3, 1), .03, .03, 2.0, -2.05, 2.62, .55);
    const cl = C(g, mat(0xf6efdf, .5), .22, .22, .03, -.98, 2.05, -2.13, 48); cl.rotation.x = 1.57; cl.position.y = 2.05; const an = M(g, new T.TorusGeometry(.22, .02, 12, 48), mat(LAITON, .3, 1), -.98, 2.05, -2.11); an.receiveShadow = false; B(g, mat(0x15110f), .014, .13, .01, -.98, 2.05, -2.10); B(g, mat(0x15110f), .11, .014, .01, -.93, 2.045, -2.10);
    plante(g, 1.8, -1.75, 1.3); plante(g, -1.8, 1.8, 1.1);
    B(g, mat(0x22516b, .9), .78, .30, .72, 1.45, .10, 1.25, -.5, .08); B(g, mat(0x22516b, .9), .78, .50, .18, 1.29, .32, 1.54, -.5, .08); for (const s of [-1, 1]) B(g, mat(0x22516b, .9), .16, .36, .7, 1.45 + s * .36 * .88, .18, 1.25 + s * .36 * .48, -.5, .07);
    return perso(g, .42, .30, -1.62, 0, { corps: 0x1c2b4a, cravate: 0xd6a552, peau: 0x8d5a3b, cheveux: 0x15100e });
  },
  entretien(g) {
    piece(g, { mur: mat(0xc9d2d6), mur2: mat(0xb9c5cc), sol: parquet('#b98a5a', '#a97a4c') });
    M(g, new T.PlaneGeometry(2.9, 2.3).rotateX(-Math.PI / 2), moquette('#23466e'), .15, .008, .1);
    fenetre(g, 1.9, 1.45, -2.19, 1.62, .45, Math.PI / 2, 0x26303c);
    B(g, mat(BOIS, .4), 1.9, .06, .86, .15, .72, -.35); for (const s of [-1, 1]) B(g, mat(0x1c222b, .4, .5), .05, .72, .74, .15 + s * .84, 0, -.35); B(g, mat(0x6d3f24, .45), 1.6, .42, .03, .15, .28, -.10);
    const px = -.32; B(g, mat(0xaab2bd, .3, 1), .42, .016, .28, px, .78, -.40, .25); const ec = B(g, mat(0xaab2bd, .3, 1), .42, .27, .012, px + .035, .79, -.26, .25); ec.rotation.x = .28; B(g, mat(0xfdfaf2), .21, .004, .29, .24, .78, -.16, -.08); B(g, mat(0xfdfaf2), .21, .004, .29, .50, .78, -.22, .16); const st = B(g, mat(0x15181d, .3), .012, .012, .15, .46, .785, -.18, .7); st.castShadow = false; tasse(g, .80, .78, -.18, 0x2f5a6b); lampe(g, .92, .78, -.52); 
    B(g, mat(0x1d2430, .8), .52, .74, .10, .15, .55, -1.36, 0, .06); C(g, mat(0x1d2430, .4), .03, .03, .4, .15, .1, -1.12); C(g, mat(0x1d2430, .4), .27, .28, .04, .15, 0, -1.12);
    chaise(g, .15, .72, 0, 0x2f5a6b, 0x1c222b); chaise(g, 1.5, 1.35, -.9, 0x2f5a6b, 0x1c222b);
    B(g, mat(0x7b4a2b, .5), .05, 1.9, .30, 1.0, 0, -2.02); B(g, mat(0x7b4a2b, .5), .05, 1.9, .30, 2.1, 0, -2.02); for (let i = 0; i < 5; i++) { B(g, mat(0x7b4a2b, .5), 1.12, .035, .30, 1.55, .12 + i * .44, -2.02); if (i < 4) livres(g, 1.05 + (i % 2) * .32, .155 + i * .44, -2.02, .62, 0, i + 2); } B(g, mat(0xe9dfc6), .24, .20, .18, 1.86, .155, -2.0); C(g, mat(0xb3201f, .4), .05, .06, .16, 1.22, 1.915, -2.0); plante(g, -1.75, -1.75, 1.35);
    cadre(g, -.55, 1.80, -2.15, .62, .82, 0, (c, W, H) => { c.fillStyle = '#f2e9d6'; c.fillRect(0, 0, W, H); c.fillStyle = '#b3201f'; c.beginPath(); c.arc(W * .5, H * .40, 120, 0, 7); c.fill(); c.fillStyle = '#23466e'; c.fillRect(0, H * .62, W, H * .38); c.fillStyle = '#e0a34a'; c.fillRect(W * .2, H * .5, 90, H * .3); }); cadre(g, .28, 1.80, -2.15, .62, .82, 0, (c, W, H) => { c.fillStyle = '#23466e'; c.fillRect(0, 0, W, H); c.strokeStyle = '#f2e9d6'; c.lineWidth = 22; for (let i = 1; i < 6; i++) { c.beginPath(); c.arc(W / 2, H * .95, i * 80, Math.PI, 0); c.stroke(); } });
    suspension(g, .15, 2.05, -.35, 0x1d2430);
    return perso(g, .15, .50, -1.06, 0, { corps: 0x8d2430, assis: true, cheveux: 0x4b2a18, chignon: true, peau: 0xe0ac82 });
  },
  reunion(g) {
    piece(g, { mur: mat(0x24395c), mur2: mat(0x2b4369), sol: moquette('#3b4658') });
    fenetre(g, 2.5, 1.35, -2.19, 1.68, .2, Math.PI / 2, 0x11161f);
    M(g, new T.CylinderGeometry(1, 1, .055, 64), mat(0xd9c7a8, .35), .1, .74, .15).scale.set(1.42, 1, .70); C(g, mat(0x151a22, .4, .5), .07, .07, .7, -.5, 0, .15); C(g, mat(0x151a22, .4, .5), .07, .07, .7, .7, 0, .15); for (const x of [-.5, .7]) C(g, mat(0x151a22, .4, .5), .26, .28, .025, x, 0, .15);
    B(g, mat(0x0e1218, .3), 2.0, 1.14, .05, .35, 1.25, -2.14); const e = canvasTex(1024, 576, (c, W, H) => { c.fillStyle = '#f7f4ec'; c.fillRect(0, 0, W, H); c.fillStyle = '#16203a'; c.font = '700 58px Cabin'; c.fillText('Project plan', 60, 96); c.font = '500 34px Cabin'; [['Design', 0, .30, '#2f7d8c'], ['Build', .22, .46, '#e0a34a'], ['Test', .55, .22, '#b3201f'], ['Launch', .80, .14, '#16203a']].forEach(([t, a, l, k], i) => { const y = 160 + i * 92; c.fillStyle = '#16203a'; c.fillText(t, 60, y + 40); c.fillStyle = '#e4dfd2'; c.fillRect(250, y, 700, 56); c.fillStyle = k; c.fillRect(250 + a * 700, y, l * 700, 56); }); }); const ecr = new T.Mesh(new T.PlaneGeometry(1.92, 1.06), new T.MeshBasicMaterial({ map: e, color: 0xdedede })); ecr.position.set(.35, 1.82, -2.11); g.add(ecr);
    chaise(g, -.45, 1.22, 0, 0xc9773a, 0x151a22); chaise(g, .75, 1.22, 0, 0xc9773a, 0x151a22); chaise(g, 1.88, .15, 1.57, 0xc9773a, 0x151a22); chaise(g, -.55, -.98, Math.PI, 0xc9773a, 0x151a22);
    for (const [x, z, r] of [[-.55, .45, .1], [.65, .48, -.15], [1.05, -.02, 1.3]]) { B(g, mat(0x1c222b, .5), .24, .018, .32, x, .77, z, r); } tasse(g, -.2, .77, .42); tasse(g, .95, .77, .40, 0xc9773a); C(g, mat(0xdfe8ee, .1), .05, .045, .17, .12, .77, .12); C(g, mat(0x151a22, .4), .13, .15, .04, .45, .77, .10);
    B(g, mat(0xf4f1ea, .4), .05, .9, 1.0, -2.12, 1.1, -1.55); [[0xe0a34a, .2, -.25], [0xb3201f, .45, -.05], [0x2f7d8c, .15, .2], [0xe0a34a, .5, .25]].forEach(([c, y, z]) => B(g, mat(c), .02, .15, .15, -2.09, 1.25 + y, -1.55 + z));
    for (const x of [-.55, .1, .75]) suspension(g, x, 2.2, .15, 0xe0a34a); plante(g, 1.85, -1.75, 1.3); plante(g, -1.8, 1.8, 1.2);
    const p2 = perso(g, -1.42, .44, .15, 1.45, { corps: 0x2f7d8c, assis: true, peau: 0x7a4a30, cheveux: 0x120d0b }); p2.scale.setScalar(.95);
    return perso(g, .35, .0, -1.15, .1, { corps: 0xe9e1d2, cravate: 0xb3201f, peau: 0xc98d62, cheveux: 0x2a1a14 });
  }
};



/* ---------- les 8 autres lieux ---------- */
const ROUGE = 0xb3201f, ACIER = 0x2a3140;
function dehors(g, sol, muret) { const L = 4.4; B(g, mat(0x141a28), L + .3, .22, L + .3, 0, -.22, 0, 0, .05); M(g, new T.PlaneGeometry(L, L).rotateX(-Math.PI / 2), sol, 0, .002, 0); if (muret) { B(g, muret, L, .6, .16, 0, 0, -L / 2 + .08); B(g, muret, .16, .6, L, -L / 2 + .08, 0, 0); } }
function dalles(a, b, n = 8, m = 8) { const r = graine(21), t = canvasTex(1024, 1024, c => { const w = 1024 / n, h = 1024 / m; for (let y = 0; y < m; y++) for (let x = -1; x < n; x++) { const o = y % 2 * w / 2; c.fillStyle = r() > .5 ? a : b; c.fillRect(x * w + o, y * h, w, h); c.fillStyle = `rgba(0,0,0,${r() * .13})`; c.fillRect(x * w + o, y * h, w, h); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 3; c.strokeRect(x * w + o, y * h, w, h); } }); return new T.MeshStandardMaterial({ map: t, roughness: .5 }); }
const reverbere = (g, x, z, h = 2.5) => { const m = mat(0x11151d, .4, .5); C(g, m, .09, .12, .12, x, 0, z); C(g, m, .03, .045, h, x, 0, z); tour(g, new T.MeshBasicMaterial({ color: 0xffe3ae }), [[.07, 0], [.12, .24]], x, h, z, 6); tour(g, m, [[.15, 0], [.03, .12], [.02, .18], [0, .2]], x, h + .24, z, 6); const l = halo(0xffb45e, 2.2, .55); l.position.set(x, h + .13, z); g.add(l); };
const arbre = (g, x, z, s = 1) => { C(g, mat(0x4a3223, .9), .06 * s, .11 * s, 1.3 * s, x, 0, z, 12); const v = [mat(0x2f6b45, .9), mat(0x3f8456, .9), mat(0x245339, .9)], r = graine(x * 31 + z * 17 | 1), f = new T.IcosahedronGeometry(1, 2); for (let i = 0; i < 13; i++) { const a = r() * 6.28, d = r() * .42 * s, k = (.24 + r() * .18) * s; M(g, f, v[i % 3], x + Math.cos(a) * d, (1.35 + r() * .75) * s, z + Math.sin(a) * d).scale.setScalar(k); } };
const haie = (g, x, z, w, d) => { const r = graine(w * 91 | 1), f = new T.IcosahedronGeometry(1, 1), v = [mat(0x2f6b45, .9), mat(0x245339, .9)]; B(g, v[1], w, .5, d, x, 0, z, 0, .08); for (let i = 0; i < w * d * 60; i++) M(g, f, v[i % 2], x + (r() - .5) * w, .46 + r() * .08, z + (r() - .5) * d).scale.setScalar(.07 + r() * .06); };
const banc = (g, x, z, ry) => { const o = new T.Group(); o.position.set(x, 0, z); o.rotation.y = ry; g.add(o); const b = mat(0x9a6238, .5), m = mat(0x11151d, .4, .5); for (const s of [-1, 1]) { B(o, m, .05, .44, .42, s * .62, 0, 0); B(o, m, .05, .5, .05, s * .62, .42, -.2); } for (let i = 0; i < 4; i++) B(o, b, 1.44, .035, .085, 0, .44, -.15 + i * .105); for (let i = 0; i < 3; i++) B(o, b, 1.44, .085, .03, 0, .58 + i * .12, -.2); };
const carton = (g, x, y, z, w, h, d, ry = 0, c = 0xb98850) => { B(g, mat(c, .9), w, h, d, x, y, z, ry, .012); B(g, mat(0xe0c08a, .6), w + .004, .006, .05, x, y + h, z, ry, .002); };
const rayon = (g, x, z, w, ry, etages, rempli) => { const o = new T.Group(); o.position.set(x, 0, z); o.rotation.y = ry; g.add(o); const m = mat(0x2c4a78, .4, .4); for (const a of [-1, 1]) for (const b of [-1, 1]) B(o, m, .05, etages * .62 + .15, .05, a * w / 2, 0, b * .2); for (let i = 0; i < etages; i++) { B(o, mat(0xc9773a, .5), w, .05, .46, 0, .18 + i * .62, 0); rempli(o, .23 + i * .62, i); } };
const ecran = (g, x, y, z, w, h, ry, dessin) => { const o = new T.Group(); o.position.set(x, y, z); o.rotation.y = ry; g.add(o); B(o, mat(0x0e1218, .3), w + .08, h + .08, .05, 0, -h / 2 - .04, 0); const p = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: canvasTex(1024, Math.round(1024 * h / w), dessin), color: 0xdedede })); p.position.z = .028; o.add(p); };
const telephone = (g, x, y, z, ry = 0) => { const o = new T.Group(); o.position.set(x, y, z); o.rotation.y = ry; g.add(o); B(o, mat(0x15171c, .3), .24, .05, .2, 0, 0, 0, 0, .02); B(o, mat(0x15171c, .3), .24, .035, .05, 0, .06, -.05, 0, .015); for (let i = 0; i < 9; i++) B(o, mat(0xe9e1d2), .026, .008, .02, -.04 + i % 3 * .04, .05, .01 + (i / 3 | 0) * .03, 0, .003); };

Object.assign(D, {
  abribus(g) {
    dehors(g, dalles('#6d7686', '#626b7b'), null);
    B(g, mat(0x1d232e, .5), 4.4, .012, 1.0, 0, 0, 1.7, 0, .004); B(g, mat(0x9aa3b2, .7), 4.4, .07, .1, 0, 0, 1.15); for (let i = 0; i < 4; i++) B(g, mat(0xe9e1d2), .6, .006, .07, -1.6 + i * 1.07, .013, 1.72, 0, .002);
    const v = new T.MeshPhysicalMaterial({ color: 0xa9c8ff, transparent: true, opacity: .16, roughness: .05, metalness: 0 }), m = mat(ACIER, .35, .6);
    for (const x of [-1.5, .9]) for (const z of [-1.5, -.35]) B(g, m, .06, 2.15, .06, x, 0, z); B(g, mat(ROUGE, .35), 2.7, .12, 1.5, -.3, 2.15, -.95, 0, .04); B(g, lum(0xffe9c4), 2.0, .02, .10, -.3, 2.13, -.95); const h = halo(0xffc477, 2.6, .35); h.position.set(-.3, 2.05, -.9); g.add(h);
    for (const [w, x, z, r] of [[2.34, -.3, -1.5, 0], [1.05, -1.5, -.92, Math.PI / 2]]) M(g, new T.PlaneGeometry(w, 1.8), v, x, 1.15, z, r).castShadow = false;
    B(g, mat(0x9a6238, .5), 1.7, .05, .34, -.5, .44, -1.22); for (const x of [-1.15, .15]) B(g, m, .05, .44, .3, x, 0, -1.22);
    cadre(g, .92, 1.25, -.92, .85, 1.35, Math.PI / 2, (c, W, H) => { c.fillStyle = '#f2e9d6'; c.fillRect(0, 0, W, H); c.strokeStyle = '#b3201f'; c.lineWidth = 16; c.beginPath(); c.moveTo(90, 160); c.lineTo(90, H - 200); c.lineTo(330, H - 90); c.stroke(); c.fillStyle = '#16203a'; c.font = '700 54px Cabin'; c.fillText('Night buses', 60, 90); c.font = '500 36px Cabin'; ['Market Square', 'Old Mill', 'Harbour', 'Hill Road'].forEach((t, i) => { c.beginPath(); c.arc(90, 200 + i * 105, 18, 0, 7); c.fill(); c.fillText(t, 135, 212 + i * 105); }); }, ACIER);
    C(g, m, .03, .03, 2.3, 1.65, 0, .85); B(g, mat(ROUGE, .4), .5, .36, .05, 1.65, 2.0, .85); const p = cadre(g, 1.65, 2.18, .885, .42, .27, 0, (c, W, H) => { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.fillStyle = '#16203a'; c.font = '700 130px Cabin'; c.textAlign = 'center'; c.fillText('BUS', W / 2, H * .66); }, ROUGE); p.castShadow = false;
    reverbere(g, -1.85, .75, 2.6); arbre(g, 1.6, -1.55, .95); B(g, mat(0x2f5a6b, .6), .3, .4, .2, .35, 0, -.62, .3, .05);
    return perso(g, -.35, .02, -.62, .35, { corps: 0xe0a34a, cheveux: 0x1b1210, peau: 0x9a6442 });
  },
  salon(g) {
    piece(g, { mur: mat(0x2f4a3c), mur2: mat(0x355444), sol: parquet('#8a5a36', '#7a4c2c') });
    M(g, new T.CylinderGeometry(1.25, 1.25, .012, 64), moquette('#7a2a2c'), .15, .008, .35); M(g, new T.CylinderGeometry(1.05, 1.05, .014, 64), moquette('#c9a36a'), .15, .009, .35);
    B(g, mat(0xe7dfd0, .5), 1.7, 1.15, .32, .2, 0, -2.02); B(g, mat(0xe7dfd0, .4), 1.9, .07, .42, .2, 1.15, -2.0); B(g, mat(0x0d0b0b, .9), .95, .78, .04, .2, .06, -1.85);
    for (const [x, h, c] of [[-.05, .34, 0xff7a24], [.2, .48, 0xffa63c], [.42, .30, 0xff7a24], [.12, .24, 0xffe08a], [.3, .22, 0xffe08a]]) { const f = M(g, new T.SphereGeometry(1, 16, 12), lum(c), x, .14 + h / 2, -1.80); f.scale.set(.085, h / 2, .03); } const hf = halo(0xff8a34, 2.2, .7); hf.position.set(.2, .42, -1.6); g.add(hf); for (const s of [-1, 1]) { const l = C(g, mat(0x4a2e1d, .9), .05, .05, .62, .2, .05, -1.78 + s * .03); l.rotation.z = 1.57 + s * .18; l.position.y = .13; }
    cadre(g, .2, 1.85, -2.15, 1.1, .74, 0, (c, W, H) => { const d = c.createLinearGradient(0, 0, 0, H); d.addColorStop(0, '#f0c48a'); d.addColorStop(1, '#c9773a'); c.fillStyle = d; c.fillRect(0, 0, W, H); c.fillStyle = '#fff4dc'; c.beginPath(); c.arc(W * .68, H * .36, 42, 0, 7); c.fill(); c.fillStyle = '#2f5a6b'; c.beginPath(); c.moveTo(0, H * .7); c.quadraticCurveTo(W * .3, H * .4, W * .6, H * .72); c.quadraticCurveTo(W * .8, H * .55, W, H * .7); c.lineTo(W, H); c.lineTo(0, H); c.fill(); }, LAITON);
    fenetre(g, 1.3, 1.3, -2.19, 1.65, .7, Math.PI / 2); for (const s of [-1, 1]) B(g, mat(0xc9773a, .95), .10, 1.85, .28, -2.10, .75, .7 + s * .84, 0, .05); B(g, mat(LAITON, .3, 1), .03, .03, 2.1, -2.05, 2.6, .7);
    const fauteuil = (x, z, ry, c) => { const o = new T.Group(); o.position.set(x, 0, z); o.rotation.y = ry; g.add(o); const m = mat(c, .9); B(o, m, .84, .32, .76, 0, .1, 0, 0, .08); B(o, m, .84, .72, .2, 0, .28, -.32, 0, .09); for (const s of [-1, 1]) B(o, m, .17, .42, .74, s * .38, .16, .02, 0, .07); }; fauteuil(-.95, -.55, .7, 0x23466e); fauteuil(1.35, .95, -2.4, 0xb5702f);
    C(g, mat(BOIS, .45), .36, .36, .04, .2, .42, .45, 40); for (let i = 0; i < 3; i++) { const a = i * 2.1; C(g, mat(FONCE, .5), .018, .018, .42, .2 + Math.cos(a) * .24, 0, .45 + Math.sin(a) * .24, 10); } tasse(g, .06, .46, .38); tasse(g, .36, .46, .55, 0xe0a34a); B(g, mat(0x9c2f2a), .2, .03, .28, .25, .46, .28, .4);
    B(g, mat(0x5a3622, .5), .05, 1.9, .3, 1.45, 0, -2.02); B(g, mat(0x5a3622, .5), .05, 1.9, .3, 2.15, 0, -2.02); for (let i = 0; i < 5; i++) { B(g, mat(0x5a3622, .5), .72, .035, .3, 1.8, .1 + i * .44, -2.02); if (i < 4) livres(g, 1.49, .135 + i * .44, -2.02, .6, 0, i + 5); } lampe(g, -.62, 1.22, -1.98); plante(g, -1.75, -1.75, 1.35); plante(g, -1.8, 1.85, 1);
    return perso(g, -.93, .36, -.53, .7, { corps: 0xc9773a, assis: true, cheveux: 0x3a2115, chignon: true, peau: 0xd9a27a });
  },
  parc(g) {
    dehors(g, new T.MeshStandardMaterial({ map: moquette('#2c5a40').map, roughness: 1 }));
    M(g, new T.PlaneGeometry(1.5, 4.4).rotateX(-Math.PI / 2), dalles('#b3a184', '#a4926f', 5, 12), .35, .006, 0, 0); haie(g, -.2, -2.0, 3.9, .3); haie(g, -2.0, .2, .3, 3.8);
    arbre(g, -1.35, -1.25, 1.25); arbre(g, 1.75, -1.5, 1.05); arbre(g, -1.55, 1.5, .8); reverbere(g, 1.35, -.55, 2.4); banc(g, -.75, -.1, .5);
    C(g, mat(0x8fa3b8, .7), .42, .48, .16, .35, 0, -1.35, 40); C(g, mat(0x8fa3b8, .7), .07, .1, .5, .35, .1, -1.35); tour(g, mat(0x8fa3b8, .7), [[0, 0], [.12, .02], [.28, .12], [.26, .13], [.1, .06], [0, .05]], .35, .58, -1.35); C(g, mat(0x3f78a8, .1), .38, .38, .01, .35, .155, -1.35, 40); C(g, mat(0x3f78a8, .1), .22, .22, .01, .35, .67, -1.35, 32);
    const r = graine(44), f = new T.SphereGeometry(.035, 10, 8); for (let i = 0; i < 34; i++) { const x = r() > .4 ? 1.5 + r() * .6 : -1.7 + r() * .7, z = r() * 2 - .1; C(g, mat(0x3f8456), .006, .006, .12, x, 0, z, 6); M(g, f, mat([0xb3201f, 0xe0a34a, 0xf2ead9][i % 3], .7), x, .14, z).castShadow = false; }
    for (const [x, z, a] of [[.6, 1.2, .5], [.25, 1.45, 2.1], [.8, 1.6, 4]]) { const o = new T.Group(); o.position.set(x, 0, z); o.rotation.y = a; g.add(o); const c = M(o, new T.SphereGeometry(.075, 16, 12), mat(0x8c97a8, .7), 0, .09, 0); c.scale.set(1.35, .9, .9); M(o, new T.SphereGeometry(.038, 12, 10), mat(0x5d6c86, .6), .095, .16, 0); B(o, mat(0x5d6c86, .7), .1, .015, .05, -.12, .08, 0); }
    return perso(g, -.72, .47, -.08, .5, { corps: 0x2f7d8c, assis: true, cheveux: 0x15100e, chignon: true, peau: 0x8d5a3b });
  },
  boutique(g) {
    piece(g, { mur: mat(0xd8cbb4), mur2: mat(0xe2d6c0), sol: parquet('#c79a68', '#b98a5a') });
    fenetre(g, 2.0, 1.7, -2.19, 1.45, .5, Math.PI / 2, 0x1c222b);
    for (let j = 0; j < 3; j++) { B(g, mat(BOIS, .45), 2.3, .05, .32, -.65, .7 + j * .55, -2.02); for (let i = 0; i < 6; i++) { const x = -1.6 + i * .38, y = .75 + j * .55; if (j === 1) { C(g, mat([ROUGE, 0x2f5a6b, 0xe0a34a][i % 3], .4), .07, .08, .2, x, y, -2.0); C(g, mat(0x1c222b), .035, .035, .05, x, y + .2, -2.0); } else B(g, mat([0x2f5a6b, 0xe9e1d2, ROUGE, 0x1c222b][(i + j) % 4], .6), .22, .28 - (i % 2) * .08, .16, x, y, -2.0); } B(g, lum(0xffe3b0), 2.2, .012, .02, -.65, .69 + j * .55, -1.88); }
    cadre(g, 1.45, 1.75, -2.15, 1.0, 1.25, 0, (c, W, H) => { c.fillStyle = '#b3201f'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '700 128px Cabin'; c.fillText('Try it', W / 2, H * .36); c.fillText('today', W / 2, H * .56); c.font = '500 44px Cabin'; c.fillText('Ask us anything', W / 2, H * .78); });
    C(g, mat(0xf4efe4, .4), .5, .55, .72, .25, 0, .35, 48); C(g, mat(ROUGE, .5), .46, .46, .03, .25, .72, .35, 48);
    tour(g, mat(0xcfd6de, .2, .8), [[0, 0], [.17, 0], [.19, .03], [.19, .3], [.15, .36], [.15, .4], [0, .4]], .25, .75, .35); C(g, mat(0x15171c, .3), .16, .16, .05, .25, 1.15, .35); B(g, mat(0x15171c, .3), .05, .26, .04, .49, .82, .35, 0, .02); const h = halo(0xffc477, 1.3, .35); h.position.set(.25, 1.0, .4); g.add(h); suspension(g, .25, 2.2, .35, 0x1c222b);
    B(g, mat(FONCE, .5), .6, .95, 1.3, 1.75, 0, -.85); B(g, mat(0xe9e1d2, .3), .7, .05, 1.42, 1.75, .95, -.85); B(g, mat(0x1c222b, .4), .26, .2, .3, 1.75, 1.0, -.8, -.6); for (const [x, c] of [[-1.4, 0xb3201f], [-1.12, 0x2f5a6b]]) { B(g, mat(c, .8), .24, .32, .13, x, 0, 1.35, .3, .015); const a = M(g, new T.TorusGeometry(.055, .008, 8, 20, 3.14), mat(0xf4efe4), x, .32, 1.35, .3); a.castShadow = false; } plante(g, -1.8, -1.0, 1.2); plante(g, 1.8, 1.75, 1.15);
    return perso(g, -.78, .02, -.05, .45, { corps: 0x23466e, cravate: 0xe0a34a, cheveux: 0x4b2a18, peau: 0xe0ac82 });
  },
  entrepot(g) {
    piece(g, { mur: mat(0x7d8794), mur2: mat(0x8b95a2), sol: dalles('#6b7078', '#666b73', 3, 3) });
    const r = graine(5); for (const [x, w] of [[-1.0, 1.9], [1.05, 1.9]]) rayon(g, x, -1.85, w, 0, 4, (o, y, i) => { for (let a = -w / 2 + .1; a < w / 2 - .3;) { const l = .26 + r() * .22, h = .22 + r() * .24; carton(o, a + l / 2, y, 0, l, h, .36, 0, [0xb98850, 0xa87642, 0xc99a62][r() * 3 | 0]); a += l + .04; } });
    B(g, mat(0x3a4250, .5), .05, 2.1, 1.7, -2.17, 0, .7); for (let i = 0; i < 9; i++) B(g, mat(0x56606f, .45, .4), .06, .2, 1.62, -2.15, .06 + i * .225, .7); 
    for (let i = 0; i < 3; i++) { B(g, mat(0x9a6a3c, .9), 1.0, .035, .13, 1.4, .10, 1.05 + i * .32); } for (const x of [1.0, 1.4, 1.8]) B(g, mat(0x85582f, .9), .09, .1, .8, x, 0, 1.37); carton(g, 1.18, .14, 1.2, .46, .4, .4); carton(g, 1.66, .14, 1.22, .42, .34, .4, .06, 0xa87642); carton(g, 1.4, .14, 1.62, .5, .3, .3, 0, 0xc99a62); carton(g, 1.32, .54, 1.24, .4, .3, .34, .3);
    B(g, mat(BOIS, .5), 1.7, .06, .8, -.35, .78, .25); for (const a of [-1, 1]) for (const b of [-1, 1]) B(g, mat(ACIER, .4, .5), .05, .78, .05, -.35 + a * .77, 0, .25 + b * .33); B(g, mat(0xfdfaf2), .22, .006, .3, -.55, .84, .32, .15); B(g, mat(0xfdfaf2), .22, .006, .3, -.2, .84, .38, -.1); B(g, mat(0x15171c, .3), .13, .025, .2, .12, .84, .25, .25); carton(g, -.95, .84, .2, .26, .2, .24, .2); tasse(g, .3, .84, .1, ROUGE); C(g, mat(0xf0b52c, .4), .13, .15, .1, -.02, .84, -.02, 24);
    for (const x of [-.9, .7]) suspension(g, x, 2.35, .1, 0x2c4a78); C(g, mat(0xe0702c, .6), .02, .15, .42, -1.55, .03, 1.75); B(g, mat(0xe0702c, .6), .36, .03, .36, -1.55, 0, 1.75); C(g, mat(0xf4efe4), .075, .095, .09, -1.55, .2, 1.75);
    return perso(g, -.35, .02, -.42, 0, { corps: 0xe0702c, cheveux: 0x15100e, peau: 0x7a4a30 });
  },
  service(g) {
    piece(g, { mur: mat(0x31517a), mur2: mat(0x3a5c87), sol: damier('#d5dbe4', '#c5cdd8') });
    B(g, mat(0x10141c, .4), 1.15, 2.2, .06, -1.2, 0, -2.17); const v = new T.Mesh(new T.PlaneGeometry(1.0, 2.05), new T.MeshBasicMaterial({ color: 0x1d3560 })); v.position.set(-1.2, 1.08, -2.13); g.add(v); B(g, mat(LAITON, .3, 1), .03, .5, .04, -.78, .85, -2.11);
    ecran(g, .85, 1.98, -2.13, 1.5, .72, 0, (c, W, H) => { c.fillStyle = '#0c1424'; c.fillRect(0, 0, W, H); c.fillStyle = '#ffd08a'; c.font = '500 74px Cabin'; c.fillText('Now serving', 70, 130); c.font = '700 260px Cabin'; c.fillText('A 47', 70, 390); });
    B(g, mat(0xf1ece0, .4), 3.1, .96, .55, .35, 0, .55); B(g, mat(ROUGE, .5), 3.1, .14, .02, .35, .62, .84); B(g, mat(BOIS, .4), 3.24, .05, .7, .35, .96, .55); B(g, mat(0x15171c, .4), .5, .34, .03, 1.15, 1.09, .62, Math.PI - .3); C(g, mat(0x15171c, .4), .02, .02, .1, 1.15, 1.01, .6); B(g, mat(0x2a3140, .5), .4, .02, .14, 1.1, 1.01, .84, -.2); telephone(g, .55, 1.01, .7, Math.PI + .2);
    carton(g, -.35, 1.01, .5, .46, .28, .34, .22); B(g, mat(0xf4efe4), .17, .004, .12, -.35, 1.292, .52, .22, .001); for (const [x, y, w, h] of [[-1.7, 0, .6, .46], [-1.68, .46, .48, .36], [-1.2, 0, .38, .3]]) carton(g, x, y, 1.65, w, h, .44, .06, y ? 0xc99a62 : 0xb98850);
    for (const x of [.6, 1.1, 1.6]) { const o = new T.Group(); o.position.set(x + .1, 0, -1.75); g.add(o); B(o, mat(0xe0a34a, .5), .42, .05, .4, 0, .43, 0); B(o, mat(0xe0a34a, .5), .42, .42, .05, 0, .5, -.2); C(o, mat(ACIER, .4, .5), .02, .02, .43, 0, 0, 0); } B(g, mat(ACIER, .4, .5), 1.5, .04, .06, 1.2, .2, -1.75);
    cadre(g, -2.15, 1.6, .5, 1.5, .8, Math.PI / 2, (c, W, H) => { c.fillStyle = '#f2e9d6'; c.fillRect(0, 0, W, H); c.fillStyle = '#16203a'; c.font = '700 66px Cabin'; c.textAlign = 'center'; c.fillText('How can', W / 2, H * .42); c.fillText('we help?', W / 2, H * .72); }); plante(g, -1.8, -1.0, 1.1); for (const x of [-.5, .35, 1.2]) suspension(g, x, 2.3, .55, ROUGE);
    return perso(g, .05, .02, -.12, .1, { corps: 0x6d3f5c, cheveux: 0x6b6b70, peau: 0xd9a27a });
  },
  secretariat(g) {
    piece(g, { mur: mat(0x3d5f63), mur2: mat(0x466b6f), sol: parquet('#9a6a44', '#8a5c3a'), bas: mat(0x24393c, .5) });
    B(g, mat(FONCE, .45), 1.1, 2.3, .07, 1.35, 0, -2.16); B(g, mat(0x6d3f24, .4), .94, 2.18, .07, 1.35, 0, -2.13); for (const y of [.25, 1.25]) B(g, mat(0x7d4a2b, .4), .66, .75, .03, 1.35, y, -2.10); M(g, new T.SphereGeometry(.045, 20, 16), mat(LAITON, .2, 1), 1.0, 1.08, -2.05); cadre(g, 1.35, 1.68, -2.075, .5, .15, 0, (c, W, H) => { c.fillStyle = '#d6a552'; c.fillRect(0, 0, W, H); c.fillStyle = '#22160c'; c.font = '700 104px Cabin'; c.textAlign = 'center'; c.fillText('Director', W / 2, H * .72); }, LAITON);
    fenetre(g, 1.5, 1.25, -2.19, 1.75, .75, Math.PI / 2); B(g, mat(BOIS, .4), 1.9, .06, .8, -.35, .74, -.1); B(g, mat(0x6d3f24, .45), 1.8, .66, .05, -.35, .08, .22); for (const s of [-1, 1]) B(g, mat(0x6d3f24, .45), .05, .74, .74, -.35 + s * .9, 0, -.1);
    telephone(g, .22, .8, .02, .2); B(g, mat(0xfdfaf2), .4, .01, .3, -.32, .8, .06, .05); B(g, mat(0x8d2430, .6), .42, .016, .32, -.32, .79, .06, .05); lampe(g, -1.05, .8, -.15, 0x7fd0b0); tasse(g, .45, .8, -.25); B(g, mat(0x15171c, .4), .46, .32, .03, -.72, .87, -.02, Math.PI + .35); C(g, mat(0x15171c, .4), .02, .06, .08, -.72, .8, -.02);
    for (const x of [-1.35, -.82]) { B(g, mat(0x6c7788, .4, .3), .48, 1.2, .5, x, 0, -1.92); for (let i = 0; i < 3; i++) { B(g, mat(0x7f8b9d, .4, .3), .42, .35, .02, x, .05 + i * .385, -1.66); B(g, mat(LAITON, .3, 1), .14, .02, .03, x, .28 + i * .385, -1.645); } } livres(g, -1.55, 1.2, -1.95, .55, 0, 8); plante(g, -.45, -1.85, .8); const cl = C(g, mat(0xf6efdf, .5), .24, .24, .03, .25, 2.05, -2.13, 48); cl.rotation.x = 1.57; cl.position.y = 2.05; B(g, mat(0x15110f), .014, .15, .01, .25, 2.05, -2.10); B(g, mat(0x15110f), .12, .014, .01, .30, 2.045, -2.10);
    chaise(g, 1.55, .9, -1.0, 0xc9773a); chaise(g, 1.65, .2, -1.57, 0xc9773a); suspension(g, -.35, 2.2, -.1, 0xe0a34a); plante(g, -1.8, 1.8, 1.1);
    return perso(g, -.32, .44, -.68, .08, { corps: 0xe0a34a, assis: true, cheveux: 0x15100e, chignon: true, peau: 0xb97a50 });
  },
  presentation(g) {
    piece(g, { mur: mat(0x3a2f4f), mur2: mat(0x45395d), sol: moquette('#4a4458') });
    ecran(g, .1, 1.72, -2.13, 2.7, 1.5, 0, (c, W, H) => { c.fillStyle = '#f7f4ec'; c.fillRect(0, 0, W, H); c.fillStyle = '#16203a'; c.font = '700 62px Cabin'; c.fillText('Results', 70, 105); c.strokeStyle = '#d6d0c2'; c.lineWidth = 3; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(70, 190 + i * 95); c.lineTo(W - 70, 190 + i * 95); c.stroke(); } [.34, .46, .42, .62, .78, .96].forEach((v, i) => { c.fillStyle = i === 5 ? '#b3201f' : '#2f5a6b'; c.fillRect(110 + i * 145, 480 - v * 290, 88, v * 290); }); });
    const h = halo(0xcfe0ff, 3.4, .22); h.position.set(.1, 1.7, -1.7); g.add(h); B(g, mat(BOIS, .45), .56, .95, .4, 1.62, 0, -1.15, -.35); B(g, mat(0x6d3f24, .4), .66, .05, .5, 1.62, .95, -1.13, -.35); B(g, mat(0xfdfaf2), .3, .01, .22, 1.62, 1.0, -1.12, -.35); const mi = C(g, mat(0x15171c, .3), .008, .008, .28, 1.45, 1.0, -1.2, 8); mi.rotation.z = .2; M(g, new T.SphereGeometry(.028, 14, 12), mat(0x15171c, .6), 1.42, 1.28, -1.2);
    B(g, mat(0xd9c7a8, .35), 2.3, .06, .8, -.35, .74, .35, 0, .03); for (const s of [-1, 1]) B(g, mat(ACIER, .4, .5), .06, .74, .6, -.35 + s * 1.0, 0, .35); B(g, mat(0x1c222b, .5), .24, .018, .32, -.35, .8, .38, .1); B(g, mat(0xfdfaf2), .21, .006, .29, .1, .8, .42, -.15); tasse(g, -.75, .8, .45); C(g, mat(0xdfe8ee, .1), .045, .04, .15, .45, .8, .3);
    for (const [x, c] of [[-1.0, 0xc9773a], [.3, 0xc9773a]]) chaise(g, x, 1.35, 0, c, ACIER); fenetre(g, 1.6, 1.2, -2.19, 1.75, .6, Math.PI / 2, 0x11161f); plante(g, 1.8, 1.75, 1.2); plante(g, -1.85, -1.8, 1.25); for (const x of [-1.0, .3]) suspension(g, x, 2.35, .35, 0xe0a34a);
    return perso(g, -.35, .46, -.28, .12, { corps: 0x16203a, assis: true, cravate: ROUGE, cheveux: 0x8a8a90, peau: 0xe0ac82 });
  }
});

// Le plateau télé : bureau en arc, mur d'écrans, projecteurs, caméras et panier. Aucun logo de chaîne.
D.plateau = g => {
  const noir = mat(0x12161f, .45, .3), blanc = lum(0xdfe9ff), rouge = lum(0xff3b36), bleu = lum(0x4f8dff);
  const sol = canvasTex(1024, 1024, (c, W) => { c.fillStyle = '#101b36'; c.fillRect(0, 0, W, W); c.strokeStyle = 'rgba(150,185,255,.55)'; c.lineWidth = 7; c.beginPath(); c.arc(W * .5, W * .42, 400, 0, 7); c.stroke(); c.strokeStyle = 'rgba(255,75,70,.8)'; c.beginPath(); c.arc(W * .5, W * .42, 445, 0, 7); c.stroke(); });
  piece(g, { mur: mat(0x1c3470, .65), mur2: mat(0x223d80, .65), sol: new T.MeshStandardMaterial({ map: sol, roughness: .22, metalness: .25 }) });
  // Écran géant : il affiche le sujet du débat.
  const W = 1024, H = 500, toile = document.createElement('canvas'); toile.width = W; toile.height = H; const tx = new T.CanvasTexture(toile); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
  g.userData.titre = t => { const c = toile.getContext('2d'), d = c.createLinearGradient(0, 0, W, H); d.addColorStop(0, '#16336e'); d.addColorStop(1, '#0a1531'); c.fillStyle = d; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(120,165,255,.28)'; c.lineWidth = 5; c.beginPath(); c.arc(W * .84, H * .5, 230, 0, 7); c.moveTo(W * .84 - 230, H * .5); c.lineTo(W * .84 + 230, H * .5); c.moveTo(W * .84, H * .5 - 230); c.lineTo(W * .84, H * .5 + 230); c.stroke();
    c.fillStyle = '#d5161c'; c.fillRect(56, 54, 126, 54); c.fillStyle = '#fff'; c.font = '700 36px Cabin'; c.textBaseline = 'alphabetic'; c.fillText('LIVE', 81, 94); c.fillStyle = '#b9ccf5'; c.font = '600 36px Cabin'; c.fillText('Basketball debate', 208, 94);
    let n = 104, l; const mots = String(t || 'Your opinion matters').split(' '); do { c.font = `700 ${n}px Cabin`; l = ['']; for (const m of mots) { const e = (l.at(-1) + ' ' + m).trim(); if (c.measureText(e).width > W - 130 && l.at(-1)) l.push(m); else l[l.length - 1] = e; } n -= 6; } while ((l.length > 2 || l.some(x => c.measureText(x).width > W - 110)) && n > 50); c.fillStyle = '#fff'; l.slice(0, 3).forEach((x, i) => c.fillText(x, 56, 236 + i * (n + 12))); tx.needsUpdate = true; };
  g.userData.titre(); { const w = 3.0, h = w * H / W; B(g, noir, w + .1, h + .1, .06, .1, 1.18, -2.15); const p = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tx })); p.position.set(.1, 1.18 + .05 + h / 2, -2.115); g.add(p); const a = halo(0x4f7dff, 4, .26); a.position.set(.1, 1.9, -1.8); g.add(a); }
  // Bandes de lumière au mur, et panneaux verticaux à gauche.
  B(g, rouge, 4.3, .035, .02, 0, 1.02, -2.185, 0, .008); B(g, blanc, 4.3, .018, .02, 0, .94, -2.185, 0, .006); B(g, rouge, .02, .035, 4.3, -2.185, 1.02, 0, 0, .008); B(g, blanc, .02, .018, 4.3, -2.185, .94, 0, 0, .006);
  for (let i = 0; i < 5; i++) { B(g, mat(0x182a55, .5), .05, 1.5, .5, -2.17, 1.18, -1.55 + i * .74); B(g, i % 2 ? rouge : bleu, .02, 1.3, .035, -2.13, 1.28, -1.75 + i * .74, 0, .008); }
  // Estrade et bureau en arc.
  C(g, mat(0x1a2a52, .35, .2), 1.86, 1.9, .07, .1, 0, -.35, 64); { const t = M(g, new T.TorusGeometry(1.88, .014, 8, 90), rouge, .1, .075, -.35); t.rotation.x = Math.PI / 2; }
  const arc = (r1, r2, h, m, y) => { const s = new T.Shape(); s.absarc(0, 0, r2, Math.PI * 1.06, Math.PI * 1.94, false); s.absarc(0, 0, r1, Math.PI * 1.94, Math.PI * 1.06, true); const o = new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 48 }); o.rotateX(-Math.PI / 2); return M(g, o, m, .1, y, -.62); };
  arc(1.08, 1.30, .66, mat(0xb3181d, .35), .09); arc(.86, 1.38, .05, mat(0xf1f4fa, .2), .75); arc(1.295, 1.315, .03, blanc, .60); arc(1.295, 1.315, .03, blanc, .20);
  for (const [x, z, r] of [[-.62, .20, .25], [.38, .42, -.1], [1.0, .12, -.6]]) { B(g, mat(0xfdfaf2), .2, .008, .27, x, .80, z, r, .003); C(g, mat(0xdfe8ee, .1), .032, .028, .1, x + .19, .80, z - .1); }
  for (const x of [-.45, .2]) { C(g, noir, .035, .04, .02, x, .80, .18); const t = C(g, noir, .005, .005, .2, x, .81, .16, 8); t.rotation.x = -.35; M(g, new T.SphereGeometry(.02, 12, 10), noir, x, 1.0, .125); }
  chaise(g, 1.08, -.55, -2.5, 0xe9eef8, 0x2a3140);                                             // ta place, libre
  // Panier, ballon, caméras, projecteurs.
  const ballon = (x, y, z, r) => M(g, new T.SphereGeometry(r, 32, 24), new T.MeshStandardMaterial({ roughness: .75, map: canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#d2691e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1b120d'; c.lineWidth = 6; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); for (const u of [0, .25, .5, .75, 1]) { c.moveTo(u * w, 0); c.lineTo(u * w, h); } c.stroke(); }) }), x, y, z, .5);
  C(g, noir, .19, .23, .07, -1.72, 0, -1.72); C(g, noir, .03, .03, 1.62, -1.72, .05, -1.72, 14); B(g, mat(0xf1f4fa, .3), .72, .46, .03, -1.66, 1.5, -1.62, .72); { const a = M(g, new T.TorusGeometry(.12, .012, 10, 32), mat(0xe2531d, .4), -1.55, 1.56, -1.49); a.rotation.x = Math.PI / 2; const f = M(g, new T.CylinderGeometry(.118, .07, .2, 14, 3, true), new T.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: .6 }), -1.55, 1.45, -1.49); f.castShadow = false; }
  C(g, mat(0xf1f4fa, .25), .13, .16, .5, -1.62, 0, 1.0); ballon(-1.62, .62, 1.0, .13);
  const camera = (x, z, ry) => { const o = new T.Group(); o.position.set(x, 0, z); o.rotation.y = ry; g.add(o); for (let i = 0; i < 3; i++) { const a = i * 2.094, p = C(o, noir, .014, .014, .98, Math.cos(a) * .15, 0, Math.sin(a) * .15, 8); p.rotation.set(-Math.sin(a) * .32, 0, Math.cos(a) * .32); } B(o, noir, .22, .22, .42, 0, .96, 0, 0, .03); const l = C(o, mat(0x05070c, .15, .4), .075, .085, .16, 0, .99, -.28, 24); l.rotation.x = Math.PI / 2; B(o, mat(0x2a3140, .5), .16, .12, .03, 0, 1.19, .1); M(o, new T.SphereGeometry(.022, 12, 10), rouge, .07, 1.21, -.17); };
  camera(-.45, 1.82, .18); camera(1.92, .95, 1.0);
  for (const [x, z] of [[-1.2, -1.98], [-.33, -1.98], [.53, -1.98], [1.4, -1.98]]) { const s = C(g, noir, .06, .10, .17, x, 2.92, z, 20); s.rotation.x = -.35; const h = halo(0xffe2b0, .8, .6); h.position.set(x, 2.92, z + .1); g.add(h); } { const p = C(g, noir, .02, .02, 3.6, 0, 0, 0, 10); p.rotation.z = Math.PI / 2; p.position.set(.1, 3.12, -1.98); }
  const a = perso(g, -.52, .46, -.62, .22, { corps: 0x2f5fc4, assis: true, cheveux: 0x15100e, peau: 0x8a5a3c }), b = perso(g, .36, .46, -.72, -.02, { corps: 0xe9eef8, assis: true, cheveux: 0x6b3a22, peau: 0xe0ac82, chignon: true }); for (const o of [a, b]) o.scale.setScalar(1.14); g.userData.persos = [a, b]; return b;
};

export function decor(id) { const g = new T.Group(); const perso = D[LIEU[id]](g); g.userData.perso = perso; return g; }
