// La rue de Londres, la nuit : cabine rouge, mot SPEAK, ville qui s'allume, sol mouillé, pluie.
// Tout est dessiné en code. Unité : le mètre.
import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const HAUT = 2.62;                    // hauteur de la cabine
export const box = (w, h, d, x = 0, y = 0, z = 0) => new T.BoxGeometry(w, h, d).translate(x, y, z);
export const canvasTex = (w, h, draw, srgb = true) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
};
// Hasard toujours identique : la ville ne change pas d'une visite à l'autre.
export const graine = s => () => ((s = Math.imul(s ^ s >>> 15, 1 | s), s ^= s + Math.imul(s ^ s >>> 7, 61 | s), (s ^ s >>> 14) >>> 0) / 4294967296);

const haloTex = canvasTex(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.35)'); g.addColorStop(.6, 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 128, 128);
});
export function halo(color, size, opacity = 1) {
  const s = new T.Sprite(new T.SpriteMaterial({ map: haloTex, color, opacity, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  s.scale.setScalar(size); return s;
}

/* ---------- combiné : servi dans la cabine et en grand pendant l'appel ---------- */
export function combine() {
  const g = new T.Group();
  const noir = new T.MeshPhysicalMaterial({ color: 0x0b0b0e, roughness: .28, clearcoat: 1, clearcoatRoughness: .12 });
  const arc = new T.CatmullRomCurve3([[-.105, -.012, 0], [-.07, .022, 0], [0, .036, 0], [.07, .022, 0], [.105, -.012, 0]].map(p => new T.Vector3(...p)));
  g.add(new T.Mesh(new T.TubeGeometry(arc, 32, .0155, 16), noir));
  const profil = [[0, 0], [.028, 0], [.034, .006], [.034, .017], [.026, .03], [.013, .042], [0, .044]].map(p => new T.Vector2(...p));
  const lampes = [];
  for (const s of [-1, 1]) {
    const cup = new T.Group(); cup.position.set(s * .108, -.042, 0); cup.rotation.z = s * -.12;
    cup.add(new T.Mesh(new T.LatheGeometry(profil, 36), noir));
    const lum = new T.MeshBasicMaterial({ color: s < 0 ? 0xffc879 : 0xff2a26, transparent: true, opacity: 0 });
    const anneau = new T.Mesh(new T.TorusGeometry(.0335, .0028, 10, 48), lum); anneau.rotation.x = Math.PI / 2; anneau.position.y = .011;
    const h = halo(s < 0 ? 0xffb65c : 0xff2018, .26, 0); h.position.y = -.005;
    const trous = new T.Mesh(new T.CircleGeometry(.024, 24).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ color: 0x24242a, roughness: .8 })); trous.position.y = -.0005;
    cup.add(anneau, h, trous); g.add(cup); lampes.push({ lum, h });
  }
  // ecoute = elle parle (écouteur, lumière chaude) ; micro = je parle (rouge)
  g.userData.lampes = (ecoute, micro) => [ecoute, micro].forEach((v, i) => { lampes[i].lum.opacity = v; lampes[i].h.material.opacity = v * .9; });
  return g;
}

/* ---------- ville : une image par plan, chaque fenêtre porte un numéro au hasard ---------- */
const villeFrag = `
uniform sampler2D map; uniform float lit, flou, t; varying vec2 vUv;
void main(){
  vec4 m=texture2D(map,vUv); if(m.a<.5) discard;
  float on=1.-smoothstep(lit-.015,lit+.015,m.g);
  float v=fract(m.g*37.3);
  vec3 mur=mix(vec3(.010,.018,.040),vec3(.030,.045,.085),m.r);
  vec3 eteinte=vec3(.018,.032,.066);
  vec3 chaude=mix(vec3(1.,.50,.16),vec3(1.,.78,.45),v)*(.75+.75*v);
  vec3 c=mix(mur,mix(eteinte,chaude,on),m.b);
  c+=vec3(.10,.055,.02)*lit*(1.-vUv.y)*.5;
  c=mix(c,vec3(.030,.052,.105)+vec3(.07,.035,.01)*lit,flou);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
function planVille(seed, dessine, w, h, z, flou) {
  const r = graine(seed);
  const map = canvasTex(4096, Math.round(4096 * h / w), (c, W, H) => {
    const mur = v => `rgb(${v * 255 | 0},255,0)`;
    const fen = (x, y, a, b, arrondi) => {
      c.fillStyle = `rgb(60,${r() * 245 | 0},255)`;
      if (arrondi) { c.beginPath(); c.arc(x + a / 2, y + a / 2, a / 2, Math.PI, 0); c.lineTo(x + a, y + b); c.lineTo(x, y + b); c.fill(); } else c.fillRect(x, y, a, b);
      c.fillStyle = mur(.2); c.fillRect(x + a / 2 - 1, y, 2, b); c.fillRect(x, y + b * .48, a, 2);
    };
    dessine(c, W, H, r, mur, fen);
  }, false);
  map.generateMipmaps = false; map.minFilter = T.LinearFilter;
  const m = new T.Mesh(new T.PlaneGeometry(w, h).translate(0, h / 2, 0), new T.ShaderMaterial({
    uniforms: { map: { value: map }, lit: { value: 0 }, flou: { value: flou }, t: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: villeFrag
  }));
  m.position.z = z; return m;
}
// Rangée de maisons victoriennes : vitrines, étages, corniches, mansardes, cheminées.
function maisons(hmin, hmax, lmin, lmax, vitrines) {
  return (c, W, H, r, mur, fen) => {
    for (let x = -20; x < W;) {
      const w = lmin + r() * (lmax - lmin) | 0, h = H * (hmin + r() * (hmax - hmin)), y = H - h, ton = .35 + r() * .6;
      const style = r();
      c.fillStyle = mur(ton); c.fillRect(x, y, w, h);
      if (style < .4) {                                             // pignon
        c.beginPath(); c.moveTo(x - 4, y); c.lineTo(x + w / 2, y - w * .36); c.lineTo(x + w + 4, y); c.fill();
        fen(x + w / 2 - w * .06, y - w * .15, w * .12, w * .15, true);
      } else if (style < .75) {                                     // mansarde
        c.fillStyle = mur(ton * .55); c.beginPath(); c.moveTo(x, y); c.lineTo(x + w * .1, y - w * .26); c.lineTo(x + w * .9, y - w * .26); c.lineTo(x + w, y); c.fill();
        for (const k of [.24, .62]) { c.fillStyle = mur(ton); c.fillRect(x + w * k - 5, y - w * .22, w * .14 + 10, w * .22); fen(x + w * k, y - w * .18, w * .14, w * .15); }
      }
      c.fillStyle = mur(ton * .6);                                  // cheminées
      for (const k of [.06, .82]) { const cw = w * .1, ch = w * .42; c.fillRect(x + w * k, y - ch, cw, ch); for (let i = 0; i < 3; i++) c.fillRect(x + w * k + i * cw / 3 + 2, y - ch - 14, cw / 5, 16); }
      c.fillStyle = mur(Math.min(1, ton + .3)); c.fillRect(x - 3, y - 4, w + 6, 9);
      const nb = Math.max(2, Math.round(w / 78)), pas = w / nb, etage = 96, rez = vitrines ? 128 : 30;
      for (let yy = y + 30; yy + 62 < H - rez; yy += etage) {
        for (let i = 0; i < nb; i++) fen(x + pas * (i + .5) - pas * .2, yy, pas * .4, 58, style > .85);
        c.fillStyle = mur(Math.min(1, ton + .2)); c.fillRect(x, yy + 72, w, 4);
      }
      if (vitrines) {
        c.fillStyle = mur(ton * .35); c.fillRect(x + 4, H - 118, w - 8, 118);
        c.fillStyle = mur(1); c.fillRect(x + 4, H - 122, w - 8, 16);
        fen(x + 16, H - 94, w * .58, 78); fen(x + w * .74, H - 94, w * .16, 92);
      }
      x += w + (r() < .15 ? 26 : 1);
    }
  };
}
// Ligne d'horizon : dôme, tour à horloge, flèches et immeubles modernes.
function horizon(c, W, H, r, mur, fen) {
  for (let x = 0; x < W;) {
    const w = 90 + r() * 150 | 0, h = H * (.22 + r() * .3), y = H - h; c.fillStyle = mur(.3 + r() * .4); c.fillRect(x, y, w, h);
    for (let yy = y + 14; yy < H - 20; yy += 26) for (let xx = x + 10; xx < x + w - 14; xx += 22) { c.fillStyle = `rgb(60,${r() * 245 | 0},255)`; c.fillRect(xx, yy, 11, 14); }
    x += w + 4;
  }
  const tour = (x, w, h) => {
    const y = H - h; c.fillStyle = mur(.75); c.fillRect(x, y, w, h);
    c.fillStyle = mur(.95); c.fillRect(x - w * .1, y, w * 1.2, w * 1.15); c.fillRect(x - w * .14, y - 8, w * 1.28, 12);
    c.beginPath(); c.moveTo(x - w * .06, y - 8); c.lineTo(x + w * .2, y - w * .75); c.lineTo(x + w * .8, y - w * .75); c.lineTo(x + w * 1.06, y - 8); c.fill();
    c.beginPath(); c.moveTo(x + w * .22, y - w * .74); c.lineTo(x + w / 2, y - w * 2.1); c.lineTo(x + w * .78, y - w * .74); c.fill();
    c.fillStyle = 'rgb(60,3,255)'; c.beginPath(); c.arc(x + w / 2, y + w * .57, w * .4, 0, 7); c.fill();   // cadran : première lumière allumée
    c.strokeStyle = mur(.1); c.lineWidth = 5; c.beginPath(); c.moveTo(x + w / 2, y + w * .57); c.lineTo(x + w / 2, y + w * .25); c.moveTo(x + w / 2, y + w * .57); c.lineTo(x + w * .7, y + w * .68); c.stroke();
    c.lineWidth = 3; for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(x + w * k / 4, y + w * 1.25); c.lineTo(x + w * k / 4, H); c.stroke(); }
    for (let yy = y + w * 1.4; yy < H - 40; yy += 70) for (let k = 0; k < 4; k++) fen(x + w * (k + .3) / 4, yy, w * .1, 40, true);
  };
  tour(W * .345, 112, H * .80);
  const dx = W * .70, dy = H * .5; c.fillStyle = mur(.7); c.fillRect(dx - 170, dy, 340, H);                 // dôme
  c.fillRect(dx - 110, dy - 80, 220, 90); c.beginPath(); c.ellipse(dx, dy - 78, 118, 150, 0, Math.PI, 0); c.fill(); c.fillRect(dx - 20, dy - 268, 40, 50); c.fillRect(dx - 3, dy - 320, 6, 60);
  for (let i = 0; i < 7; i++) { fen(dx - 98 + i * 29, dy - 62, 16, 52, true); fen(dx - 150 + i * 45, dy + 40, 24, 74, true); }
  for (const [x, w, h] of [[.12, 130, .72], [.52, 110, .66], [.88, 150, .78]]) {                              // tours modernes
    const X = W * x, Y = H * (1 - h); c.fillStyle = mur(.45); c.beginPath(); c.moveTo(X, H); c.lineTo(X, Y + 60); c.lineTo(X + w * .55, Y); c.lineTo(X + w, Y + 60); c.lineTo(X + w, H); c.fill();
    for (let yy = Y + 74; yy < H; yy += 24) for (let xx = X + 8; xx < X + w - 12; xx += 18) { c.fillStyle = `rgb(60,${r() * 245 | 0},255)`; c.fillRect(xx, yy, 12, 13); }
  }
}

/* ---------- sol mouillé ---------- */
const solShader = {
  name: 'sol', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, t: { value: 0 }, chaud: { value: 1 }, lit: { value: 0 } },
  vertexShader: 'uniform mat4 textureMatrix; varying vec4 vR; varying vec3 vW; void main(){vR=textureMatrix*vec4(position,1.);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `
uniform sampler2D tDiffuse; uniform float t,chaud,lit; varying vec4 vR; varying vec3 vW;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.55);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
vec2 goutte(vec2 p,float s){vec2 i=floor(p),f=fract(p)-.5;float k=h(i+s),a=fract(t*.8+k);vec2 c=(vec2(h(i+3.1+s),h(i+7.7+s))-.5)*.5;vec2 d=f-c;float l=length(d);
  float o=sin((l-a*.45)*60.)*smoothstep(.07,0.,abs(l-a*.45))*(1.-a);return d/max(l,.001)*o;}
void main(){
  vec2 p=vW.xz; float dist=length(p);
  float fl=smoothstep(.40,.60,n(p*.75)*.65+n(p*1.9+4.)*.35);
  vec2 rid=(goutte(p*3.2,1.)+goutte(p*4.7+.4,2.))*smoothstep(9.,2.,dist);
  vec2 d=rid*.012*(.35+fl)+(vec2(n(p*26.),n(p*26.+9.))-.5)*mix(.030,.004,fl);
  vec2 uv=vR.xy/vR.w; float b=mix(.034,.005,fl); vec3 r=vec3(0.);
  for(int i=-3;i<=3;i++){ r+=texture2D(tDiffuse,uv+d+vec2(0.,float(i)*b*.5)).rgb; } r/=7.;
  vec3 base=vec3(.009,.014,.028)*(.6+.8*n(p*60.));
  float cote=smoothstep(.02,.0,abs(fract(p.x*.8)-.5)-.488)*0.;
  vec3 c=base+r*mix(.42,.92,fl);
  c+=vec3(1.,.55,.22)*chaud*.055*exp(-dist*dist*.55)*(1.+n(p*30.));
  c=mix(c,vec3(.016,.028,.058)+vec3(.06,.03,.01)*lit,smoothstep(7.,22.,dist)*.55);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` };

/* ---------- cabine ---------- */
function cabine() {
  const g = new T.Group();
  const rouge = new T.MeshPhysicalMaterial({ color: 0xa00308, roughness: .5, specularIntensity: .5, clearcoat: .55, clearcoatRoughness: .14, envMapIntensity: .5 });
  const verre = new T.MeshPhysicalMaterial({ color: 0xffe2b8, roughness: .06, metalness: 0, transparent: true, opacity: .10, envMapIntensity: 2.4, depthWrite: false, side: T.DoubleSide });
  const W = .46, bas = .14, haut = 2.02;
  // Un panneau vitré : cadre, soubassement mouluré, 8 rangées de carreaux (étroit, large, étroit).
  const panneau = (l) => {
    const p = [], h = haut - bas, m = .055, k = .30;
    p.push(box(m, h, .045, -l / 2 + m / 2, bas + h / 2, 0), box(m, h, .045, l / 2 - m / 2, bas + h / 2, 0), box(l, .07, .045, 0, haut - .035, 0), box(l, k, .036, 0, bas + k / 2, 0));
    p.push(box(l - .2, k - .13, .05, 0, bas + k / 2, 0));
    const y0 = bas + k, y1 = haut - .07, n = 8, li = l - 2 * m;
    for (let i = 1; i < n; i++) p.push(box(li, .017, .03, 0, y0 + (y1 - y0) * i / n, 0));
    for (const s of [-1, 1]) p.push(box(.017, y1 - y0, .03, s * li * .33, (y0 + y1) / 2, 0));
    const o = new T.Group(); o.add(new T.Mesh(mergeGeometries(p), rouge));
    const v = new T.Mesh(new T.PlaneGeometry(li, y1 - y0).translate(0, (y0 + y1) / 2, 0), verre); v.renderOrder = 2; o.add(v); return o;
  };
  const l = .76;
  for (const s of [-1, 1]) { const p = panneau(l); p.rotation.y = s * Math.PI / 2; p.position.x = s * (W - .035); g.add(p); }
  const fond = panneau(l); fond.position.z = -(W - .035); g.add(fond);
  const porte = new T.Group(), pp = panneau(l); pp.position.x = l / 2; porte.add(pp); porte.position.set(-l / 2, 0, W - .035);
  const laiton = new T.MeshStandardMaterial({ color: 0xd9a857, metalness: 1, roughness: .28 });
  const poignee = new T.Mesh(new T.CapsuleGeometry(.011, .16, 6, 12), laiton); poignee.position.set(l - .03, 1.06, .055); porte.add(poignee);
  porte.traverse(o => o.userData.act = 'porte'); g.add(porte);

  // Corps : socle, piliers, bandeau, frontons bombés, toit en dôme.
  const c = [];
  c.push(box(1.0, .07, 1.0, 0, .035, 0), box(.96, .07, .96, 0, .105, 0));
  for (const x of [-1, 1]) for (const z of [-1, 1]) { c.push(box(.09, haut - .1, .09, x * (W - .045), (haut + .1) / 2, z * (W - .045))); c.push(box(.03, haut - .3, .1, x * (W - .045), 1.08, z * (W - .045)), box(.1, haut - .3, .03, x * (W - .045), 1.08, z * (W - .045))); }
  c.push(box(.98, .035, .98, 0, haut + .017, 0), box(.92, .25, .92, 0, haut + .155, 0), box(1.0, .035, 1.0, 0, haut + .29, 0));
  g.add(new T.Mesh(mergeGeometries(c), rouge));
  const seg = new T.Shape(); { const a = .47, f = .115, R = (a * a + f * f) / (2 * f), t = Math.asin(a / R); seg.moveTo(-a, 0); seg.absarc(0, f - R, R, Math.PI / 2 + t, Math.PI / 2 - t, true); seg.lineTo(-a, 0); }
  for (let i = 0; i < 4; i++) { const m = new T.Mesh(new T.ExtrudeGeometry(seg, { depth: .03, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 3, curveSegments: 40 }), rouge); m.position.set(0, haut + .305, .45); const q = new T.Group(); q.rotation.y = i * Math.PI / 2; q.add(m); g.add(q); }
  const dome = new T.PlaneGeometry(.94, .94, 40, 40).rotateX(-Math.PI / 2), P = dome.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i) / .47, z = P.getZ(i) / .47; P.setY(i, .10 * (1 - x * x) + .10 * (1 - z * z) + .075 * Math.sqrt(Math.max(0, 1 - Math.min(1, (x * x + z * z) * .8)))); }
  dome.computeVertexNormals(); const toit = new T.Mesh(dome, rouge); toit.position.y = haut + .30; g.add(toit);

  // Enseignes allumées, mot générique, aucune marque.
  const ens = canvasTex(1024, 220, (x, w, h) => {
    const d = x.createLinearGradient(0, 0, 0, h); d.addColorStop(0, '#fff6df'); d.addColorStop(1, '#ffdf9f'); x.fillStyle = d; x.fillRect(0, 0, w, h);
    x.fillStyle = '#1a0f0a'; x.font = '700 128px Cabin, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; try { x.letterSpacing = '12px'; } catch { } x.fillText('TELEPHONE', w / 2 + 6, h / 2 + 6);
  });
  const mEns = new T.MeshBasicMaterial({ map: ens, color: 0xfff1dc });
  for (let i = 0; i < 4; i++) { const m = new T.Mesh(new T.PlaneGeometry(.70, .15), mEns), q = new T.Group(); m.position.set(0, haut + .155, .4625); q.rotation.y = i * Math.PI / 2; q.add(m, new T.Mesh(mergeGeometries([box(.74, .012, .014, 0, haut + .237, .463), box(.74, .012, .014, 0, haut + .073, .463), box(.012, .176, .014, .364, haut + .155, .463), box(.012, .176, .014, -.364, haut + .155, .463)]), rouge)); g.add(q); }

  // Intérieur : plafonnier, sol, téléphone mural.
  const plaf = new T.Mesh(new T.PlaneGeometry(.5, .5).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: 0xfff0cf })); plaf.position.y = haut - .01; g.add(plaf);
  const lum = new T.PointLight(0xffc27a, 5.5, 5, 1.7); lum.position.set(0, 1.86, .1); g.add(lum);
  const h1 = halo(0xffa850, 2.6, .30); h1.position.set(0, 1.45, 0); g.add(h1);
  const sol = new T.Mesh(box(.8, .01, .8, 0, .145, 0), new T.MeshStandardMaterial({ color: 0x55504a, roughness: .9 })); g.add(sol);

  const tel = new T.Group(); tel.position.set(.03, 1.32, -.36);
  const gris = new T.MeshStandardMaterial({ color: 0x3a3c42, roughness: .5, metalness: .3 }), noir = new T.MeshPhysicalMaterial({ color: 0x101014, roughness: .3, clearcoat: 1 }), acier = new T.MeshStandardMaterial({ color: 0xc9ced6, metalness: 1, roughness: .25 });
  tel.add(new T.Mesh(new RoundedBoxGeometry(.60, .86, .03, 3, .01), gris));
  const boite = new T.Mesh(new RoundedBoxGeometry(.27, .44, .15, 5, .025), noir); boite.position.set(.10, .02, .085); tel.add(boite);
  const cad = new T.Mesh(new T.CylinderGeometry(.088, .092, .018, 48).rotateX(Math.PI / 2), acier); cad.position.set(.10, -.04, .168); tel.add(cad);
  const trou = new T.CylinderGeometry(.0125, .0125, .004, 20).rotateX(Math.PI / 2); for (let i = 0; i < 10; i++) { const a = -.6 + i * .5, m = new T.Mesh(trou, noir); m.position.set(.10 + Math.cos(a) * .064, -.04 + Math.sin(a) * .064, .178); tel.add(m); }
  const coeur = new T.Mesh(new T.CylinderGeometry(.03, .03, .006, 32).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ color: 0xf4ecd8, roughness: .6 })); coeur.position.set(.10, -.04, .18); tel.add(coeur);
  tel.add(new T.Mesh(mergeGeometries([box(.12, .02, .01, .10, .17, .163), box(.07, .035, .02, .10, -.16, .163)]), acier));
  const crochet = new T.Mesh(mergeGeometries([box(.05, .016, .07, -.17, .13, .05), box(.012, .05, .012, -.192, .145, .085), box(.012, .05, .012, -.148, .145, .085)]), acier); tel.add(crochet);
  const tab = new T.Mesh(box(.62, .025, .2, 0, -.46, .09), acier); tel.add(tab);
  const annu = new T.Mesh(mergeGeometries([box(.2, .03, .15, -.14, -.432, .1), box(.19, .025, .145, -.13, -.404, .1)]), new T.MeshStandardMaterial({ color: 0xe9dfc6, roughness: .9 })); tel.add(annu);
  const zone = new T.Mesh(box(.62, .8, .3, 0, 0, .12), new T.MeshBasicMaterial({ visible: false })); tel.add(zone); tel.traverse(o => o.userData.act = 'tel');
  g.add(tel);

  const hs = combine(); hs.scale.setScalar(1.28); g.add(hs); hs.traverse(o => o.userData.act = 'tel');
  const croche = { p: new T.Vector3(-.14, 1.36, -.245), q: new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, 0, Math.PI / 2, 'ZXY')) };
  croche.q.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, -1, 0), new T.Vector3(0, 0, 1), new T.Vector3(-1, 0, 0)));
  const main = { p: new T.Vector3(.02, 1.43, .30), q: new T.Quaternion().setFromEuler(new T.Euler(.35, .25, -.28)) };
  const fil = new T.Mesh(new T.BufferGeometry(), noir); g.add(fil); fil.userData.act = 'tel';
  let prec = -1; const v = new T.Vector3(), A = new T.Vector3(-.02, 1.13, -.24);
  const poser = k => {
    if (Math.abs(k - prec) < .0005) return; prec = k;
    hs.position.lerpVectors(croche.p, main.p, k); hs.position.y += Math.sin(k * Math.PI) * .06; hs.quaternion.slerpQuaternions(croche.q, main.q, k);
    hs.updateMatrix(); const B = v.set(.115, -.02, 0).applyMatrix4(hs.matrix).clone();
    const mid = A.clone().add(B).multiplyScalar(.5); mid.y -= .20 * (1 - k * .5);
    const axe = new T.QuadraticBezierCurve3(A, mid, B), pts = [];
    for (let i = 0; i <= 260; i++) { const s = i / 260, a = s * Math.PI * 2 * 26, r = .011 * Math.min(1, Math.min(s, 1 - s) * 14); axe.getPoint(s, v); pts.push(new T.Vector3(v.x + Math.cos(a) * r, v.y, v.z + Math.sin(a) * r)); }
    fil.geometry.dispose(); fil.geometry = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 420, .0036, 5);
  };
  poser(0);
  return { g, porte, poser, hs, lum, h1, plaf };
}

function lampadaire() {
  const g = new T.Group(), fer = new T.MeshStandardMaterial({ color: 0x14181f, roughness: .45, metalness: .6 });
  const prof = [[.13, 0], [.13, .1], [.08, .16], [.09, .5], [.05, .62], [.035, 1], [.03, 2.7], [.05, 2.74], [.03, 2.8], [.03, 2.95]].map(p => new T.Vector2(...p));
  g.add(new T.Mesh(new T.LatheGeometry(prof, 16), fer));
  const v = new T.Mesh(new T.CylinderGeometry(.16, .10, .34, 6), new T.MeshBasicMaterial({ color: 0xffd99a })); v.position.y = 3.12; g.add(v);
  const t = new T.Mesh(new T.ConeGeometry(.21, .17, 6), fer); t.position.y = 3.38; g.add(t);
  const h = halo(0xffb055, 3.4, .55); h.position.y = 3.12; g.add(h); return g;
}

export function pluie(n, L, H, P) {
  const r = graine(7), p = new Float32Array(n * 6), s = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const x = (r() - .5) * L, y = r() * H, z = (r() - .5) * P, v = r(); p.set([x, y, z, x, y, z], i * 6); s.set([v, 0, v, 1], i * 4); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('s', new T.BufferAttribute(s, 2));
  const m = new T.LineSegments(g, new T.ShaderMaterial({
    uniforms: { t: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute vec2 s; uniform float t; varying float a; void main(){vec3 p=position; float v=5.5+s.x*3.; p.y=mod(p.y-t*v,${H.toFixed(1)}); p.y+=s.y*(.10+s.x*.10); p.x+=s.y*.012; a=.25+.75*s.x; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: 'varying float a; void main(){gl_FragColor=vec4(vec3(.55,.68,.95)*a,.24);}'
  }));
  m.frustumCulled = false; m.layers.set(1); return m;
}

export function rue() {
  const g = new T.Group();
  const ciel = new T.Mesh(new T.PlaneGeometry(160, 60).translate(0, 22, 0), new T.ShaderMaterial({
    uniforms: { lit: { value: 0 } }, depthWrite: false, vertexShader: 'varying float y; void main(){y=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float lit; varying float y; void main(){float k=clamp(y/17.,0.,1.); vec3 c=mix(vec3(.055,.095,.19),vec3(.006,.012,.032),pow(k,.62)); c+=vec3(.20,.085,.02)*lit*pow(1.-k,3.); gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` })); ciel.position.z = -40; g.add(ciel);
  const v3 = planVille(11, horizon, 58, 13.5, -30, .26), v2 = planVille(5, maisons(.42, .68, 210, 380, false), 46, 7.4, -20, .12), v1 = planVille(23, maisons(.50, .74, 260, 460, true), 38, 5.4, -11, 0);
  g.add(v3, v2, v1);
  const mot = new T.Mesh(new T.PlaneGeometry(1, 1).translate(0, .5, 0), new T.MeshBasicMaterial({ transparent: true, color: 0xdfe7fb, toneMapped: false }));
  mot.position.z = -2.2; g.add(mot);
  const sol = new Reflector(new T.PlaneGeometry(120, 80), { shader: solShader, textureWidth: 900, textureHeight: 640, multisample: 0 });
  sol.rotation.x = -Math.PI / 2; sol.position.z = -10; g.add(sol);
  const c = cabine(); g.add(c.g);
  const l1 = lampadaire(), l2 = lampadaire(), l3 = lampadaire(); l1.position.set(-4.4, 0, -4.6); l2.position.set(5.4, 0, -6.4); l3.position.set(-7.5, 0, -8.5); g.add(l1, l2, l3);
  const pl = pluie(1100, 16, 9, 12); pl.position.z = -1; g.add(pl);
  const cle = new T.DirectionalLight(0xffeedd, 1.9); cle.position.set(-3, 3.2, 5); const contre = new T.DirectionalLight(0x6f97ff, 1.8); contre.position.set(3.5, 3, -4); const amb = new T.HemisphereLight(0x4a5f98, 0x2a1a14, .5);
  g.add(cle, contre, amb);
  return { g, ciel, villes: [v1, v2, v3], mot, sol, cab: c, pluie: pl };
}

// Lettres géantes posées derrière la cabine.
export function lettres(mot, texte) {
  const m = document.createElement('canvas').getContext('2d'); const F = '700 600px Cabin, "Gill Sans", sans-serif'; m.font = F;
  try { m.letterSpacing = '-18px'; } catch { }
  const b = m.measureText(texte), w = Math.ceil(b.actualBoundingBoxLeft + b.actualBoundingBoxRight) + 8, h = Math.ceil(b.actualBoundingBoxAscent + b.actualBoundingBoxDescent) + 8;
  mot.material.map = canvasTex(w, h, c => { c.font = F; try { c.letterSpacing = '-18px'; } catch { } c.fillStyle = '#fff'; c.fillText(texte, b.actualBoundingBoxLeft + 4, b.actualBoundingBoxAscent + 4); });
  mot.material.needsUpdate = true; mot.userData.ratio = w / h;
}
