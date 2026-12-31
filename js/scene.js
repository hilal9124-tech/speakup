// Chef d'orchestre de la 3D : un seul canevas, placé d'après les repères HTML [data-repere].
import * as T from 'three';
import { rue, lettres, combine, pluie, HAUT } from './cabine.js';
import { decor } from './decors.js';
import { LIEU } from './donnees.js';
import { guirlande, repertoire, ligne } from './objets.js';

const doux = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const RAD = Math.PI / 180;

export async function monter(canvas, api) {
  await document.fonts.load('700 100px Cabin', 'SPEAK').catch(() => { });
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: true });
  R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.15; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
  const S = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 90); cam.layers.enable(1); S.add(cam);

  // Reflets : un petit studio de nuit (ciel bleu, fenêtres chaudes), calculé une fois.
  { const s = new T.Scene(); s.add(new T.Mesh(new T.SphereGeometry(20, 24, 16), new T.MeshBasicMaterial({ color: 0x0a1430, side: T.BackSide })));
    const p = (c, i, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    p(0xbfd2ff, 5, 5, 9, -9, 5, 6); p(0xbfd2ff, 2.4, 3, 8, 10, 3, 5); p(0xffb060, 5, 2, 3, 8, 1, -6); p(0xffb060, 4, 2, 2, -8, 0, -7); p(0xffc88a, 3, 9, 1.2, 0, 1, 11); p(0x88a8ff, 2, 14, 5, 0, 13, 0);
    const G = new T.PMREMGenerator(R); S.environment = G.fromScene(s, .02).texture; G.dispose(); }

  const st = rue(); S.add(st.g); lettres(st.mot, 'SPEAK');
  const lieux = {}; let salle = null;
  const plateau = new T.Group(); plateau.visible = false; S.add(plateau);
  const soleil = new T.SpotLight(0xffd3a0, 150, 14, .62, .7, 1.7); soleil.position.set(2.6, 6.4, 3.6); soleil.target.position.set(-.1, .5, -.4); soleil.castShadow = true; soleil.shadow.mapSize.set(1536, 1536); soleil.shadow.bias = -.0004; soleil.shadow.normalBias = .02; soleil.shadow.radius = 5;
  const elle = new T.PointLight(0xffb45e, 0, 3.4, 1.6); const nuit = new T.DirectionalLight(0x7fa0ff, 1.1); nuit.position.set(-4, 4, 2);
  plateau.add(soleil, soleil.target, elle, nuit, new T.HemisphereLight(0x9db4e8, 0x3a2a22, .85));
  const pl = pluie(500, 13, 9, 13); pl.position.y = -3; plateau.add(pl);

  const main = combine(); main.visible = false; cam.add(main);
  const lampe = new T.PointLight(0xffffff, .8, 2.2, 1.5); lampe.position.set(-.2, .35, -.9); lampe.visible = false; cam.add(lampe);

  const E = { mode: 'rue', yaw: -.42, vy: 0, porte: 0, porteC: 0, comb: 0, combC: 0, zoom: 0, zoomC: 0, lit: 0, litC: 0, az: .62, azC: .62, voix: 0, voixC: 0, moi: 0, moiC: 0, px: 0, py: 0, hx: 0, t: 0 };
  let W = 0, H = 0, dpr = 1, marche = false, raf = 0, avant = 0, mesures = [], coupe = false;
  const reperes = {}; const lire = n => { for (const e of document.querySelectorAll(`[data-repere="${n}"]`)) { const r = e.getBoundingClientRect(); if (r.width) return r; } return null; };

  function taille() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; W = w; H = h;
    R.setPixelRatio(Math.min(devicePixelRatio || 1, dpr === 1 ? 1.6 : dpr)); R.setSize(W, H, false); cam.aspect = W / H;
  }
  const cadreRue = r => {
    cam.fov = 28; const tan = Math.tan(14 * RAD), z = E.zoomC, D0 = HAUT * H / (2 * tan * r.height), D = T.MathUtils.lerp(D0, 1.75, z), y = T.MathUtils.lerp(.78, 1.42, z);
    cam.position.set(E.px * .10 * (1 - z), y, D); cam.rotation.set(0, 0, 0);
    const ppm = H / (2 * tan * D), cx = T.MathUtils.lerp(r.left + r.width / 2, W / 2, z), cy = T.MathUtils.lerp(r.top + r.height / 2, H / 2, z);
    const milieu = H / 2 - (HAUT / 2 - y) * ppm * (1 - z); const dx = cx - W / 2, dy = cy - milieu;
    cam.setViewOffset(W, H, -dx, -dy, W, H);
    // Le mot remplit la largeur de l'écran, derrière la cabine.
    const zM = -2.2, dm = D0 - zM, pm = H / (2 * tan * dm), zone = lire('mot') || { left: 0, width: W }, lw = Math.min(zone.width * .94, 1700) / pm, lh = lw / st.mot.userData.ratio, gx = (zone.left + zone.width / 2 - (r.left + r.width / 2)) / pm;
    st.mot.scale.set(lw, lh, 1); st.mot.position.x = gx; st.mot.position.y = r.width > zone.width * .42 ? .78 + (HAUT * .87 - .78) * dm / D0 : Math.max(.02, HAUT * .60 - lh / 2);   // écran étroit : le mot passe au-dessus du toit
  };
  const cadreSalle = r => {
    cam.fov = 22; const tan = Math.tan(11 * RAD), larg = 7.0, ht = 5.1, el = .40, f = Math.max(larg * H / r.width, ht * H / r.height) / (2 * tan);
    cam.position.set(Math.sin(E.azC) * Math.cos(el) * f, 1.05 + Math.sin(el) * f, Math.cos(E.azC) * Math.cos(el) * f); cam.lookAt(0, 1.05, 0);
    const dx = r.left + r.width / 2 - W / 2, dy = r.top + r.height / 2 - H / 2; cam.setViewOffset(W, H, -dx, -dy, W, H);
    const m = lire('combine'); main.visible = !!m; if (m) { const d = 1.3, ppm = H / (2 * tan * d), k = m.width / ppm / .41; main.scale.setScalar(k); main.position.set((m.left + m.width / 2 - W / 2 - dx) / ppm, -(m.top + m.height / 2 - H / 2 - dy) / ppm, -d); }
  };

  // Les autres écrans : chaque objet n'est construit qu'à sa première visite.
  const faits = {}, objet = n => { if (!faits[n]) { faits[n] = { fil: guirlande, livre: repertoire, ligne }[n](api); faits[n].g.visible = false; S.add(faits[n].g); } return faits[n]; };
  const jour = new T.Group(); jour.visible = false; S.add(jour); { const a = new T.DirectionalLight(0xffdcb0, 2.6); a.position.set(-3, 7, 4); a.castShadow = true; a.shadow.mapSize.set(1536, 1536); Object.assign(a.shadow.camera, { left: -9, right: 9, top: 6, bottom: -6, near: .5, far: 20 }); a.shadow.bias = -.0005; a.shadow.normalBias = .02; a.shadow.radius = 4; const b = new T.DirectionalLight(0x7fa0ff, 1.2); b.position.set(5, 3, -2); jour.add(a, b, new T.HemisphereLight(0x9db4e8, 0x2a2230, .7)); E.cle = a; }
  function montre(n) { E.mode = n; st.g.visible = n === 'rue'; plateau.visible = n === 'salle'; main.visible = lampe.visible = n === 'salle'; jour.visible = n === 'fil' || n === 'livre' || n === 'ligne'; for (const k in faits) faits[k].g.visible = k === n; if (jour.visible) { E.cle.intensity = n === 'ligne' ? 1.0 : 2.4; E.cle.castShadow = n !== 'fil'; } R.shadowMap.needsUpdate = true; }

  function image(now) {
    raf = marche ? requestAnimationFrame(image) : 0;
    const dt = Math.min(.05, (now - avant) / 1000 || .016); avant = now; dessine(dt);
    if (mesures && document.visibilityState === 'visible') { mesures.push(dt); if (mesures.length === 70) { const m = mesures.slice(20).sort()[25]; mesures = m > .024 && dpr === 1 ? (dpr = .99, taille(), []) : m > .030 && dpr > .75 ? (dpr = .75, taille(), []) : null; } }
  }
  function dessine(dt) {
    E.t += dt;
    if (!E.glisse) { E.yaw += E.vy * dt; E.vy *= Math.exp(-3 * dt); }
    E.porteC = doux(E.porteC, E.porte, 5, dt); E.combC = doux(E.combC, E.comb, 4.2, dt); E.zoomC = doux(E.zoomC, E.zoom, 2.6, dt); E.litC = doux(E.litC, E.lit, 1.6, dt); E.azC = doux(E.azC, E.az, 8, dt); E.voixC = doux(E.voixC, E.voix, 7, dt); E.moiC = doux(E.moiC, E.moi, 9, dt);
    if (E.mode === 'rue') {
      const r = lire('cabine'); if (!r || r.bottom < 0 || r.top > H) { if (!E.zoom) return; } if (r) E.dernier = r; if (!E.dernier) return;
      cadreRue(E.dernier); const c = st.cab;
      const y = E.zoom ? Math.round(E.yaw / 6.2832) * 6.2832 : E.yaw; if (E.zoom) E.yaw = doux(E.yaw, y, 4, dt);
      c.g.rotation.y = E.yaw + Math.sin(E.t * .35) * .02 * (1 - E.zoomC); c.porte.rotation.y = -E.porteC * 1.85; c.poser(E.combC);
      const u = .06 + .94 * E.litC; st.villes.forEach(v => { v.material.uniforms.lit.value = u; }); st.ciel.material.uniforms.lit.value = E.litC;
      const s = st.sol.material.uniforms; s.t.value = E.t; s.lit.value = E.litC; st.pluie.material.uniforms.t.value = E.t;
      st.villes[1].position.x = -E.px * .25; st.villes[2].position.x = -E.px * .5;
    } else if (E.mode !== 'salle') {
      const n = E.mode, ok = faits[n].cadre(cam, W, H, E.t, dt, E, n === 'fil' ? null : lire(n)); if (!ok) { if (!E.vide) { E.vide = true; R.clear(); } return; } E.vide = false; if (n === 'livre' || n === 'ligne') R.shadowMap.needsUpdate = true;
    } else {
      const r = lire('decor'); if (!r) return; cadreSalle(r); pl.material.uniforms.t.value = E.t;
      const p = salle?.userData.perso; if (p) { const u = p.userData, v = E.voixC; u.tete.rotation.set(Math.sin(E.t * 5.2) * .05 * v, Math.sin(E.t * 1.7) * .10 * v, Math.sin(E.t * .9) * .03 + (E.moiC * .10)); u.tete.position.z = .02 * v; u.bouche.scale.y = .22 + v * (.25 + .30 * Math.abs(Math.sin(E.t * 9))); p.position.y = u.y + Math.abs(Math.sin(E.t * 2.6)) * .012 * v; elle.position.set(p.position.x + .4, p.position.y + 1.4, p.position.z + .75); }
      elle.intensity = 7 * E.voixC; soleil.intensity = 150 - 62 * E.moiC; main.userData.lampes(E.voixC, E.moiC);
      main.rotation.set(.42 + Math.sin(E.t * .8) * .02, -.35 + Math.sin(E.t * .6) * .03, -.42 + E.moiC * .10);
    }
    cam.updateProjectionMatrix(); R.render(S, cam);
  }
  function lancer() { const v = !coupe && document.visibilityState === 'visible'; if (v && !marche) { marche = true; avant = performance.now(); raf = requestAnimationFrame(image); } else if (!v && marche) { marche = false; cancelAnimationFrame(raf); } }

  /* ----- manipulation ----- */
  const ray = new T.Raycaster(); ray.layers.enableAll();
  function viser(x, y) {
    const v = cam.view, ndc = new T.Vector2(x / W * 2 - 1, 1 - y / H * 2); ray.setFromCamera(ndc, cam);
    const t = ray.intersectObject(st.cab.g, true).filter(i => i.object.type === 'Mesh').map(i => i.object.userData.act || 'corps');
    if (!t.length) return null; if (E.porte && t.includes('tel') && t[0] !== 'corps') return 'tel'; return t[0] === 'porte' ? 'porte' : t[0] === 'tel' ? 'tel' : 'corps';
  }
  function saisir(el, { tourne, clic }) {
    let id = null, x0 = 0, y0 = 0, bouge = 0, tx = 0;
    el.addEventListener('pointerdown', e => { if (e.button) return; id = e.pointerId; x0 = tx = e.clientX; y0 = e.clientY; bouge = 0; el.setPointerCapture(id); E.glisse = true; E.vy = 0; });
    el.addEventListener('pointermove', e => { if (id !== e.pointerId) return; const d = e.clientX - tx; tx = e.clientX; bouge = Math.max(bouge, Math.abs(e.clientX - x0), Math.abs(e.clientY - y0)); if (bouge > 5) { tourne(d, true); el.classList.add('tient'); } });
    const fin = e => { if (id !== e.pointerId) return; id = null; E.glisse = false; el.classList.remove('tient'); if (e.type === 'pointerup' && bouge <= 5) clic?.(e.clientX, e.clientY); };
    el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin);
    el.addEventListener('keydown', e => { const d = { ArrowLeft: -40, ArrowRight: 40 }[e.key]; if (d) { e.preventDefault(); tourne(d, false); } });
  }
  const g1 = document.querySelector('#prise');
  saisir(g1, { tourne: (d, doigt) => { if (E.zoom) return; E.yaw += d * .008; E.vy = d * (doigt ? .30 : .12); }, clic: (x, y) => { const a = viser(x, y); if (a === 'porte' || (a === 'corps' && !E.porte)) api.porte(!E.porte); else if (a === 'tel') api.decrocher(); } });
  document.querySelectorAll('[data-repere="decor"]').forEach(e => saisir(e, { tourne: d => { E.az = T.MathUtils.clamp(E.az - d * .006, .12, 1.38); } }));
  { let s = 0, tournee = false; const e = document.querySelector('[data-repere="livre"]'); saisir(e, { tourne: (d, doigt) => { if (!doigt) return api.page(d > 0 ? 1 : -1); s += d; if (Math.abs(s) > 70 && !tournee) { tournee = true; api.page(s < 0 ? 1 : -1); } }, clic: x => { const r = e.getBoundingClientRect(); api.page(x > r.left + r.width / 2 ? 1 : -1); } }); e.addEventListener('pointerdown', () => { s = 0; tournee = false; }); }
  saisir(document.querySelector('[data-repere="ligne"]'), { tourne: (d, doigt) => { if (doigt) E.vue = T.MathUtils.clamp((E.vue || 0) - d * .003, -.55, .75); else api.station(d > 0 ? 1 : -1); }, clic: (x, y) => { ray.setFromCamera(new T.Vector2(x / W * 2 - 1, 1 - y / H * 2), cam); const t = ray.intersectObjects(objet('ligne').zones)[0]; if (t) api.station(0, t.object.userData.station); } });
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { E.px = doux(E.px, e.clientX / W * 2 - 1, 1, .12); } }, { passive: true });
  new ResizeObserver(() => { taille(); if (!marche) dessine(0); }).observe(canvas);
  document.addEventListener('visibilitychange', lancer);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); marche = false; cancelAnimationFrame(raf); api.perdu(); });

  taille(); lancer();
  return {
    porte(o) { E.porte = o ? 1 : 0; }, lumiere(k) { E.lit = k; }, parle(q) { E.voix = q === 'elle' ? 1 : 0; E.moi = q === 'moi' ? 1 : 0; },
    decroche() { E.porte = 1; E.comb = 1; setTimeout(() => { if (E.comb) E.zoom = 1; }, 380); },
    salle(id) { const k = LIEU[id]; if (salle) plateau.remove(salle); salle = lieux[k] ||= decor(id); plateau.add(salle); montre('salle'); E.az = .62; E.azC = 1.15; },
    orateur(i) { const l = salle?.userData.persos; if (!l) return; salle.userData.perso.userData.bouche.scale.y = .22; salle.userData.perso = l[i] || l[0]; }, titre(t) { salle?.userData.titre?.(t); },
    rue() { montre('rue'); E.zoom = E.zoomC = E.comb = E.combC = 0; E.voix = E.moi = 0; },
    fil() { objet('fil'); montre('fil'); }, livre(p) { const k = objet('livre').pages(p); montre('livre'); return k; }, tourner(n) { faits.livre?.aller(n); }, chemin(a, b) { objet('ligne').etat(a, b); if (E.mode !== 'ligne') montre('ligne'); },
    raccroche() { montre('rue'); E.zoomC = .8; E.zoom = 0; E.combC = 1; E.comb = 0; E.voix = E.moi = 0; setTimeout(() => { if (!E.comb) E.porte = 0; }, 900); },
    sans(b) { st.mot.visible = st.cab.g.visible = !b; }, couper(b) { coupe = b; lancer(); }, etat: E, fige() { for (let i = 0; i < 90; i++) dessine(.05); }
  };
}
