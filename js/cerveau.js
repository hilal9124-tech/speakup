// Version GitHub avec une vraie IA : Groq écoute (Whisper), réfléchit (GPT-OSS) et parle (Orpheus). Sa clé reste dans ce navigateur, jamais dans le dépôt ni dans la sauvegarde.
import { tts as voixLocale, brancherVoix, preparer as prechauffer } from './partenaire.js';
const API = 'https://api.groq.com/openai/v1/', CLE = 'speakup.groq';   // hors des clés « su. » : le fichier de sauvegarde ne l'emporte pas
export const cle = () => { try { return localStorage.getItem(CLE) || ''; } catch { return ''; } };
export const poserCle = c => { try { c ? localStorage.setItem(CLE, c) : localStorage.removeItem(CLE); return true; } catch { return false; } };
const attendre = ms => new Promise(r => setTimeout(r, ms));
async function appel(chemin, corps, { signal, c = cle(), delai = 25000 } = {}) {
  const a = new AbortController(), t = setTimeout(() => a.abort(), delai), stop = () => a.abort(); signal?.addEventListener('abort', stop); if (signal?.aborted) a.abort();
  const form = corps instanceof FormData;
  try {
    const r = await fetch(API + chemin, { method: corps ? 'POST' : 'GET', signal: a.signal, headers: { authorization: 'Bearer ' + c, ...(corps && !form ? { 'content-type': 'application/json' } : {}) }, body: form ? corps : corps && JSON.stringify(corps) });
    if (r.ok) return r; const d = await r.json().catch(() => null), m = String(d?.error?.message || '');
    throw { code: r.status === 401 ? 'cle' : /terms/i.test(m + d?.error?.code) ? 'conditions' : r.status === 429 || r.status === 413 ? 'limite' : r.status >= 500 ? 'panne' : 'refus', message: m };
  } catch (e) { if (e?.code && typeof e.code === 'string') throw e; throw { code: signal?.aborted ? 'cancelled' : 'network' }; } finally { clearTimeout(t); signal?.removeEventListener('abort', stop); }
}
// Chaque modèle a sa propre limite gratuite : le suivant prend le relais.
const pleins = {}; async function relais(modeles, f) {
  let err; const libres = modeles.filter(m => !(pleins[m] > Date.now()));
  for (const m of libres.length ? libres : modeles) for (let i = 0; i < 2; i++) { try { return await f(m); } catch (e) { err = e; if (e?.code === 'limite') pleins[m] = Date.now() + 30000; if (['cle', 'cancelled'].includes(e?.code)) throw e; if (!['network', 'panne', 'invalid_json'].includes(e?.code)) break; if (i) break; await attendre(500); } }
  throw err;
}

/* ---------- réfléchir ---------- */
const MODELES = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'];
const messages = q => Array.isArray(q) ? q : [{ role: 'user', content: q }];
const demander = (m, q, o) => appel('chat/completions', { model: m, messages: messages(q), temperature: .8, reasoning_effort: 'low', include_reasoning: false, max_completion_tokens: 1200 }, o).then(r => r.json()).then(d => d.choices?.[0]?.message?.content || '');
function lireJson(t) { const s = String(t).replace(/```(?:json)?/g, ''), i = s.search(/[{[]/); if (i >= 0) { const f = s.lastIndexOf(s[i] === '{' ? '}' : ']'); try { return JSON.parse(s.slice(i, f + 1)); } catch { } } throw { code: 'invalid_json' }; }
export const sample = Object.assign(async (q, o = {}) => ({ text: await relais(MODELES, m => demander(m, q, o)) }), {
  json: (q, o = {}) => relais(MODELES, async m => lireJson(await demander(m, q, o))), limits: async () => ({ webSearch: false })
});

/* ---------- parler : voix fabriquées à l'avance quand la phrase existe, sinon Orpheus, sinon la voix du téléphone ---------- */
const TIMBRE = { Alex: 'troy', Casey: 'hannah', cafe: 'diana', travel: 'daniel', meeting: 'austin', sales: 'troy', nego: 'daniel', complaint: 'troy', phone: 'autumn', present: 'austin', interview: 'diana', smalltalk: 'autumn' };
export const couper200 = t => { const l = []; let c = ''; for (const p of String(t).match(/[^.!?]+[.!?]*["”’)]*\s*|[.!?]+/g) || [t]) for (const x of p.length > 195 ? p.match(/.{1,190}(?:\s|$)|.{1,190}/g) : [p]) { if ((c + x).trim().length > 195) { l.push(c.trim()); c = ''; } c += x; } if (c.trim()) l.push(c.trim()); return l; };
let muetJusque = 0; export const voix = { souci: '' };
export const dicter = (t, qui, o) => appel('audio/speech', { model: 'canopylabs/orpheus-v1-english', input: t, voice: TIMBRE[qui] || 'hannah', response_format: 'wav' }, { delai: 12000, ...o }).then(r => r.blob());
brancherVoix(async (t, qui) => {
  if (Date.now() < muetJusque) return null;
  try { const l = await Promise.all(couper200(t).map(x => dicter(x, qui))); voix.souci = ''; return l; } catch (e) { voix.souci = e?.code || 'panne'; muetJusque = Date.now() + (e?.code === 'conditions' ? 6e5 : 6e4); return null; }
});
export const tts = voixLocale, preparer = prechauffer;

/* ---------- écouter : le micro reste ouvert toute la discussion, on n'enregistre que ton tour ---------- */
const AC = window.AudioContext || window.webkitAudioContext, peut = !!(AC && navigator.mediaDevices?.getUserMedia);
let ctx = null, flux = null, source = null, capteur = null, P = () => { }, F = () => { }, E = () => { }, parole = () => { }, s = null, bruit = .004, repos, derniere = 0;
const reveil = () => { if (!AC) return; ctx ||= new AC(); if (ctx.state !== 'running') ctx.resume().catch(() => { }); };
for (const g of ['click', 'touchend', 'keydown']) addEventListener(g, reveil, { capture: true, passive: true });
const CODE = 'registerProcessor("oreille",class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(2048);this.n=0}process(e){const c=e[0][0];if(c){for(let i=0;i<c.length;i++){this.b[this.n++]=c[i];if(this.n===2048){this.port.postMessage(this.b.slice());this.n=0}}}return true}})';
async function monterCapteur() {
  if (capteur) return; const muet = ctx.createGain(); muet.gain.value = 0; muet.connect(ctx.destination);
  try { const u = URL.createObjectURL(new Blob([CODE], { type: 'text/javascript' })); await ctx.audioWorklet.addModule(u); URL.revokeObjectURL(u); capteur = new AudioWorkletNode(ctx, 'oreille'); capteur.port.onmessage = e => entendre(e.data); }
  catch { capteur = ctx.createScriptProcessor(2048, 1, 1); capteur.onaudioprocess = e => entendre(new Float32Array(e.inputBuffer.getChannelData(0))); }
  capteur.connect(muet);
}
const vivant = () => flux?.getAudioTracks().some(t => t.readyState === 'live');
function fermerFlux() { clearTimeout(repos); try { source?.disconnect(); } catch { } source = null; flux?.getTracks().forEach(t => t.stop()); flux = null; try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch { } }
async function ouvrir() {
  clearTimeout(repos); reveil(); try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch { }
  if (!vivant()) { fermerFlux(); try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch { } flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
  for (let i = 0; ctx.state !== 'running' && i < 20; i++) { ctx.resume().catch(() => { }); await attendre(50); }
  await monterCapteur(); if (!source) { source = ctx.createMediaStreamSource(flux); source.connect(capteur); }
}
function entendre(b) {
  derniere = Date.now(); let e = 0; for (const x of b) e += x * x; const r = Math.sqrt(e / b.length), ms = b.length / ctx.sampleRate * 1000;
  if (!s || s.etat !== 'ecoute') return; if (r > 0) s.son = Date.now();
  const voise = r > (s.parle ? Math.max(.005, bruit * 2, s.fort * .12) : Math.max(.008, bruit * 3)); bruit = r < bruit ? bruit * .8 + r * .2 : Math.min(.03, bruit * (voise ? 1.0005 : 1.01));
  s.blocs.push(b); if (voise) { s.voix += ms; s.calme = 0; s.fort = s.fort * .9 + r * .1; } else { s.calme += ms; if (!s.parle) s.voix = Math.max(0, s.voix - ms); }
  if (!s.parle) { if (s.voix > 170) { s.parle = true; parole(); } else { while (s.blocs.length * ms > 700) s.blocs.shift(); return; } }
  if (s.blocs.length * ms > 90000 || s.auto && s.calme > s.pause) envoyer();
}
function wav(blocs, hz) {                                         // mono 16 kHz : léger à envoyer, même sur le téléphone
  const n = blocs.reduce((a, b) => a + b.length, 0), x = new Float32Array(n); let o = 0; for (const b of blocs) { x.set(b, o); o += b.length; }
  const k = hz / 16000, m = Math.floor(n / k), v = new DataView(new ArrayBuffer(44 + m * 2)), t = (p, c) => [...c].forEach((l, i) => v.setUint8(p + i, l.charCodeAt(0)));
  t(0, 'RIFF'); v.setUint32(4, 36 + m * 2, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, m * 2, true);
  for (let i = 0; i < m; i++) { const a = Math.floor(i * k), z = Math.max(a + 1, Math.floor((i + 1) * k)); let y = 0; for (let j = a; j < z; j++) y += x[j] || 0; v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, y / (z - a))) * 32767, true); }
  return new Blob([v], { type: 'audio/wav' });
}
const FANTOMES = /^(you|bye|thank you|thanks|thank you for watching|thanks for watching|okay|uh|um)$/i;   // ce que Whisper invente sur du silence
async function transcrire(blob, indice, duree) {
  const d = await relais(['whisper-large-v3-turbo', 'whisper-large-v3'], m => { const f = new FormData(); f.append('file', blob, 'tour.wav'); f.append('model', m); f.append('language', 'en'); f.append('response_format', 'verbose_json'); f.append('temperature', '0'); if (indice) f.append('prompt', indice.slice(-500)); return appel('audio/transcriptions', f).then(r => r.json()); });
  const t = (d.segments?.length ? d.segments.filter(x => !(x.no_speech_prob > .6 && x.avg_logprob < -.7)).map(x => x.text).join(' ') : d.text || '').replace(/\s+/g, ' ').trim(); return duree < 700 && FANTOMES.test(t.replace(/[.!,]/g, '')) && !/^(okay|bye|thank)/i.test(t) ? '' : t;
}
function finir(texte, raison) { clearInterval(s?.garde); s = null; clearTimeout(repos); repos = setTimeout(fermerFlux, 90000); if (texte) F({ text: texte }); E({ state: 'idle', reason: raison }); }
async function envoyer() {
  const moi = s; if (!moi || moi.etat !== 'ecoute') return; if (!moi.parle) { finir('', 'stopped'); return; }
  moi.etat = 'envoi'; E({ state: 'finishing' }); const son = wav(moi.blocs, ctx.sampleRate), d = moi.voix;
  try {
    const t = await transcrire(son, moi.indice, d); if (s !== moi) return; if (t || !moi.auto) return finir(t, 'stopped');
    Object.assign(moi, neuf(), { etat: 'ecoute' }); E({ state: 'listening' });   // un bruit, pas une phrase : on continue d'écouter
  } catch (e) { if (s === moi) finir('', e?.code || 'panne'); }
}
const neuf = () => ({ blocs: [], voix: 0, calme: 0, fort: 0, parle: false, son: Date.now() });
export const dictation = peut ? {
  continu: true, onPartial(f) { P = f; }, onFinal(f) { F = f; }, onState(f) { E = f; }, onParole(f) { parole = f; },
  async start({ auto = true, pause = 2000, indice = '' } = {}) {
    if (s) return; vouluOuvert = true; const moi = s = { ...neuf(), etat: 'ouvre', auto, pause, indice }; E({ state: 'starting' });
    try { await ouvrir(); } catch (e) { if (s === moi) finir('', e?.name === 'NotAllowedError' ? 'not_granted' : 'unavailable'); else if (!s) fermerFlux(); return; }
    if (s !== moi) { if (!s && !vouluOuvert) fermerFlux(); return; } await attendre(120); if (s !== moi) return; Object.assign(moi, neuf(), { etat: 'ecoute' }); derniere = Date.now(); E({ state: 'listening' });
    // Un appel, un casque ou l'iPhone peuvent couper le son en douce : si plus rien n'arrive, on rouvre le micro.
    let essais = 0; moi.garde = setInterval(async () => {
      if (s !== moi) return clearInterval(moi.garde); if (moi.etat !== 'ecoute' || moi.rouvre || vivant() && ctx.state === 'running' && Date.now() - derniere < 1500 && Date.now() - moi.son < 4000) return;
      if (++essais > 4) { finir('', 'unavailable'); fermerFlux(); return; } moi.rouvre = true; fermerFlux(); try { await ouvrir(); } catch { } derniere = moi.son = Date.now(); moi.rouvre = false;
    }, 500);
  },
  async stop() { if (s?.etat === 'ouvre') finir('', 'stopped'); else await envoyer(); },
  async annuler() { if (s) finir('', 'stopped'); },
  liberer() { vouluOuvert = false; if (s) finir('', 'stopped'); fermerFlux(); }
} : null;
let vouluOuvert = true;
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (s) finir('', 'hidden'); fermerFlux(); } else reveil(); });
addEventListener('pagehide', fermerFlux);

/* ---------- essai de la clé ---------- */
export async function essayer(c) {
  await appel('models', null, { c }); let voixOk = true, souci = ''; const r = await appel('chat/completions', { model: MODELES[0], messages: [{ role: 'user', content: 'Say hi.' }], reasoning_effort: 'low', include_reasoning: false, max_completion_tokens: 200 }, { c }); await r.json();
  try { await dicter('Hi! Ready to talk?', 'Casey', { c }); } catch (e) { voixOk = false; souci = e?.code; } return { voixOk, souci };
}
