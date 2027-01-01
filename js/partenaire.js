// Version sans IA (GitHub) : dialogues écrits à l'avance, voix et micro du navigateur. Ne prétend jamais corriger ni juger.
import { SITUATIONS } from './donnees.js';
import { PAQUETS } from './paquets.js';
import { DIALOGUES, FIN } from './dialogues.js';
import { DEBATS, FLOU } from './plateau.js';
import { VOIX, SONS } from './voix.js';

SITUATIONS.forEach(s => { s.mission = s.mission.replace("L'IA", 'Ton amie'); });
const mots = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’‘]/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean);
const BYE = ['Goodbye! Talk to you soon.', 'Au revoir ! À bientôt.'];
const fin = s => FIN[s.k], estFin = (s, t) => t === fin(s)[0] || t === BYE[0];
const replique = (s, t) => DIALOGUES[s.id].find(l => l[0] === t);
/* Débat télé : chaque réplique porte sa place « sujet.étape » dans m.k ; étape q = question, 0 ou 1 = réaction au camp choisi. */
const camp = (c, t) => { const l = mots(t); return c[0].filter(k => l.includes(k)).length * 3 + new Set(mots(c[1]).filter(m => m.length > 3 && l.includes(m))).size; };
const ouvrirSujet = i => { const [qui, en, fr] = DEBATS[i].q; return { reply: en, tr: fr, qui, k: i + '.q', s: i, fix: null }; };
function debat(log, choix) {
  if (choix != null) return ouvrirSujet(choix); const der = log.findLast(m => m.role === 'ai' && m.k), moi = log.at(-1); if (!der) return ouvrirSujet(0);
  if (der.k === 'fin') return { reply: BYE[0], tr: BYE[1], qui: 'Casey', k: 'fin', s: der.s, fix: null };
  const [i, e] = der.k.split('.'), D = DEBATS[+i], r = reponsesTele(der), m = new Set(mots(moi?.text || '')), c = r.map(x => [mots(x[0]).filter(y => m.has(y)).length, x]).sort((a, b) => b[0] - a[0])[0]?.[1], fix = moi?.role === 'me' && c ? { better: c[0], why_fr: c[1] } : null;
  if (e === 'q' || e === 'flou') { const [a, b] = D.camps.map(x => camp(x, moi?.text || '')); if (a === b && e === 'q') return { reply: FLOU[0], tr: FLOU[1], qui: der.qui, k: i + '.flou', s: +i, fix }; const [qui, en, fr] = D.r[b > a ? 1 : 0]; return { reply: en, tr: fr, qui, k: `${i}.${b > a ? 1 : 0}`, s: +i, fix }; }
  if (DEBATS[+i + 1]) return { ...ouvrirSujet(+i + 1), fix }; return { reply: FIN.Direct[0], tr: FIN.Direct[1], qui: 'Casey', k: 'fin', s: +i, fix };
}
const reponsesTele = m => { if (m.k === 'fin') return [['Thank you, it was a great debate.', 'Merci, c’était un super débat.'], ['See you next time!', 'À la prochaine !']]; const [i, e] = (m.k || '0.q').split('.'), D = DEBATS[+i]; return e === 'q' || e === 'flou' ? D.camps.map(c => [c[1], c[2]]) : D.r[+e][3]; };
const reponsesDe = (s, m) => s.id === 'tv' ? reponsesTele(m) : reponses(s, m.text);
const reponses = (s, t) => estFin(s, t) ? [['Thank you. Goodbye!', 'Merci. Au revoir !'], ['It was nice talking to you.', 'C’était sympa de discuter avec vous.']] : replique(s, t)?.[2] || [];
export const fini = (s, log) => s.id === 'tv' ? log.findLast(m => m.role === 'ai')?.k === 'fin' : estFin(s, log.findLast(m => m.role === 'ai')?.text);

export function suite(s, log, choix) {
  if (s.id === 'tv') return debat(log, choix);
  const dites = log.filter(m => m.role === 'ai'), L = DIALOGUES[s.id], n = dites.length, der = log.at(-1);
  const r = n < L.length ? L[n] : n === L.length ? fin(s) : BYE; let fix = null;
  if (der?.role === 'me' && dites.length) {                       // la réponse d'exemple la plus proche de la sienne
    const moi = new Set(mots(der.text)), c = reponses(s, dites.at(-1).text).map(x => [mots(x[0]).filter(m => moi.has(m)).length, x]).sort((a, b) => b[0] - a[0])[0]?.[1];
    if (c) fix = { better: c[0], why_fr: c[1] };
  }
  return { reply: r[0], fix };
}
export const traduire = (s, m) => { const t = m.text; return m.tr || tradDe(s, t); };
const tradDe = (s, t) => replique(s, t)?.[1] || (t === fin(s)[0] ? fin(s)[1] : t === BYE[0] ? BYE[1] : 'Je n’ai pas la traduction de cette phrase.');
export const idees = (s, m) => reponsesDe(s, m).map(([en, fr]) => ({ en, fr }));

/* « Je ne sais pas le dire » : cherche les phrases les plus proches parmi celles du site. */
const VIDES = new Set('je tu il elle on nous vous ils le la les un une des de du d l a au aux et ou est c ce ca que qu qui ne pas n s se me m te t mon ma mes ton ta tes votre vos pour en y dans sur avec suis ai as avez plait'.split(' '));
export function chercher(fr, carnet = []) {
  const q = [...new Set(mots(fr).filter(m => !VIDES.has(m)))]; if (!q.length) return []; const vus = new Set(), proche = (a, b) => a === b || a.length > 4 && b.length > 4 && a.slice(0, 5) === b.slice(0, 5);
  return [...carnet.map(c => [c.en, c.fr || '']), ...Object.values(PAQUETS).flat(), ...Object.values(DIALOGUES).flat().flatMap(l => l[2])]
    .filter(([en]) => !vus.has(en) && vus.add(en)).map(([en, f]) => { const m = mots(f); return { en, fr: f, n: q.filter(x => m.some(y => proche(x, y))).length / q.length }; }).filter(x => x.n >= .34).sort((a, b) => b.n - a.n).slice(0, 3);
}

/* Bilan : seulement des faits comptés, puis des conseils fixes liés à ces faits. */
export function bilan(s, log) {
  const dit = log.filter(m => m.role === 'me').map(m => m.text), t = dit.map(x => x.trim().split(/\s+/).length), total = t.reduce((a, b) => a + b, 0), moy = total / dit.length, tout = ' ' + dit.map(x => mots(x).join(' ')).join(' ') + ' ', long = dit[t.indexOf(Math.max(...t))];
  const good = [`Tu as dit ${total} mots en anglais, environ ${Math.round(moy)} par réponse.`, `Ta réponse la plus longue : « ${long} »`], work = [];
  if (moy < 6) work.push('Tes réponses sont courtes. Ajoute une deuxième phrase à chaque fois, même très simple.');
  if (!/ (because|so|but) /.test(tout)) work.push('Relie tes idées avec « because », « so » ou « but ».');
  if (!/ (what|when|where|how|why|who|could|can|do|does|is there) /.test(tout)) work.push('Pose toi aussi une question, comme dans une vraie conversation.');
  if (work.length < 2) work.push('Refais cet appel sans regarder les idées, avec d’autres réponses.');
  const vues = log.filter(m => m.role === 'ai').flatMap(m => reponsesDe(s, m)), ex = []; for (const [en, fr] of vues) if (ex.length < 5 && !dit.some(d => mots(d).join(' ') === mots(en).join(' ')) && !ex.some(e => e.en === en)) ex.push({ en, fr });
  return { good, work: work.slice(0, 2), expressions: ex };
}
// Une phrase par ligne : « anglais = français ».
export const lirePaquet = t => String(t).split('\n').map(l => l.split(/\s+=\s*|\s*=\s+/)).map(([en, ...f]) => [en.trim().slice(0, 160), f.join(' = ').trim().slice(0, 200)]).filter(l => /[a-z]/i.test(l[0])).slice(0, 30);

/* ---------- voix du téléphone ou de l'ordinateur ---------- */
const S = window.speechSynthesis;
const choisirVoix = () => { const v = S.getVoices().filter(v => /^en/i.test(v.lang)), note = x => (/en.GB/i.test(x.lang) ? 4 : /en.US/i.test(x.lang) ? 2 : 0) + (/premium|enhanced|natural|neural|siri/i.test(x.name) ? 9 : /google/i.test(x.name) ? 3 : 0) + (x.default ? 1 : 0); v.sort((a, b) => note(b) - note(a)); return v[0]; };
let ecouteurs = [], tour = 0, garde = [], finir = null;
const etatVoix = state => ecouteurs.forEach(f => f({ state }));
/* Voix naturelles : fabriquées à l'avance avec Kokoro (voix/fabriquer.py). Un seul lecteur, débloqué au premier geste (règle de l'iPhone). */
const lecteur = window.Audio ? new Audio() : null, paquets = {}; let adresse = null;
const paquet = v => paquets[v] ||= fetch(`audio/${v}.bin`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).catch(e => { delete paquets[v]; throw e; });
export const preparer = qui => { for (const v of new Set([VOIX[qui] || VOIX.modele, VOIX.modele, ...(qui === 'tv' ? [VOIX.Alex, VOIX.Casey] : [])])) paquet(v).catch(() => { }); };
let synthese = null; export const brancherVoix = f => { synthese = f; };   // voix fabriquées à la demande, quand l'IA est activée
function jouer(blob, t, rate, moi) {
  if (adresse) URL.revokeObjectURL(adresse); lecteur.title = t; lecteur.src = adresse = URL.createObjectURL(blob); lecteur.preservesPitch = true; lecteur.playbackRate = rate;
  return new Promise(ok => { finir = () => ok('coupee'); lecteur.onplaying = () => { if (moi === tour) etatVoix('speaking'); }; lecteur.onended = () => ok('dite'); lecteur.onerror = () => ok('absente'); lecteur.play().catch(() => ok(moi === tour ? 'absente' : 'coupee')); });
}
async function fabriquee(t, qui, rate, moi) {
  if (!synthese || !lecteur) return 'absente'; const l = await synthese(t, qui); if (moi !== tour) return 'coupee'; if (!l) return 'absente';
  for (const [i, b] of l.entries()) { const r = await jouer(b, t, rate, moi); if (r !== 'dite') return i && r === 'absente' ? 'dite' : r; if (moi !== tour) return 'coupee'; } return 'dite';
}
async function humaine(t, qui, rate, moi) {
  const v = [VOIX[qui], VOIX.modele].find(v => v && SONS[v]?.[t]); if (!v || !lecteur) return 'absente';
  let o; try { o = await paquet(v); } catch { return 'absente'; } if (moi !== tour) return 'coupee'; const [d, n] = SONS[v][t];
  return jouer(new Blob([o.slice(d, d + n)], { type: 'audio/mpeg' }), t, rate, moi);
}
// Voix de l'appareil, seulement pour les phrases que l'application ne connaît pas (celles que tu ajoutes).
const appareil = (t, rate, moi) => S && window.SpeechSynthesisUtterance ? new Promise(ok => { const v = choisirVoix(), u = new SpeechSynthesisUtterance(t); finir = () => ok('coupee'); u.lang = v?.lang || 'en-GB'; if (v) u.voice = v; u.rate = rate * .95; u.onstart = () => { if (moi === tour) etatVoix('speaking'); }; u.onend = () => ok('dite'); u.onerror = () => ok(moi === tour ? 'dite' : 'coupee'); garde = [u]; S.speak(u); }) : 'dite';
const silence = () => { finir?.(); finir = null; try { lecteur?.pause(); } catch { } if (S?.speaking || S?.pending) S.cancel(); };
export const tts = lecteur || S ? {
  onState(f) { ecouteurs.push(f); },
  async speak(t, { rate = 1, qui } = {}) {                      // se termine quand tout est dit
    const moi = ++tour; silence();
    for (const x of Array.isArray(t) ? t.map(x => x.text) : [t]) { let r = await humaine(x, qui, rate, moi); if (r === 'absente' && moi === tour) r = await fabriquee(x, qui, rate, moi); if (r === 'absente' && moi === tour) r = await appareil(x, rate, moi); if (moi !== tour || r === 'coupee') throw { code: 'stopped' }; }
    etatVoix('idle');
  },
  async stop() { tour++; silence(); etatVoix('idle'); }
} : null;
const MUET = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
if (tts) { S?.getVoices(); addEventListener('click', () => { if (lecteur && lecteur.paused && !adresse) { lecteur.src = MUET; lecteur.play().catch(() => { }); } if (!S || S.speaking || S.pending) return; const u = new SpeechSynthesisUtterance(' '); u.volume = 0; S.speak(u); }, { once: true, capture: true }); }

/* ---------- micro : reconnaissance vocale du navigateur ---------- */
const R = window.SpeechRecognition || window.webkitSpeechRecognition;
let P = () => { }, F = () => { }, E = () => { }, ses = null;
const DUR = { 'not-allowed': 'not_granted', 'service-not-allowed': 'unavailable', 'language-not-supported': 'unavailable' };
const joindre = (a, b) => a && b.toLowerCase().startsWith(a.toLowerCase()) ? b : (a + ' ' + b).trim();   // Android répète parfois tout depuis le début
/* Une écoute = autant de reconnaissances qu'il faut. Le navigateur coupe de lui-même après quelques secondes de silence (ou juste après une voix, sur iPhone) : on relance sans rien perdre, jusqu'à stop(). */
export const dictation = R ? {
  onPartial(f) { P = f; }, onFinal(f) { F = f; }, onState(f) { E = f; },
  async start({ language }) {
    if (ses) throw { code: 'rate_limited' }; const s = ses = { base: '', texte: '', t0: Date.now(), rates: 0 };
    s.fermer = raison => { if (s.clos) return; s.clos = true; clearTimeout(s.garde); clearTimeout(s.relance); ses = null; F({ text: s.texte }); E({ state: 'idle', reason: raison }); };
    const fin = (err, duree) => {
      s.actif = false; s.base = s.texte; if (s.clos) return; if (s.voulu) return s.fermer('stopped'); if (DUR[err]) return s.fermer(s.vu ? 'ended' : DUR[err]);
      s.rates = duree < 1500 ? s.rates + 1 : 0; if (s.rates > 4) return s.fermer(err === 'network' ? 'network' : err === 'audio-capture' ? 'unavailable' : 'ended');
      if (Date.now() - s.t0 > (s.texte ? 600000 : 60000)) return s.fermer('ended'); s.relance = setTimeout(lancer, [120, 300, 600, 1000, 1500][s.rates]);
    };
    const lancer = () => {
      const r = s.r = new R(), t1 = Date.now(), id = s.n = (s.n || 0) + 1; let err = '', clos = false, memo = ''; r.lang = language; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
      const finir = () => { if (clos) return; clos = true; fin(err, Date.now() - t1); };
      r.onstart = () => { if (!s.voulu && !s.vu) { s.vu = true; E({ state: 'listening' }); } };
      r.onresult = e => { if (s.clos || clos) return; // Pas sûr de lui, Chrome remplace parfois une phrase entendue par du vide : on garde ce qu'il avait écrit.
        const l = [...e.results].map(x => x[0].transcript.trim()), vif = l.filter((t, i) => !e.results[i].isFinal).join(' ').trim(); if (vif) memo = vif;
        const n = l.length - 1; s.sauves ||= {}; [...e.results].forEach((x, i) => { if (x.isFinal && !l[i]) { const c = id + ':' + i; if (!(c in s.sauves)) { s.sauves[c] = memo; memo = ''; } l[i] = s.sauves[c]; } }); if (e.results[n]?.isFinal) memo = '';
        s.texte = joindre(s.base, l.reduce((a, t) => joindre(a, t), '').replace(/\s+/g, ' ')); P({ text: s.texte }); };
      r.onerror = e => { err = e.error; }; r.onend = finir; s.actif = true; try { r.start(); } catch { finir(); }
    };
    E({ state: 'starting' }); lancer();
  },
  async stop() { const s = ses; if (!s || s.voulu) return; s.voulu = true; E({ state: 'finishing' }); if (!s.actif) { s.fermer('stopped'); return; } try { s.r.stop(); } catch { } s.garde = setTimeout(() => { try { s.r.abort(); } catch { } s.fermer('stopped'); }, 1800); }
} : null;
document.addEventListener('visibilitychange', () => { if (document.hidden) { dictation?.stop(); tts?.stop(); } });
