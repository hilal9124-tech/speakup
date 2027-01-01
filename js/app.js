import { SITUATIONS, LIEU } from './donnees.js';
import { PAQUETS } from './paquets.js';
import { CHRONIQUEURS, FIXE, chercherActu, lireActu, tirer, reglesPlateau, aidePlateau } from './plateau.js';
// Version GitHub, sans IA : dialogues écrits, voix et micro du navigateur. Absent dans la version Claude.
// Avec une clé Groq (gratuite, à lui), la même application devient une vraie conversation : CV. Mains libres dans les deux cas.
const GH = !!window.__sansIA, aCle = GH && (() => { try { return !!localStorage.getItem('speakup.groq'); } catch { return false; } })();
const CV = aCle ? await import('./cerveau.js') : null, HL = GH && !CV ? await import('./partenaire.js') : null, LIBRE = HL || CV;

const $ = id => document.getElementById(id);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; if (t === 'button') e.type = 'button'; return e; };
const lien = (x, f) => { const b = el('button', 'lien', x); b.onclick = () => f(b); return b; };
const pl = (n, un, des) => n > 1 ? des : un;

/* ---------- données : mêmes clés « su. » que l'ancien site ---------- */
const boite = { get(k, d) { try { const v = localStorage.getItem('su.' + k); return v != null ? JSON.parse(v) : d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('su.' + k, JSON.stringify(v)); } catch { } } };
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const jour = () => ymd(new Date());
const stats = Object.assign({ said: 0, conv: 0, days: [], secs: {} }, boite.get('stats', {}));
if (!Array.isArray(stats.days)) stats.days = []; if (!stats.secs || typeof stats.secs !== 'object') stats.secs = {};
const prefs = Object.assign({ level: 'A2', speed: '1', fixes: true, autoplay: true, oral: true, pause: '3', voix: 'buttery' }, boite.get('prefs', {}));
if (!prefs.v2) { prefs.v2 = 1; if (prefs.speed === '0.9') prefs.speed = '1'; if (!prefs.autoplay) prefs.oral = false; }   // ralentie, la voix sonnait robot
let carnet = boite.get('book', []); if (!Array.isArray(carnet)) carnet = [];
let log = boite.get('log', []); if (!Array.isArray(log)) log = [];
let logSit = boite.get('logScen', null), ouvert = boite.get('open', log.length > 0);
let sit = SITUATIONS.find(s => s.id === boite.get('scen', 'interview')) || SITUATIONS[5];
function marquer() { if (!stats.days.includes(jour())) stats.days.push(jour()); stats.days = stats.days.slice(-400); boite.set('stats', stats); chiffres(); }
const compter = c => { stats[c] = (stats[c] || 0) + 1; marquer(); };
function ajouterSecondes(s) { if (!(s > 0)) return; s = Math.min(s, 600); stats.secs[jour()] = (stats.secs[jour()] || 0) + s; appelSecs += s; const k = Object.keys(stats.secs).sort(); while (k.length > 60) delete stats.secs[k.shift()]; marquer(); }
function serie() { const e = new Set(stats.days), d = new Date(); let n = 0; if (!e.has(ymd(d))) d.setDate(d.getDate() - 1); while (e.has(ymd(d))) { n++; d.setDate(d.getDate() - 1); } return n; }
const noter = () => { boite.set('log', log.slice(-60)); boite.set('logScen', logSit); boite.set('open', ouvert); };

let appelSecs = 0, scene = null;
function chiffres() {
  const s = stats.secs[jour()] || 0, m = Math.floor(s / 60), n = serie();
  $('minutes').textContent = m; $('serie').textContent = n; $('serieMot').textContent = pl(n, 'jour de suite', 'jours de suite');
  $('dites').textContent = stats.said; $('ditesMot').textContent = pl(stats.said, 'phrase dite', 'phrases dites'); $('appels').textContent = stats.conv; $('appelsMot').textContent = pl(stats.conv, 'conversation', 'conversations');
  $('villePhrase').textContent = m >= 20 ? 'Toute la ville est allumée. Objectif du jour atteint.' : s > 0 ? `Encore ${20 - m} min au micro pour allumer toute la ville.` : 'Chaque minute au micro allume des fenêtres dans la ville.';
  scene?.lumiere(Math.min(1, s / 1200));
}

/* ---------- petit message, avec Annuler ---------- */
let motT; function message(t, annuler) { const m = $('mot'); m.firstElementChild.textContent = t; $('annuler').hidden = !annuler; $('annuler').onclick = () => { annuler?.(); m.hidden = true; }; m.hidden = false; clearTimeout(motT); motT = setTimeout(() => m.hidden = true, annuler ? 6000 : 2400); }

/* ---------- capacités : partenaire, voix, micro ---------- */
let micMort = false, sample = null, tts = null, dict = null, dictVu = false, elleParle = false;
const C = window.claude, use = n => LIBRE ? Promise.resolve(LIBRE[n] || null) : C && typeof C.use === 'function' ? C.use(n).catch(() => null) : Promise.resolve(null);
const pretIA = use('sample').then(s => sample = s);
use('tts').then(t => { tts = t; t?.onState(({ state }) => { elleParle = state === 'speaking'; if (elleParle) vaParler = false; quiParle(); }); });
use('dictation').then(d => { dict = d; dictVu = true; if (d) brancherMicro(); montrerMicro(); });
const vitesse = () => parseFloat(prefs.speed) || 1; let numero = 0;
function dire(t, r = vitesse(), qui) {
  if (!t) return; if (micVif) { if (micCible === cibleAppel && oral()) couper().then(() => dire(t, r, qui)); return; }   // jamais pendant que tu parles
  const ch = CHRONIQUEURS[qui]; if (ch) { orateur = qui; scene?.orateur(ch.i); quiParle(); }
  const moi = essai, apres = () => { if (vue === 'appel' && moi === essai) aToi(moi); };
  if (tts) { const n = ++numero; vaParler = true; quiParle(); const fini = () => { if (n === numero) { vaParler = false; quiParle(); } }; tts.speak(t, { language: 'en', rate: r, voice: ch?.voix || prefs.voix, qui: qui || (vue === 'appel' && log.some(m => m.role === 'ai' && m.text === t) ? sit.id : 'modele') }).then(() => { fini(); apres(); }, e => { fini(); if (e?.code === 'stopped') return; if (e?.code === 'rate_limited') statut('La voix fait une pause. Lis la réponse et réessaie dans un instant.', true); apres(); }); return; }
  try { const u = new SpeechSynthesisUtterance(t); u.lang = 'en-GB'; u.rate = r; u.onstart = () => { elleParle = true; quiParle(); }; u.onend = u.onerror = () => { elleParle = false; quiParle(); }; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch { }
}
function taire() { try { tts?.stop()?.catch?.(() => { }); } catch { } try { speechSynthesis.cancel(); } catch { } elleParle = vaParler = false; }

let micCible = null, micTexte = '', micVif = false, micDebut = 0, micOuvert = 0;
/* ---------- discussion à l'oral : tu parles, une pause envoie ta phrase, la réponse est dite, puis c'est à toi ---------- */
let pauseT = null, autoMort = false, autoDepart = false; const oral = () => prefs.oral && !!dict && !micMort;
let entendu = '', vaParler = false;
const guetter = (t, ouvre) => { if (!ouvre && (!t || t === entendu)) return; entendu = t; clearTimeout(pauseT); const c = micCible; if (c === cibleAppel && oral()) $('microMot').textContent = t ? 'J’ai fini' : 'Je t’écoute'; if (oral()) pauseT = setTimeout(() => { if (micVif && micCible === c) dict.stop().catch(() => { }); }, t ? c === cibleAppel ? (parseFloat(prefs.pause) || 3) * 1000 : 2000 : 60000); };
// Ferme le micro sans rien envoyer.
async function couper() { clearTimeout(pauseT); const c = micCible; micCible = null; if (c === cibleAppel) cibleAppel.ranger(); if (micVif) await (dict.annuler || dict.stop)().catch(() => { }); for (let i = 0; micVif && i < 60; i++) await attendre(50); }
async function aToi(moi) {
  for (let i = 0; occupe && i < 100; i++) await attendre(50); await attendre(200);
  if (moi !== essai || vue !== 'appel' || passage || occupe || micVif || elleParle || vaParler || !oral() || $('reponse').value.trim() || document.hidden || document.querySelector('dialog[open]') || HL?.fini(sit, log)) return;
  if (LIBRE && !autoMort) { autoDepart = true; ecouter(cibleAppel); return; }
  $('micro').classList.add('attend'); statut('À toi : appuie sur « Parler » et réponds à voix haute.'); if (document.activeElement !== $('reponse')) $('micro').focus({ preventScroll: true });
}
function brancherMicro() {
  dict.onParole?.(() => { entendu = '…'; clearTimeout(pauseT); if (micCible === cibleAppel) { $('microMot').textContent = 'J’ai fini'; statut(oral() ? 'Je t’entends. Fais une pause quand tu as fini.' : 'Je t’entends. Appuie sur « J’ai fini » à la fin.'); } });
  dict.onPartial(({ text }) => micCible?.direct((micTexte + ' ' + text).replace(/\s+/g, ' ').trim()));
  dict.onFinal(({ text }) => { micTexte = (micTexte + ' ' + text).replace(/\s+/g, ' ').trim(); micCible?.direct(micTexte); });
  dict.onState(({ state, reason }) => {
    micVif = state !== 'idle'; if (state === 'listening' && !micDebut) micDebut = Date.now();
    micCible?.etat(state);
    if (state === 'idle') { if (micDebut) { ajouterSecondes((Date.now() - micDebut) / 1000); micDebut = 0; } const c = micCible; micCible = null; c?.fini(micTexte, reason); }
    quiParle();
  });
}
function ecouter(cible) {
  if (!dict) return;
  if (micVif) { if (!entendu && (oral() || Date.now() - micOuvert < 1000)) { if (cible === cibleAppel) statut('Je t’écoute, vas-y. Ta réponse partira quand tu auras parlé.'); return; } dict.stop().catch(() => { }); return; }   // un appui de trop ne ferme jamais le micro avant que tu parles
  micTexte = entendu = ''; micCible = cible; micOuvert = Date.now();
  const der = log.findLast(m => m.role === 'ai')?.text || '', appel = cible === cibleAppel;
  dict.start(dict.continu ? { auto: !appel || oral(), pause: appel ? (parseFloat(prefs.pause) || 2) * 1000 : 1500, indice: appel ? (tele() && actu ? actu.sujets.map(x => x.title).join(' ') + ' NBA: Wembanyama, Doncic, Jokic, Antetokounmpo. ' : '') + der : '' } : { language: 'en-US' }).catch(e => { if (micCible === cible) { micCible = null; cible.fini('', e?.code); } });
  taire();
}
const erreurMicro = c => CV && ERREURS[c] ? ERREURS[c] : LIBRE && ['unavailable', 'network', 'not_granted'].includes(c) ? (sansMicro(c), c === 'not_granted' ? 'Micro refusé. Autorise-le dans ton navigateur, ou dicte dans la case avec le micro de ton clavier.' : c === 'network' ? 'Le micro a besoin d’Internet. Réessaie, ou dicte dans la case avec ton clavier.' : 'Le micro ne marche pas ici. Touche la case et dicte avec le micro de ton clavier, en anglais.') : ({ not_granted: 'Micro refusé pour cette page. Tu peux taper ta réponse.', unavailable: "Micro indisponible ici. Utilise Chrome ou l'app Claude sur ordinateur, ou tape ta réponse.", dismissed: 'Rappuie sur « Parler » et autorise le micro.', hidden: "Le micro s'est coupé quand tu as quitté la page.", rate_limited: 'Micro occupé. Réessaie dans quelques secondes.', time_limit: "L'écoute s'est arrêtée au bout d'une heure. Rappuie pour continuer." }[c] || "Le micro n'a pas marché. Réessaie, ou tape ta réponse.");
const ERREURS = { cle: 'Ta clé ne marche plus. Ouvre Réglages, puis « Ton partenaire IA ».', limite: 'La limite gratuite est atteinte pour l’instant. Attends une minute. Si ça continue, reviens demain.', panne: 'Le service de l’IA ne répond pas. Réessaie dans un instant.', refus: 'L’IA a refusé cette demande. Réessaie.', network: 'Pas de connexion à l’IA. Vérifie Internet et réessaie.' };
const erreurIA = c => CV && ERREURS[c] || ({ not_granted: "Tu as refusé l'accès à Claude pour cette page. Recharge-la pour réessayer.", rate_limited: "Trop de demandes d'un coup. Attends un peu et réessaie.", absent: "Ton partenaire IA ne répond pas dans cette vue. Ouvre la page sur claude.ai en étant connecté." }[c] || 'Pas de réponse. Vérifie ta connexion et réessaie.');
async function demander(q, o = {}, local) { if (HL) { await attendre(450); if (o.signal?.aborted) throw { code: 'cancelled' }; return local(); } await pretIA; if (!sample) throw { code: 'absent' }; return sample.json(q, { modelTier: 'default', ...o }); }

/* ---------- vues ---------- */
const attendre = ms => new Promise(r => setTimeout(r, ms));
let vue = 'accueil';
function montrer(v) { vue = v; document.body.dataset.vue = v; for (const x of ['accueil', 'situations', 'repete', 'carnet', 'chemin', 'methode', 'appel', 'bilan']) $(x).hidden = x !== v; document.querySelectorAll('nav [data-va]').forEach(b => { if (b.dataset.va === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }); $('haut').classList.remove('plein'); document.querySelector('#prise').dataset.repere = v === 'bilan' ? '' : 'cabine'; document.querySelector('#bilan .cabine').dataset.repere = v === 'bilan' ? 'cabine' : ''; scrollTo({ top: 0, behavior: 'instant' }); enTete(); }
function enTete() { $('haut').classList.toggle('plein', (['accueil', 'repete'].includes(vue) && scrollY > innerHeight - 90) || (vue === 'methode' && scrollY > 12) || vue === 'bilan' && scrollY > 12); }
addEventListener('scroll', enTete, { passive: true });
// Passer d'un écran à l'autre. En plein appel, l'appel est gardé.
async function aller(v) {
  if (passage || v === vue) { if (v === vue) scrollTo({ top: 0 }); return; }
  if (vue === 'appel') { quitter(); message('Appel gardé. Décroche pour le reprendre.'); } else couperMicro();
  passage = true; if (scene) { $('voile').classList.add('ferme'); await attendre(260); }
  if (v === 'accueil') { montrer(v); scene?.rue(); porte(false); accueil(); } else { montrer(v); entrer(v); }
  $('voile').classList.remove('ferme'); passage = false;
}
function entrer(v) {
  if (v === 'situations') situations(); if (v === 'repete') { scene?.fil(); repete(); } if (v === 'carnet') { carnetEcran(); } if (v === 'chemin') { station = prefs.level; cheminEcran(); }
}
document.querySelectorAll('[data-va]').forEach(b => b.onclick = () => aller(b.dataset.va));
const allerSituations = () => aller('situations');
$('marque').onclick = e => { e.preventDefault(); aller('accueil'); };

function accueil() {
  const suite = ouvert && log.length && logSit === sit.id, p = $('prochain'); p.textContent = '';
  p.append((suite ? 'Appel en attente : ' : 'Prochain appel : ') + sit.fr + '. ', (() => { const b = el('button', '', 'Changer'); b.id = 'changer'; b.onclick = allerSituations; return b; })());
  $('decrocher').textContent = suite ? "Reprendre l'appel" : 'Décrocher'; $('neuf').hidden = !suite;
  chiffres();
}
/* ---------- choisir une situation : douze maquettes ---------- */
const image2D = v => { $(v).querySelector('.scene').style.backgroundImage = `url(img/${LIEU[sit.id]}.webp)`; };
function situations() {
  const box = $('bottin'); if (!box.children.length) for (const [k, titre] of [['Direct', 'Le plateau télé'], ['Vie', 'La vie de tous les jours'], ['Business', 'Le business']]) {
    box.append(el('h2', '', titre)); const d = el('div', 'rangee');
    for (const s of SITUATIONS.filter(s => s.k === k)) { const b = el('button', 'maquette'), i = el('img'); b.setAttribute('role', 'radio'); b.dataset.id = s.id; i.src = `img/mini-${LIEU[s.id]}.webp`; i.alt = ''; i.width = 260; i.height = 200; i.loading = 'lazy'; b.append(i, el('span', '', s.fr)); b.onclick = () => choisir(s); d.append(b); }
    box.append(d);
  }
  box.querySelectorAll('.maquette').forEach(b => { const on = b.dataset.id === sit.id; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
  const suite = ouvert && log.length && logSit === sit.id; $('sNom').textContent = sit.fr; $('sMission').textContent = sit.mission; $('decrocher2').textContent = suite ? "Reprendre l'appel" : 'Décrocher'; image2D('situations'); scene?.salle(sit.id); if (tele()) scene?.titre(((HL ? null : boite.get('actu', null)) || FIXE).sujets?.[0]?.title);
}
function choisir(s, foyer = true) { sit = s; boite.set('scen', s.id); situations(); const b = document.querySelector(`.maquette[data-id=${s.id}]`); if (foyer) b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest', inline: 'center' }); }
const ordre = () => [...document.querySelectorAll('.maquette')].map(b => SITUATIONS.find(s => s.id === b.dataset.id)), voisin = p => { const l = ordre(); return l[(l.indexOf(sit) + p + l.length) % l.length]; };
$('sAvant').onclick = () => choisir(voisin(-1), false); $('sApres').onclick = () => choisir(voisin(1), false); $('decrocher2').onclick = () => decrocher();
const fleche = e => ({ ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]);
$('bottin').addEventListener('keydown', e => { const p = fleche(e); if (!p) return; e.preventDefault(); choisir(voisin(p)); });
let porteOuverte = false;
function porte(o) { porteOuverte = o; scene?.porte(o); $('porte').textContent = o ? 'Fermer la porte' : 'Ouvrir la porte'; $('porte').setAttribute('aria-pressed', o); }
$('porte').onclick = () => porte(!porteOuverte);
$('prise').addEventListener('keydown', e => { if (e.target === $('prise') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); porte(!porteOuverte); } });

/* ---------- décrocher, raccrocher ---------- */
let passage = false, essai = 0;
async function decrocher(neuf = false) {
  if (passage) return; passage = true; const suite = !neuf && ouvert && log.length && logSit === sit.id;
  if (!suite) { log = []; logSit = sit.id; ouvert = true; appelSecs = 0; noter(); compter('conv'); }
  essai++; autoMort = false; LIBRE?.preparer(sit.id); $('idees').textContent = ''; $('reponse').value = '';
  if (!suite) repondre(); else { statut('Ton appel est resté là. Continue quand tu veux.'); }
  if (scene && vue !== 'accueil') { $('voile').classList.add('ferme'); await attendre(300); if (vue === 'situations' || vue === 'bilan') { montrer('accueil'); scene.rue(); document.body.classList.add('monte'); $('voile').classList.remove('ferme'); } }
  if (scene) { document.body.classList.add('monte'); scene.decroche(); await attendre(1250); $('voile').classList.add('ferme'); await attendre(430); }
  document.body.classList.remove('monte'); montrer('appel'); $('lieu').textContent = sit.fr; $('mission').textContent = sit.mission; scene?.salle(sit.id); image2D('appel'); reprendreActu(); dessinerFil(); quiParle();
  $('voile').classList.remove('ferme'); passage = false; (dict ? $('micro') : $('reponse')).focus({ preventScroll: true });
  const der = log.at(-1); if (suite && oral() && der?.role === 'ai' && !occupe) dire(der.text, undefined, der.qui);
}
$('decrocher').onclick = () => decrocher(); $('neuf').onclick = () => decrocher(true);
function quitter() {
  essai++; clearTimeout(pauseT); ctl?.abort(); const c = micCible; micCible = null; if (c === cibleAppel) cibleAppel.ranger();
  if (c && micTexte) { log.push({ role: 'me', text: micTexte }); compter('said'); }
  if (dict?.liberer) dict.liberer(); else if (micVif) dict.stop().catch(() => { }); taire(); occuper(false); noter();
}
async function raccrocher() {
  if (passage) return; passage = true; quitter(); ouvert = false; noter();
  if (scene) { $('voile').classList.add('ferme'); await attendre(430); }
  montrer('bilan'); scene?.raccroche(); $('voile').classList.remove('ferme'); passage = false; faireBilan(); $('rappeler').focus({ preventScroll: true });
}
$('raccrocher').onclick = $('combine').onclick = raccrocher;
const rentrer = () => aller('accueil');
$('retour').onclick = rentrer;
$('rappeler').onclick = async () => { essai++; ctl?.abort(); decrocher(true); };
$('reprendre').onclick = () => { essai++; ctl?.abort(); sit = SITUATIONS.find(s => s.id === logSit) || sit; ouvert = true; noter(); decrocher(); };
$('recommencer').onclick = () => { quitter(); log = []; logSit = sit.id; ouvert = true; appelSecs = 0; noter(); compter('conv'); $('idees').textContent = ''; dessinerFil(); repondre(); };

/* ---------- plateau télé : l'actu NBA du jour ---------- */
let actu = null, sujet = 0, orateur = null; const tele = () => sit.id === 'tv';
const dateFr = j => new Date(j + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
// Infos cherchées sur le web une fois par jour, gardées dans ce navigateur. Sinon, celles écrites avec le site, avec leur date.
// Avec la clé : ESPN, relu à chaque ouverture et avant chaque débat (au plus toutes les 20 minutes). Un débat commencé garde ses infos.
let quete = null; const enDebat = () => ouvert && logSit === 'tv' && log.length > 0;
function rafraichir() {
  if (!CV || enDebat()) return Promise.resolve(null); const g = boite.get('actu', null); if (g?.espn && Date.now() - g.espn < 12e5) return Promise.resolve(g);
  return quete ||= import('./actu.js').then(m => m.chercher()).then(l => { const a = lireActu({ sujets: l }, jour()); if (!a) return null; a.espn = Date.now(); if (!enDebat()) { boite.set('actu', a); if (vue === 'situations' && tele()) scene?.titre(a.sujets[0].title); } return a; }).catch(() => null).finally(() => { quete = null; });
}
async function trouverActu(moi) {
  if (HL) return FIXE; if (CV) { if (actu && log.length) return actu; const g = boite.get('actu', null); if (log.length) return g || FIXE; statut('Je prends l’actu NBA du jour…'); const a = await rafraichir(); statut(''); return a || boite.get('actu', null) || FIXE; } if (actu && log.length) return actu; const g = boite.get('actu', null); if (g?.sujets?.length && g.jour === jour()) return g;   // un débat commencé garde ses infos
  await pretIA; if (!sample) throw { code: 'absent' }; const lim = await sample.limits?.().catch(() => null); if (!lim?.webSearch) return FIXE;
  const c = ctl = new AbortController(); let passer; const saut = new Promise(r => { passer = () => r(null); }), t = setTimeout(passer, 90000);
  statut('Je cherche l’actu NBA du jour sur le web, une minute environ. '); $('statut').append(lien(`Commencer avec les infos du ${dateFr(FIXE.jour)}`, passer));
  try { const r = await Promise.race([saut, sample.json(chercherActu(new Date().toDateString()), { webSearch: true, cache: false, modelTier: 'default', signal: c.signal })]); const a = r && lireActu(r, jour()); if (a) { boite.set('actu', a); return a; } if (moi === essai) message(`Infos du ${dateFr(FIXE.jour)}`); return FIXE; }
  catch (e) { if (['not_granted', 'cancelled'].includes(e?.code)) throw e; return FIXE; } finally { clearTimeout(t); c.abort(); statut(''); }
}
const reprendreActu = () => { if (tele() && log.length) { actu ||= HL ? FIXE : boite.get('actu', null) || FIXE; sujet = Math.min(log.findLast(m => m.role === 'ai')?.s ?? 0, actu.sujets.length - 1); } $('sommaire').open = false; sommaire(); };
function sommaire() {
  const s = $('sommaire'); s.hidden = !tele() || !actu; if (s.hidden) return; $('somTitre').textContent = `Au sommaire : ${actu.sujets[sujet]?.titre || ''}`; scene?.titre(actu.sujets[sujet]?.title); const L = $('somListe'); L.textContent = ''; L.append(el('p', '', (actu.espn ? `Infos lues chez ESPN le ${dateFr(actu.jour)} à ${new Date(actu.espn).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}.` : `Infos vérifiées le ${dateFr(actu.jour)}.`) + (HL ? ' Elles sont écrites avec l’application.' : '')));
  actu.sujets.forEach((x, i) => { const d = el('div', 'sujet'), o = el('div', 'outils'), u = el('ul'); u.lang = 'en'; x.faits.forEach(f => u.append(el('li', '', f))); x.sources.forEach(([n, h]) => { const a = el('a', 'lien', n); a.href = h; a.target = '_blank'; a.rel = 'noopener noreferrer'; o.append(a); }); const b = el('button', 'verre', i === sujet ? 'Reprendre ce sujet' : 'En parler'); b.onclick = async () => { if (micVif && oral()) await couper(); if (occupe || micVif || passage) { statut('Attends la fin de la réplique.'); return; } $('sommaire').open = false; $('idees').textContent = ''; taire(); repondre(i); }; o.prepend(b); d.append(el('strong', '', x.titre), u, o); L.append(d); });
}

/* ---------- conversation ---------- */
let occupe = false, ctl = null, direct = null;
const statut = (t, err) => { $('statut').textContent = t; $('statut').classList.toggle('err', !!err); };
function occuper(b) { occupe = b; for (const i of ['envoyer', 'aide', 'pasDire']) $(i).disabled = b; $('micro').disabled = b && !micVif; quiParle(); }
function montrerMicro() { montrerOral(); if (vue === 'repete' && !micVif) repete(); $('micro').hidden = dictVu && !dict; if (dictVu && !dict) $('reponse').placeholder = 'Tape ta réponse en anglais'; }
const nomQui = () => tele() && orateur || sit.qui;
function quiParle() {
  const q = $('qui'), v = micVif ? 'moi' : elleParle ? 'elle' : ''; q.className = v; q.textContent = micVif ? 'Je t’écoute' : elleParle || vaParler ? `${nomQui()} parle` : occupe ? `${sit.qui} réfléchit…` : 'À toi'; scene?.parle(v || null);
}
function regles() {
  const lv = prefs.level;
  return `You are an English speaking partner for a French learner whose spoken English is around ${lv} (CEFR). This is a SPOKEN role-play: ${sit.en}.
The learner's messages come from speech recognition: ignore missing punctuation, capital letters and small transcription glitches.
Rules for "reply":
- Stay in character. Speak naturally, like a real person, at ${lv} difficulty (A2: short simple sentences and very common words; B1: everyday vocabulary; B2: natural with some idioms; C1/C2: fully native, fast, idiomatic).
- THIS IS A REAL CONVERSATION, NOT A SCRIPT. Your first sentence must answer what the learner JUST said: take their exact idea or word and react to it. Never jump to an unrelated question, never repeat a question you already asked, never act as if they said something else.
- If they ask you something, answer it first, with a real opinion. If they change the subject, follow them. If you do not understand, say what you understood and ask.
- Have your own opinions and keep them consistent. Do not simply agree: say why you agree or why you do not. Use what they told you earlier.
- Keep it short and easy: ${{ A2: 'at most 25 words in total, 2 or 3 very short sentences, only common words, one idea', B1: 'at most 32 words, everyday words' }[lv] || 'at most 40 words'}. Never more than 190 characters. Usually end with one short question about what THEY said.
- If the learner writes in French, gently answer in English and help them say it in English.
- Write the way people really talk: contractions, short reactions ("Oh, nice!", "Really?", "Hmm, okay."), varied openings, never a list. React to what they said before you ask.
- Never write French in "reply". No emojis, no stage directions.
Rules for "fix" (about the learner's LAST message only; null on the first turn or if it already sounded natural):
- "better": the learner's message as a native speaker would SAY it (spoken, natural, same meaning, same length roughly).
- "why_fr": one short sentence in French on the main improvement (natural phrasing or vocabulary, no grammar jargon).
Reply with ONLY JSON, "reply" first: {"reply": string, "fix": {"better": string, "why_fr": string} | null}`;
}
const normal = s => String(s).toLowerCase().replace(/['’‘]/g, '').replace(/%/g, ' percent').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean).join(' ');
// La réponse arrive petit à petit : on l'affiche et on la lit dès que la phrase est complète.
function debutReponse(t) { const m = /"reply"\s*:\s*"((?:[^"\\]|\\.)*)("?)/.exec(t); if (!m) return null; try { return { t: JSON.parse('"' + m[1] + '"'), fini: !!m[2] }; } catch { return null; } }
async function repondre(choix) {
  const moi = essai; occuper(true); statut(''); let ligne = null, dit = false, texte = '', role = null, change = false;
  const lire = t => { if (dit || !prefs.autoplay && !oral()) return; dit = true; vaParler = true; quiParle(); const go = () => { if (moi !== essai) { vaParler = false; return; } if (vue === 'appel' && !passage) dire(t, undefined, role?.qui); else setTimeout(go, 120); }; go(); };
  try {
    if (tele()) {
      actu = await trouverActu(moi); if (moi !== essai) return; const der = log.findLast(m => m.role === 'ai'), i0 = Math.min(der?.s ?? 0, actu.sujets.length - 1);
      change = choix != null; sujet = choix ?? i0;   // c'est lui qui change de sujet, jamais un compteur
      role = tirer(log); if (change) role.pos = null; sommaire();
    } else sommaire();
    const q = [{ role: 'user', content: regles() + (role ? reglesPlateau(actu, sujet, role, change) : '') }, ...log.map(m => ({ role: m.role === 'me' ? 'user' : 'assistant', content: m.text })).slice(-20)];
    if (!log.length) q.push({ role: 'user', content: '(Start the role-play now with your first line. Set the scene in one short sentence, then ask your first question.)' }); else if (choix != null) q.push({ role: 'user', content: '(The show moves on to the topic the learner picked.)' });
    ctl = new AbortController(); let r = null;
    try {
      r = await demander(q, { cache: false, signal: ctl.signal, onText: ({ text }) => {
        if (moi !== essai) return; const d = debutReponse(text); if (!d?.t) return; texte = d.t;
        if (!ligne?.isConnected) { ligne = tour({ role: 'ai', text: '', qui: role?.qui }, true); $('texte').append(ligne); } ligne.querySelector('p').textContent = d.t; bas(); if (d.fini) lire(d.t);
      } }, () => HL.suite(sit, log, choix));
    } catch (e) { if (e?.code !== 'invalid_json' || !texte) throw e; }
    if (moi !== essai) return;
    const rep = String(r?.reply || texte).trim(); if (!rep) throw { code: 'vide' };
    const der = log.at(-1); let neuf = null;
    if (der?.role === 'me' && r?.fix?.better && normal(r.fix.better) !== normal(der.text)) { der.fix = { better: String(r.fix.better), why_fr: String(r.fix.why_fr || '') }; neuf = der; }
    const mot = { role: 'ai', text: rep }; if (role) { if (r?.qui) role.qui = r.qui; if (r?.s != null) sujet = r.s; Object.assign(mot, { qui: role.qui, s: sujet }, role.pos && !HL && { pos: role.pos }, r?.k && { k: r.k, tr: r.tr }); } log.push(mot); if (role) sommaire(); noter(); dessinerFil(neuf); lire(rep);
    if (HL?.fini(sit, log)) { statut('L’appel est fini. Réponds si tu veux, puis raccroche pour voir ton bilan.'); return; }
    if (oral()) statut(LIBRE && !autoMort ? 'Écoute, puis réponds à voix haute.' : 'Écoute, puis appuie sur « Parler ».'); else statut(dict ? 'Appuie sur « Parler », réponds en anglais, puis appuie sur « J’ai fini ».' : dictVu ? 'Le micro n’est pas disponible ici. Tape ta réponse, ou dicte avec le micro de ton clavier.' : 'À toi.');
  } catch (e) { if (moi !== essai) return; ligne?.remove(); if (e?.code !== 'cancelled') { statut(erreurIA(e?.code) + ' ', true); $('statut').append(lien('Réessayer', () => { if (!occupe) repondre(); })); } }
  finally { if (moi === essai) occuper(false); }
}
new ResizeObserver(() => bas()).observe($('texte'));
const bas = () => { $('texte').scrollTop = 1e6; };
const auCarnet = en => carnet.some(b => b.en === en);
function garder(en, fr) { const b = lien(auCarnet(en) ? 'Dans le carnet' : 'Garder', () => { ajouter(en, fr); b.textContent = 'Dans le carnet'; b.disabled = true; }); b.disabled = auCarnet(en); return b; }
function tour(m, enCours, neuf) {
  const d = el('div', 'tour ' + (m.role === 'ai' ? 'elle' : 'moi'));
  if (m.role === 'ai') {
    d.append(el('small', '', m.qui || sit.qui)); const p = el('p', '', m.text); p.lang = 'en'; d.append(p); if (enCours) return d;
    if (m.fr) d.append(el('p', 'fr', m.fr));
    const o = el('div', 'outils'); o.append(lien('Réécouter', () => dire(m.text, undefined, m.qui)), lien('Plus lentement', () => dire(m.text, .75, m.qui)));
    if (!m.fr) o.append(lien('Traduire', async b => { b.disabled = true; b.textContent = 'Je traduis…'; if (HL) { m.fr = HL.traduire(sit, m); noter(); d.replaceWith(tour(m)); return; } try { await pretIA; if (!sample) throw { code: 'absent' }; const r = await sample('Translate into natural spoken French. Reply with the translation only:\n\n' + m.text, { modelTier: 'default' }); m.fr = r.text.trim(); noter(); d.replaceWith(tour(m)); } catch (e) { b.disabled = false; b.textContent = 'Traduire'; statut(erreurIA(e?.code), true); } }));
    d.append(o); return d;
  }
  const a = el('div'); a.append(el('small', '', 'Toi')); const p = el('p', '', m.text); p.lang = 'en'; a.append(p); d.append(a);
  if (m.fix?.better && prefs.fixes) {
    const f = el('div', 'mieux' + (neuf ? ' pose' : '')); f.append(el('small', '', HL ? 'Autre façon de répondre' : 'Plus naturel')); const q = el('p', '', m.fix.better); q.lang = 'en'; f.append(q); if (m.fix.why_fr) f.append(el('p', 'pourquoi', m.fix.why_fr));
    const o = el('div', 'outils'); o.append(lien('Écouter', () => dire(m.fix.better)), garder(m.fix.better, m.fix.why_fr || '')); f.append(o); d.append(f);
  } else d.classList.add('seul');
  a.querySelector('small').style.cssText = 'display:block;font-size:15px;font-weight:600;margin-bottom:4px;color:var(--gris)';
  return d;
}
function dessinerFil(neuf) { const t = $('texte'); t.textContent = ''; log.forEach(m => t.append(tour(m, false, m === neuf))); const e = [...t.querySelectorAll('.elle')].at(-1); e?.classList.add('fort'); if (direct) t.append(direct); bas(); }
function envoyer() {
  if (micVif && micCible === cibleAppel) { ecouter(cibleAppel); return; } if (micVif) { couper().then(envoyer); return; }   // pendant l’écoute, Envoyer = « J’ai fini »
  const v = $('reponse').value.trim(); if (!v || occupe) { if (!v) { statut('Dis ou tape une phrase d’abord.'); $('reponse').focus(); } return; }
  log.push({ role: 'me', text: v }); noter(); compter('said'); $('reponse').value = ''; $('idees').textContent = ''; taire(); dessinerFil(); repondre();
}
$('envoyer').onclick = envoyer;
$('reponse').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); envoyer(); } });
const cibleAppel = {
  direct(t) { guetter(t); if (direct && t) { direct.querySelector('p').textContent = t; bas(); } },
  etat(s) {
    const on = s === 'listening'; $('micro').classList.toggle('vif', on); $('micro').disabled = s === 'finishing'; $('microMot').textContent = on ? 'J’ai fini' : s === 'idle' ? 'Parler' : 'Un instant…';
    if (on) { $('micro').classList.remove('attend'); autoDepart = false; guetter('', true); }
    if (on && !direct) { direct = el('div', 'tour direct'); const p = el('p'); p.lang = 'en'; direct.append(el('small', '', 'Je t’écoute'), p); $('texte').append(direct); bas(); statut(oral() ? 'Parle. Quand tu fais une pause, j’envoie ta réponse.' : 'Parle. Tes mots s’affichent au fur et à mesure.'); }
    if (s === 'starting') statut('J’ouvre le micro…');
  },
  ranger() { clearTimeout(pauseT); direct?.remove(); direct = null; $('micro').classList.remove('vif', 'attend'); $('micro').disabled = occupe; $('microMot').textContent = 'Parler'; },
  fini(t, raison) {
    clearTimeout(pauseT); $('micro').classList.remove('attend');
    if (autoDepart && !t && ['not_granted', 'unavailable', 'network'].includes(raison)) { autoDepart = false; autoMort = true; this.ranger(); quiParle(); $('micro').classList.add('attend'); statut('À toi : appuie sur « Parler » et réponds à voix haute.'); return; }   // l'iPhone peut exiger un geste
    autoDepart = false; direct?.remove(); direct = null; $('micro').classList.remove('vif'); $('micro').disabled = false; $('microMot').textContent = 'Parler'; quiParle(); const voulu = raison === 'stopped' || raison === 'viewer_stopped' || raison === 'ended' && oral();
    if (t) { $('reponse').value = t; if (voulu) envoyer(); else statut('Vérifie ta phrase, puis appuie sur Envoyer.'); } else statut(voulu ? oral() ? 'Je n’ai rien entendu. Appuie sur « Parler » quand tu es prêt.' : 'Je n’ai rien entendu. Parle un peu plus fort et réessaie.' : erreurMicro(raison), !voulu);
  }
};
// Tu préfères taper : le micro se ferme.
// De retour sur la page : la discussion reprend.
document.addEventListener('visibilitychange', () => { if (!document.hidden && vue === 'appel' && oral() && !occupe && log.at(-1)?.role === 'ai') setTimeout(() => aToi(essai), 400); });
$('reponse').addEventListener('input', () => { $('micro').classList.remove('attend'); if (micVif && micCible === cibleAppel) couper().then(() => statut('Micro fermé. Tape ta réponse, puis appuie sur Envoyer.')); });
function montrerOral() { $('oral').hidden = dictVu && !dict || micMort; $('oral').setAttribute('aria-pressed', !!prefs.oral); $('oralMot').textContent = prefs.oral ? 'À l’oral : oui' : 'À l’oral : non'; }
$('oral').onclick = async () => { prefs.oral = !prefs.oral; boite.set('prefs', prefs); montrerOral(); if (!prefs.oral) { await couper(); taire(); quiParle(); statut('Discussion à l’oral coupée. Appuie sur « Parler » ou tape ta réponse.'); return; } statut('Discussion à l’oral : une pause envoie ta réponse.'); if (!occupe && !elleParle) aToi(essai); };
$('micro').onclick = () => { autoDepart = false; if (occupe && !micVif) return; if (!dict) { statut('Le micro se prépare. Réessaie dans une seconde.'); return; } ecouter(cibleAppel); };

function idee(en, fr) { const d = el('div', 'idee'), b = el('b', '', en); b.lang = 'en'; const o = el('div', 'outils'); o.append(lien('Écouter', () => dire(en)), lien('Lent', () => dire(en, .75)), garder(en, fr)); d.append(b, el('span', '', fr), o); return d; }
async function aider(attente, q, rendre, local) {
  if (micVif && oral()) await couper(); if (occupe || micVif) return; const moi = essai, box = $('idees'); occuper(true); box.textContent = ''; statut(attente);
  try { const r = await demander(q, {}, local); if (moi !== essai) return; rendre(r, box); bas(); } catch (e) { if (moi === essai) statut(erreurIA(e?.code), true); } finally { if (moi === essai) occuper(false); }
}
$('aide').onclick = () => {
  const der = log.findLast(m => m.role === 'ai'); if (!der) { statut('Attends sa première phrase.'); return; }
  aider(HL ? 'Je cherche des idées…' : 'Je cherche trois idées…', `A French learner (spoken English level ${prefs.level}) must answer this line in a role-play (${sit.en}):\n"${der.text}"\nGive 3 different short answers they could SAY, at their level, natural spoken English. Reply with ONLY JSON: [{"en": string, "fr": string}] (fr = French translation).${tele() && actu ? aidePlateau(actu, sujet) : ''}`, (r, box) => { const l = (Array.isArray(r) ? r : []).filter(x => x?.en).slice(0, 3); if (!l.length) throw {}; l.forEach(i => box.append(idee(String(i.en), String(i.fr || '')))); statut('Écoute une idée, puis dis-la avec tes mots.'); }, () => HL.idees(sit, der));
};
$('pasDire').onclick = () => {
  const v = $('reponse').value.trim(); if (!v) { statut('Écris ta phrase en français dans la case, puis rappuie ici.'); $('reponse').focus(); return; }
  aider('Je cherche comment le dire…', `Translate this into natural SPOKEN English that a ${prefs.level} learner can say (simple if the level is low). Context: ${sit.en}.\n"${v}"\nReply with ONLY JSON: {"en": string}`, (r, box) => { if (HL) { if (!r.length) { statut('Je n’ai pas de phrase proche. Essaie avec un ou deux mots simples.'); return; } r.forEach(x => box.append(idee(x.en, x.fr))); statut('Voici les phrases les plus proches. Écoute, puis adapte.'); return; } const en = String(r?.en || '').trim(); if (!en) throw {}; box.append(idee(en, v)); $('reponse').value = ''; dire(en); statut('Écoute, puis redis-la avec ta voix.'); }, () => HL.chercher(v, carnet));
};

/* ---------- bilan ---------- */
async function faireBilan() {
  const moi = essai, dit = log.filter(m => m.role === 'me'), box = $('rapport'); box.textContent = ''; const s = Math.round(appelSecs);
  $('faits').textContent = `${sit.fr} : ${dit.length} ${pl(dit.length, 'phrase', 'phrases')}` + (s ? `, ${s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2, '0')} au micro.` : '.');
  if (dit.length < 2) { box.append(el('p', '', 'Il me faut au moins deux phrases de toi pour faire un bilan utile. Reprends cet appel, ou décroche à nouveau.')); return; }
  box.append(el('p', '', 'Je prépare ton bilan…')); ctl = new AbortController();
  try {
    const r = await demander(`Tu es un coach d'anglais oral bienveillant. Un apprenant francophone (niveau ${prefs.level}) a dit ceci pendant un jeu de rôle (${sit.en}). Ses phrases viennent de la reconnaissance vocale, ignore la ponctuation.\n\n${dit.map(m => '- ' + m.text).join('\n')}\n\nRéponds avec UNIQUEMENT ce JSON, en français avec le tutoiement, sauf les expressions anglaises :\n{"good": [2 phrases courtes sur ce qui marche], "work": [2 conseils concrets pour sonner plus naturel à l'oral], "expressions": [5 objets {"en": expression anglaise utile pour cette situation à son niveau, "fr": traduction}], "cheer": une phrase d'encouragement}`, { cache: false, signal: ctl.signal }, () => HL.bilan(sit, log));
    if (moi !== essai) return; box.textContent = ''; const L = x => Array.isArray(x) ? x : [];
    const bloc = (t, l) => { if (!l.length) return; const d = el('section'), u = el('ul'); l.forEach(x => u.append(el('li', '', String(x)))); d.append(el('h2', '', t), u); box.append(d); };
    bloc(HL ? 'Ton appel en chiffres' : 'Ce qui marche', L(r?.good)); bloc(HL ? 'Pour la prochaine fois' : 'À travailler', L(r?.work));
    const ex = L(r?.expressions).filter(x => x?.en).map(x => ({ en: String(x.en), fr: String(x.fr || '') }));
    if (ex.length) { const d = el('section'); d.append(el('h2', '', HL ? 'Des réponses à garder' : 'À garder pour la prochaine fois')); const bs = ex.map(x => { const f = fiche(x.en, x.fr), g = garder(x.en, x.fr); f.lastChild.append(g); d.append(f); return g; }); const b = el('button', 'gris', 'Tout garder dans le carnet'); b.onclick = () => { bs.forEach(g => { if (!g.disabled) g.click(); }); b.disabled = true; message('Gardé dans ton carnet'); }; d.append(b); box.append(d); }
    if (r?.cheer) box.append(el('p', 'bravo', String(r.cheer))); if (!box.children.length) throw {};
  } catch (e) { if (moi !== essai) return; box.textContent = ''; box.append(el('p', '', erreurIA(e?.code)), lien('Refaire le bilan', faireBilan)); }
}
function fiche(en, fr) { const d = el('div', 'fiche'), b = el('b', '', en); b.lang = 'en'; const o = el('div', 'outils'); o.append(lien('Écouter', () => dire(en)), lien('Lent', () => dire(en, .75))); d.append(b, el('span', '', fr), o); return d; }

/* ---------- carnet et réglages ---------- */
function ajouter(en, fr) { if (!en || auCarnet(en)) return; carnet.unshift({ en, fr, at: jour() }); boite.set('book', carnet); dessinerCarnet(); message('Gardé dans ton carnet'); }
const dessinerCarnet = () => { $('nbCarnet').textContent = carnet.length || ''; if (vue === 'carnet') carnetEcran(); };
/* Le répertoire : phrases classées par lettre, quatre par page. */
let pages = [], double = 0;
const lettre = t => (/[a-z0-9]/i.exec(t)?.[0] || '#').toUpperCase(), sansAccent = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").toLowerCase();
function carnetEcran() {
  const tri = [...carnet].sort((a, b) => lettre(a.en).localeCompare(lettre(b.en)) || a.en.localeCompare(b.en)); pages = [];
  for (const e of tri) { const l = lettre(e.en), p = pages.at(-1); if (p && p.e.length < 4) { p.e.push(e); if (!p.l.includes(l)) p.l.push(l); } else pages.push({ l: [l], e: [e] }); }
  for (const p of pages) p.lettre = p.l.length > 1 ? `${p.l[0]} – ${p.l.at(-1)}` : p.l[0];
  if (scene) double = scene.livre(pages); else $('carnet').querySelector('.scene').style.backgroundImage = 'url(img/carnet.webp)'; listeCarnet(); boutonsPages(); $('cTout').disabled = $('cRepeter').disabled = !carnet.length;
}
const nbDoubles = () => Math.max(1, Math.ceil(pages.length / 2)), boutonsPages = () => { $('cAvant').disabled = double <= 0; $('cApres').disabled = double >= nbDoubles() - 1; };
function page(p) { const n = Math.max(0, Math.min(nbDoubles() - 1, double + p)); if (n === double) return; double = n; scene?.tourner(n); boutonsPages(); }
$('cAvant').onclick = () => page(-1); $('cApres').onclick = () => page(1);
function listeCarnet() {
  const box = $('phrases'), q = sansAccent($('cherche').value.trim()); box.textContent = '';
  if (!carnet.length) { box.append(el('p', '', 'Ton carnet est vide. Pendant un appel ou dans ton bilan, appuie sur « Garder » à côté d’une phrase.')); return; }
  const l = pages.flatMap(p => p.e).filter(e => !q || sansAccent(e.en).includes(q) || sansAccent(e.fr || '').includes(q)); if (!l.length) { box.append(el('p', '', 'Aucune phrase ne correspond.')); return; }
  if (q) { const k = pages.findIndex(p => p.e.includes(l[0])) >> 1; page(k - double); }
  l.forEach(c => { const f = fiche(c.en, c.fr || ''), m = meilleur(c.en); if (m != null) f.insertBefore(el('small', '', `Meilleur : ${m} % des mots reconnus`), f.lastChild); f.lastChild.append(lien('Répéter', () => { pq = MIEN; rang = carnet.indexOf(c); aller('repete'); }), lien('Retirer', () => { const i = carnet.indexOf(c); carnet.splice(i, 1); boite.set('book', carnet); dessinerCarnet(); message('Phrase retirée', () => { carnet.splice(i, 0, c); boite.set('book', carnet); dessinerCarnet(); }); })); box.append(f); });
}
$('cherche').oninput = listeCarnet; $('cTout').onclick = () => direListe(carnet.map(c => c.en)); $('cRepeter').onclick = () => { pq = MIEN; rang = 0; aller('repete'); };

/* ---------- répète après moi ---------- */
const MIEN = 'Mon carnet', meilleur = en => boite.get('best.' + en, null); let perso = boite.get('custom', {}); if (!perso || typeof perso !== 'object' || Array.isArray(perso)) perso = {};
let pq = boite.get('pack', null), rang = 0; const mien = () => pq === MIEN && !perso[MIEN];
const contenu = n => perso[n] || PAQUETS[n] || (n === MIEN ? carnet.map(c => [c.en, c.fr || '']) : []);
if (!contenu(pq).length) pq = Object.keys(PAQUETS)[0];
const CHIFFRES = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, fifty: 50, hundred: 100 };
const memeMot = (a, b) => a === b || String(CHIFFRES[a]) === b || String(CHIFFRES[b]) === a;
function comparer(cible, dit) { const a = normal(cible).split(' '), b = normal(dit).split(' ').filter(Boolean), n = a.length, m = b.length, dp = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0)); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = memeMot(a[i], b[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]); const bons = new Set(); for (let i = 0, j = 0; i < n && j < m;) { if (memeMot(a[i], b[j])) { bons.add(i); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++; } return { score: Math.round(100 * bons.size / Math.max(n, 1)), bons, n }; }
const phraseIci = () => contenu(pq)[rang] || contenu(pq)[0];
function repete() {
  if (!contenu(pq).length) { pq = Object.keys(PAQUETS)[0]; rang = 0; } const l = contenu(pq); rang = Math.min(rang, l.length - 1); const [en, fr] = l[rang], box = $('phrase'); box.textContent = ''; let k = 0;
  // Un bouton par mot affiché ; il connaît la place de ses mots dans la phrase à comparer.
  for (const m of en.split(/\s+/)) { const c = normal(m).split(' ').filter(Boolean).length, b = el('button', '', m); b.dataset.de = k; b.dataset.nb = c; k += c; b.dataset.etat = ''; b.setAttribute('aria-label', m + ', écouter lentement'); b.onclick = () => dire(m.replace(/^[^\w]+|[^\w'’%]+$/g, '') || m, .7); box.append(b); }
  $('phrase').classList.toggle('longue', en.length > 34); $('rFr').textContent = fr; $('rPaquet').textContent = `${pq}, phrase ${rang + 1} sur ${l.length}`; const s = meilleur(en); $('rScore').textContent = s != null ? `Ton meilleur : ${s} % des mots reconnus.` : dictVu && !dict ? HL ? 'Écoute, puis dicte la phrase avec le micro de ton clavier.' : 'Le micro n’est pas disponible ici. Écoute, puis répète quand même à voix haute.' : 'Écoute, puis répète au micro.'; $('rMicro').hidden = dictVu && !dict || micMort; if (HL && (dictVu && !dict || micMort)) $('rDicte').hidden = false; listes();
}
function listes() {
  const box = $('paquets'); box.textContent = ''; const noms = [...Object.keys(PAQUETS), ...Object.keys(perso)]; if (carnet.length && !perso[MIEN]) noms.push(MIEN);
  for (const n of noms) { const b = el('button', 'paquet'), on = n === pq; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; b.append(el('strong', '', n), el('span', '', perso[n] ? 'Créé par toi' : `${contenu(n).length} ${pl(contenu(n).length, 'phrase', 'phrases')}`)); b.onclick = () => prendre(n); box.append(b); }
  $('listeTitre').textContent = pq; $('supprimer').hidden = !perso[pq]; const L = $('liste'); L.textContent = '';
  contenu(pq).forEach(([en, fr], i) => { const b = el('button', 'phraseL'), s = meilleur(en); if (i === rang) b.setAttribute('aria-current', 'true'); const e = el('b', '', en); e.lang = 'en'; b.append(e, el('span', '', fr), el('i', '', s != null ? s + ' %' : '')); b.onclick = () => { couperMicro(); rang = i; repete(); scrollTo({ top: 0 }); }; L.append(b); });
}
function prendre(n) { couperMicro(); pq = n; rang = 0; if (n !== MIEN || perso[n]) boite.set('pack', n); repete(); [...document.querySelectorAll('.paquet')].find(b => b.getAttribute('aria-checked') === 'true')?.focus({ preventScroll: true }); }
$('paquets').addEventListener('keydown', e => { const p = fleche(e); if (!p) return; e.preventDefault(); const l = [...document.querySelectorAll('.paquet')]; l[(l.indexOf(document.activeElement) + p + l.length) % l.length].click(); });
const bouger = p => { couperMicro(); taire(); const n = contenu(pq).length; rang = (rang + p + n) % n; repete(); }; $('rAvant').onclick = () => bouger(-1); $('rApres').onclick = () => bouger(1);
$('rEcouter').onclick = () => dire(phraseIci()[0]); $('rLent').onclick = () => dire(phraseIci()[0], .75); $('toutEcouter').onclick = () => direListe(contenu(pq).map(p => p[0]));
const allumer = (r, fini) => { for (const b of $('phrase').children) { const de = +b.dataset.de, nb = +b.dataset.nb; let ok = true; for (let i = 0; i < nb; i++) ok &&= r.bons.has(de + i); b.dataset.etat = ok ? 'oui' : fini ? 'non' : ''; } };
$('rMicro').onclick = () => {
  if (!dict) { $('rScore').textContent = 'Le micro se prépare. Réessaie dans une seconde.'; return; } const [en] = phraseIci();
  ecouter({
    direct(t) { guetter(t); allumer(comparer(en, t), false); },
    etat(s) { const on = s === 'listening'; $('rMicro').classList.toggle('vif', on); $('rMicro').disabled = s === 'finishing'; $('rMicroMot').textContent = on ? 'J’ai fini' : s === 'idle' ? 'Répéter' : 'Un instant…'; if (on) { guetter('', true); allumer({ bons: new Set() }, false); $('rScore').textContent = 'Parle. Les mots reconnus s’allument.'; } },
    fini(t, raison) { clearTimeout(pauseT); finMicroR(); if (!t) { allumer({ bons: new Set() }, false); $('rScore').textContent = raison === 'stopped' || raison === 'viewer_stopped' ? 'Je n’ai rien entendu. Parle un peu plus fort et réessaie.' : erreurMicro(raison); return; }
      noterPhrase(en, t); }
  });
};
function noterPhrase(en, t) { const r = comparer(en, t), avant = meilleur(en); compter('said'); if (r.score > (avant ?? -1)) boite.set('best.' + en, r.score); allumer(r, true); listes();
      $('rScore').textContent = `${r.bons.size} ${pl(r.bons.size, 'mot reconnu', 'mots reconnus')} sur ${r.n}, soit ${r.score} %.` + (avant != null && r.score > avant ? ' Ton record.' : '') + (r.bons.size < r.n ? ' Appuie sur un mot éteint pour l’écouter lentement.' : ' Tout est allumé.'); }
function sansMicro(c) { if (c === 'unavailable') { micMort = true; montrerOral(); } if (vue === 'repete') { $('rDicte').hidden = false; $('rMicro').hidden = micMort; } }
$('rDicte')?.addEventListener('submit', e => { e.preventDefault(); const t = $('rDit').value.trim(); if (!t) { $('rScore').textContent = 'Dicte ou tape la phrase dans la case.'; $('rDit').focus(); return; } $('rDit').value = ''; $('rDit').blur(); noterPhrase(phraseIci()[0], t); });
function finMicroR() { $('rMicro').classList.remove('vif'); $('rMicro').disabled = false; $('rMicroMot').textContent = 'Répéter'; }
function couperMicro() { if (micCible) { micCible = null; finMicroR(); } if (micVif) (dict.annuler || dict.stop)().catch(() => { }); taire(); }
function direListe(l) { if (!l.length || micVif) return; numero++; if (tts) { tts.speak(l.map(t => ({ text: t, language: 'en' })), { rate: vitesse(), voice: prefs.voix, qui: 'modele' }).catch(e => e?.code !== 'stopped' && message('La voix ne répond pas. Réessaie dans un instant.')); return; } try { speechSynthesis.cancel(); l.forEach(t => { const u = new SpeechSynthesisUtterance(t); u.lang = 'en-GB'; u.rate = vitesse(); speechSynthesis.speak(u); }); } catch { } }
$('supprimer').onclick = () => { const n = pq, v = perso[n]; if (!v) return; delete perso[n]; boite.set('custom', perso); prendre(Object.keys(PAQUETS)[0]); message('Paquet supprimé', () => { perso[n] = v; boite.set('custom', perso); prendre(n); }); };
$('gen').onsubmit = async e => {
  e.preventDefault(); const theme = $('genTheme').value.trim(), st = $('genStatut'); if (!theme) { st.textContent = HL ? 'Donne un nom à ton paquet.' : 'Écris un thème d’abord.'; $('genTheme').focus(); return; }
  if (HL) { const l = HL.lirePaquet($('genPhrases').value); if (!l.length) { st.textContent = 'Écris au moins une phrase en anglais.'; $('genPhrases').focus(); return; } let n = theme.slice(0, 28); if (PAQUETS[n] || perso[n] || n === MIEN) n += ' (à toi)'; perso[n] = l; boite.set('custom', perso); $('genTheme').value = $('genPhrases').value = st.textContent = ''; prendre(n); message('Paquet créé'); return; } if ($('genBtn').disabled) return; $('genBtn').disabled = true; st.textContent = 'Je crée tes phrases…';
  try { const r = await demander(`Create 6 short, useful phrases a French learner (spoken level ${prefs.level}) would actually SAY out loud about this theme: "${theme}". Natural spoken English, 4 to 12 words each, mix of questions and statements. Reply with ONLY JSON: [{"en": string, "fr": string}] (fr = natural French translation).`, { cache: false }); const l = (Array.isArray(r) ? r : []).filter(x => x?.en).slice(0, 8).map(x => [String(x.en), String(x.fr || '')]); if (!l.length) throw {};
    let n = theme.length > 28 ? theme.slice(0, 27) + '…' : theme; if (PAQUETS[n] || n === MIEN) n += ' (à toi)'; perso[n] = l; boite.set('custom', perso); $('genTheme').value = ''; st.textContent = ''; if (vue === 'repete') prendre(n); message('Paquet créé'); } catch (x) { st.textContent = erreurIA(x?.code); } finally { $('genBtn').disabled = false; }
};

/* ---------- mon chemin ---------- */
const NIVEAUX = [['A2', 'Tu comprends beaucoup mais tu cherches tes mots. Le but ici : tenir cinq minutes de conversation simple sans passer au français.'], ['B1', 'Raconter ton week-end, donner ton avis, te présenter en entretien.'], ['B2', 'Débattre, négocier un prix, mener une réunion simple. C’est le niveau « je travaille en anglais ».'], ['C1', 'Parler vite et naturellement, nuancer, faire de l’humour, présenter des chiffres devant un client.'], ['C2', 'Presque comme un natif. Ça prend des années : la routine de chaque jour compte plus que les longues séances.']];
let station = prefs.level; const noms = NIVEAUX.map(n => n[0]);
function cheminEcran() {
  if (!noms.includes(station)) station = 'A2'; const box = $('stations'); if (!box.children.length) noms.forEach(n => { const b = el('button', 'station'); b.setAttribute('role', 'radio'); b.dataset.n = n; b.append(el('strong', '', n), el('span', '', '')); b.onclick = () => { station = n; cheminEcran(); }; box.append(b); });
  for (const b of box.children) { const n = b.dataset.n; b.setAttribute('aria-checked', n === station); b.tabIndex = n === station ? 0 : -1; b.classList.toggle('ici', n === prefs.level); b.lastChild.textContent = n === prefs.level ? 'Tu es ici' : ''; }
  $('eTexte').textContent = NIVEAUX[noms.indexOf(station)][1]; $('eNiveau').textContent = station === prefs.level ? 'C’est ton niveau actuel' : `Passer en ${station}`; $('eNiveau').disabled = station === prefs.level; if (scene) scene.chemin(prefs.level, station); else $('chemin').querySelector('.scene').style.backgroundImage = `url(img/chemin${prefs.level}.webp)`;
}
const versStation = (p, i) => { station = noms[i ?? Math.max(0, Math.min(4, noms.indexOf(station) + p))]; cheminEcran(); };
$('stations').addEventListener('keydown', e => { const p = fleche(e); if (!p) return; e.preventDefault(); versStation(p); [...$('stations').children].find(b => b.dataset.n === station).focus(); });
$('eNiveau').onclick = () => { prefs.level = station; boite.set('prefs', prefs); const r = $('level-' + station); if (r) r.checked = true; cheminEcran(); message(HL ? `Ton niveau est noté : ${station}` : `Tes conversations passent en ${station}`); };

const ouvrir = d => { const m = $('mot'); d.showModal(); d.append(m); d.onclose = () => { document.body.append(m); if (vue === 'appel') dessinerFil(); }; d.onclick = e => { if (e.target === d) d.close(); }; };
$('nReglages').onclick = () => ouvrir($('dReglages'));
function pilules(id, cle, l) { for (const [v, t] of l) { const a = el('label', 'pil'), i = el('input'); i.type = 'radio'; i.name = cle; i.value = v; i.id = cle + '-' + v.replace('.', '-'); i.checked = prefs[cle] === v; i.onchange = () => { prefs[cle] = v; boite.set('prefs', prefs); if (vue === 'chemin') { station = prefs.level; cheminEcran(); } }; a.append(i, el('span', '', t)); $(id).append(a); } }
pilules('niveaux', 'level', ['A2', 'B1', 'B2', 'C1', 'C2'].map(x => [x, x])); pilules('vitesses', 'speed', [['0.8', 'Lente'], ['0.9', 'Posée'], ['1', 'Normale'], ['1.15', 'Rapide']]); pilules('pauses', 'pause', [['2', '2 secondes'], ['3', '3 secondes'], ['5', '5 secondes']]);
if (GH) $('voixChoix').hidden = true; else { pilules('voixChoix', 'voix', [['buttery', 'Voix 1'], ['airy', 'Voix 2'], ['glassy', 'Voix 3'], ['rounded', 'Voix 4']]); $('voixChoix').addEventListener('change', () => dire('Hi! It’s good to hear you. So, how was your day?')); }
for (const k of ['fixes', 'autoplay']) { $(k).checked = prefs[k]; $(k).onchange = () => { prefs[k] = $(k).checked; boite.set('prefs', prefs); if (k === 'autoplay' && !prefs[k]) taire(); }; }

/* ---------- 3D : chargée après le texte ; sinon, une image fixe ---------- */
const calme = matchMedia('(prefers-reduced-motion: reduce)');
let montage = null; const veut3D = () => prefs.anime ?? !calme.matches;
const sans3D = t => { document.body.dataset.d3 = 'non'; $('porte').hidden = true; $('prise').hidden = true; $('animeNote').textContent = t || ''; };
async function trois() {
  if (!veut3D()) { scene?.couper(true); scene3 = scene || scene3; scene = null; sans3D(calme.matches ? 'Ton appareil demande de limiter les animations.' : ''); return; }
  if (scene3) { scene = scene3; scene.couper(false); } else {
    montage ||= import('./scene.js').then(m => m.monter($('toile'), { porte, decrocher, page, station: versStation, perdu() { scene = scene3 = montage = null; sans3D('La 3D s’est arrêtée. Le site marche sans elle.'); } }));
    try { const s = await montage; if (!veut3D()) return; scene = scene3 = s; } catch (e) { montage = null; console.warn('3D indisponible', e); sans3D('La 3D ne marche pas sur cet appareil. Le site marche sans elle.'); return; }
  }
  document.body.dataset.d3 = 'oui'; $('porte').hidden = $('prise').hidden = false; $('animeNote').textContent = ''; if (vue === 'appel') { scene.salle(sit.id); sommaire(); } else if (['situations', 'repete', 'carnet', 'chemin'].includes(vue)) entrer(vue); else if (vue === 'accueil') scene.rue(); chiffres(); quiParle(); window.__scene = scene;
}
let scene3 = null; $('anime').checked = veut3D(); $('anime').onchange = () => { prefs.anime = $('anime').checked; boite.set('prefs', prefs); trois(); };

/* ---------- sauvegarde par fichier ; reprise et installation dans la version GitHub ---------- */
const depot = GH ? null : use('downloads');
$('exporter').onclick = async () => { const d = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('su.')) d[k] = localStorage.getItem(k); } const nom = `speak-up-${jour()}.json`, texte = JSON.stringify({ site: 'Speak Up', donnees: d }), note = t => { $('sauveNote').textContent = t; };
  if (!Object.keys(d).length) { note('Rien à enregistrer : aucune progression dans ce navigateur.'); return; }
  if (!GH) { $('exporter').disabled = true; note('Je prépare ton fichier…'); try { const dl = await depot; if (!dl) throw 0; await dl.save({ filename: nom, data: texte }); note(`Fichier enregistré : ${nom}`); } catch { note('Le fichier n’a pas été enregistré. Appuie encore, puis accepte l’enregistrement.'); } $('exporter').disabled = false; return; }
  const a = el('a'); a.href = URL.createObjectURL(new Blob([texte], { type: 'application/json' })); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); note('Fichier enregistré.'); };
if (GH) {
  for (const d of document.querySelectorAll('[data-ia]')) d.hidden = (d.dataset.ia === 'oui') !== !!CV; if (CV && prefs.pause === '3' && !prefs.v3) { prefs.v3 = 1; prefs.pause = '2'; boite.set('prefs', prefs); const r = $('pause-2'); if (r) r.checked = true; }
  const note = t => { $('cleNote').textContent = t; }; for (const b of document.querySelectorAll('.ouvreCle')) b.onclick = () => { if ($('dReglages').open) $('dReglages').close(); ouvrir($('dCle')); };
  $('fCle').onsubmit = async e => {
    if (e.submitter?.value === 'ferme') return; e.preventDefault(); const c = $('cle').value.trim(); if (!/^gsk_\w{20,}$/.test(c)) { note('Une clé Groq commence par « gsk_ ». Copie-la en entier.'); return; } $('cleOk').disabled = true; note('J’essaie ta clé…');
    try { const M = CV || await import('./cerveau.js'), r = await M.essayer(c); if (!M.poserCle(c)) throw { code: 'stock' }; $('cle').value = ''; $('cleVoix').hidden = r.souci !== 'conditions'; $('cleFin').hidden = false; $('cleOk').hidden = true; note(r.voixOk ? 'Ça marche. L’IA t’écoute, te répond et te parle.' : r.souci === 'conditions' ? 'L’IA marche. Pour sa voix humaine, il reste une case à accepter chez Groq. Sinon, j’utilise la voix du téléphone.' : 'L’IA marche. Sa voix humaine ne répond pas pour l’instant, alors j’utilise la voix du téléphone.'); }
    catch (x) { note({ cle: 'Groq ne reconnaît pas cette clé. Copie-la encore une fois.', network: 'Pas de connexion. Vérifie Internet et réessaie.', limite: 'Groq dit que la limite gratuite est atteinte. Réessaie dans une minute.', stock: 'Ce navigateur refuse de garder la clé. Quitte la navigation privée.' }[x?.code] || 'L’essai n’a pas marché. Réessaie dans un instant.'); } $('cleOk').disabled = false;
  };
  $('cleFin').onclick = () => location.reload(); $('cleOter').hidden = !CV; $('cleOter').onclick = () => { CV.poserCle(''); location.reload(); };
  let recu = null; $('importer').onclick = () => $('fichier').click();
  $('fichier').onchange = async () => { const f = $('fichier').files[0]; $('fichier').value = ''; if (!f) return; try { const d = JSON.parse(await f.text()); const l = Object.entries(d.donnees || {}).filter(([k, v]) => k.startsWith('su.') && typeof v === 'string'); l.forEach(([, v]) => JSON.parse(v)); if (d.site !== 'Speak Up' || !l.length) throw 0; recu = l; $('remplacer').hidden = false; $('sauveNote').textContent = 'Ce fichier va remplacer la progression de cet appareil.'; } catch { recu = null; $('remplacer').hidden = true; $('sauveNote').textContent = 'Ce fichier ne vient pas de Speak Up.'; } };
  $('remplacer').onclick = () => { if (!recu) return; Object.keys(localStorage).filter(k => k.startsWith('su.')).forEach(k => localStorage.removeItem(k)); recu.forEach(([k, v]) => localStorage.setItem(k, v)); location.reload(); };
  if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) $('installer').hidden = true;
  navigator.storage?.persist?.().catch(() => { }); // À chaque ouverture, même quand le téléphone la ressort de sa mémoire : nouvelle version, puis actu. Jamais pendant un appel.
  let aJour = false, vu = 0, reg = null; const calmeIci = () => vue === 'accueil' && !passage && !micVif && !document.querySelector('dialog[open]') && !$('fichier').files.length, appliquer = () => { if (!aJour || !calmeIci()) return; aJour = false; try { sessionStorage.setItem('su-maj', '1'); } catch { } location.reload(); };
  const ouverture = () => { if (document.hidden || Date.now() - vu < 15000) return; vu = Date.now(); reg?.update().catch(() => { }); rafraichir(); };
  if ('serviceWorker' in navigator) { const ancien = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (!ancien) return; aJour = true; appliquer(); }); navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => { reg = r; r.update().catch(() => { }); }).catch(() => { }); }
  setInterval(appliquer, 1500); document.addEventListener('visibilitychange', ouverture); addEventListener('pageshow', ouverture); addEventListener('online', () => { vu = 0; ouverture(); }); ouverture();
  try { if (sessionStorage.getItem('su-maj')) { sessionStorage.removeItem('su-maj'); message('Speak Up est à jour'); } } catch { }
}
if (ouvert && log.length) sit = SITUATIONS.find(s => s.id === logSit) || sit;
accueil(); dessinerCarnet(); quiParle();
const garde = window.claude?.hot;
function demarrer(d) { if (d?.reponse) $('reponse').value = d.reponse; if (d?.appel && ouvert && log.length) { montrer('appel'); image2D('appel'); reprendreActu(); $('lieu').textContent = sit.fr; $('mission').textContent = sit.mission; dessinerFil(); statut('La page a été mise à jour. Ton appel continue.'); } (window.requestIdleCallback || setTimeout)(() => trois(), { timeout: 800 }); }
garde?.snapshot?.(() => ({ reponse: $('reponse').value, appel: vue === 'appel' }));
if (garde?.ready) garde.ready(demarrer); else demarrer(garde?.data);
