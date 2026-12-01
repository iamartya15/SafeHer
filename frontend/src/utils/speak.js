/**
 * Voice replies for the SafeHer AI agent: speak a model reply aloud
 * with the browser's built-in speech synthesis, made to sound like
 * talking rather than reading:
 *  - the reply is split into sentences and each sentence is spoken
 *    as its own utterance with a short natural pause between them
 *    (one long utterance is what sounds like flat reading);
 *  - only the first couple of sentences are spoken — the full text
 *    stays on screen in the chat, the voice gives the gist, like a
 *    person answering, not a screen reader;
 *  - pitch and rate drift very slightly from sentence to sentence
 *    so the delivery is not monotone;
 *  - helpline numbers are spaced out digit by digit ("1 1 2") so
 *    the engine says them the way a person would, and links are
 *    never read aloud.
 * speak() resolves when the whole chain ends (or errors, or the
 * engine never fires events — a backstop timer keeps callers from
 * hanging). stopSpeaking() cancels the chain as well as the engine.
 */

const stripForSpeech = (text) =>
  String(text || '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{2190}-\u{21FF}]/gu, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/^\s*[-•*]\s+/gm, '')
    .replace(/^\s*\d+[.)]\s+/gm, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[()]/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();

const HELPLINES = ['1091', '1098', '1930', '1090', '112', '181', '100', '101', '102', '108', '1078'];
const spaceDigits = (text) => {
  let out = text;
  for (const n of HELPLINES) {
    out = out.replace(new RegExp(`(?<!\\d)${n}(?!\\d)`, 'g'), n.split('').join(' '));
  }
  // 10-digit phone numbers are read digit by digit too.
  out = out.replace(/(?<!\d)(\d{5})\s?(\d{5})(?!\d)/g, (m, a, b) => `${a} ${b}`.split('').join(' ').replace(/  +/g, ' '));
  return out;
};

/** Split into speakable chunks: whole sentences, tiny fragments
 * merged into their neighbour, and a very long sentence broken at
 * its commas so no single utterance drags on like reading. */
export function speechChunks(text, full = false) {
  const clean = spaceDigits(stripForSpeech(text));
  if (!clean) return [];
  const numbered = clean
    .replace(/([.!?।:])\s*\d{1,2}[.)]\s+/g, '$1 ')
    .replace(/\s\d{1,2}[.)]\s+(?=[A-Z])/g, '. ')
    .replace(/^\d{1,2}[.)]\s+/, '');
  const raw = numbered.match(/[^.!?।]+[.!?।]*/g) || [numbered];
  const sentences = [];
  for (const part of raw) {
    const s = part.trim();
    if (!s) continue;
    if (sentences.length && s.length < 14) sentences[sentences.length - 1] += ` ${s}`;
    else sentences.push(s);
  }
  // A short greeting fragment ("Namaste!") joins the next sentence
  // instead of standing alone as its own chunk.
  if (sentences.length > 1 && sentences[0].length < 14) {
    sentences[1] = `${sentences[0]} ${sentences[1]}`;
    sentences.shift();
  }
  const chunks = [];
  for (const s of sentences) {
    if (s.length <= 170) { chunks.push(s); continue; }
    let buf = '';
    for (const clause of s.split(/,\s*/)) {
      if (buf && buf.length + clause.length > 150) { chunks.push(buf.trim()); buf = clause; }
      else buf = buf ? `${buf}, ${clause}` : clause;
    }
    if (buf.trim()) chunks.push(buf.trim());
  }
  // Speak the gist: first two chunks (a person answers briefly; the
  // full reply remains readable in the chat). In full mode (the
  // user explicitly asked to be told / explained something), speak
  // the whole answer: up to 16 chunks / ~1700 chars.
  const maxChunks = full ? 20 : 2;
  const maxChars = full ? 2100 : 260;
  const picked = [];
  let total = 0;
  for (const c of chunks) {
    picked.push(c);
    total += c.length;
    if (picked.length >= maxChunks || total >= maxChars) break;
  }
  return picked;
}

/**
 * Should the agent answer this utterance out loud? Owner rule
 * (2 Dec 2026): commands are obeyed silently — the voice speaks
 * only when the user is actually asking something, or explicitly
 * asks to be told ("batao", "bolo", "tell me"). Question words in
 * Hinglish or English, a question mark, or a tell-me phrase all
 * count as asking.
 */
const TELL_RE = /(batao|bata do|batado|bolo|bol do|sunao|suna do|samjhao|samjha do|jawab do|बताओ|बोलो|सुनाओ|समझाओ|tell me|\bspeak\b|\bsay it\b)/i;
const QUESTION_RE = /(\?|क्या|कैसे|कहाँ|कहां|कब|क्यों|क्यूँ|कौन|कितना|कितने|कितनी|\bkya\b|\bkaise\b|\bkahan\b|\bkaha\b|\bkab\b|\bkyun\b|\bkyu\b|\bkaun\b|\bkitna\b|\bkitne\b|\bwhat\b|\bhow\b|\bwhere\b|\bwhen\b|\bwhy\b|\bwho\b|\bwhich\b|\bwhose\b|\bcan you\b|\bcould you\b|\bdo you\b|\bis there\b|\bare there\b)/i;

export function shouldSpeakFor(text) {
  const s = String(text || '');
  if (!s) return false;
  return TELL_RE.test(s) || QUESTION_RE.test(s);
}

const FULL_RE = /(batao|bata do|batado|bolo|bol do|sunao|suna do|samjhao|samjha do|tell me|explain|a to z|poora|pura|detail|बताओ|बोलो|सुनाओ|समझाओ)/i;

/**
 * How much the agent should say out loud for this utterance:
 * 'silent' for commands (obey quietly), 'gist' for questions
 * (the first sentences), 'full' when the user explicitly asks to
 * be told or explained something (batao / samjhao / explain /
 * tell me) — then the whole answer is spoken.
 */
const HINGLISH_RE = /\b(kya|hai|hain|karo|kar|batao|bolo|sunao|samjhao|neeche|niche|upar|mera|meri|mujhe|kaise|kahan|kaha|kab|kyun|kyu|kaun|chahiye|jao|jaao|raha|rahi|hota|hoti|wala|wali|matlab|theek|accha|bahut|thoda|kuch|koi|nahi|nahin|bhai|yaar|abhi|phir|lekin|aur|bhi|se|me|mein|ka|ki|ke|ko|ne)\b/i;

/**
 * The language of one spoken utterance, so the agent answers in
 * the language it was just spoken to: Devanagari script is Hindi,
 * Roman script full of Hinglish words is Hindi too, anything else
 * is English. Returns 'hi' or 'en'.
 */
export function detectUtteranceLang(text) {
  const s = String(text || '');
  if (/[\u0900-\u097F]/.test(s)) return 'hi';
  if (HINGLISH_RE.test(s)) return 'hi';
  return 'en';
}

export function speakModeFor(text) {
  if (!shouldSpeakFor(text)) return 'silent';
  return FULL_RE.test(String(text || '')) ? 'full' : 'gist';
}

const synth = () => (typeof window !== 'undefined' ? window.speechSynthesis : null);

/**
 * Natural voice selection: the default system voice often sounds
 * robotic, while the Google voices shipped on Android/Chrome sound
 * human. Warm the voice list up early (it loads asynchronously)
 * and score candidates: Google first, then "natural/neural" named
 * voices, exact-locale matches, and female voices as a soft
 * preference for the SafeHer assistant.
 */
let voicesCache = [];
const loadVoices = () => {
  try {
    const s = synth();
    if (s && typeof s.getVoices === 'function') voicesCache = s.getVoices() || [];
  } catch { /* noop */ }
};
if (typeof window !== 'undefined' && window.speechSynthesis) {
  loadVoices();
  try {
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    } else {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  } catch { /* noop */ }
}

export function pickVoice(lang) {
  try {
    if (!voicesCache.length) loadVoices();
    const prefix = lang === 'hi' ? 'hi' : 'en';
    const exact = lang === 'hi' ? 'hi-in' : 'en-in';
    const matching = (voicesCache || []).filter((v) => (v.lang || '').toLowerCase().startsWith(prefix));
    if (!matching.length) return null;
    const score = (v) => {
      const name = (v.name || '').toLowerCase();
      let s = 0;
      if (name.includes('google')) s += 5;
      if (name.includes('natural') || name.includes('neural')) s += 4;
      if ((v.lang || '').toLowerCase() === exact) s += 2;
      if (name.includes('female')) s += 2;
      return s;
    };
    return matching.slice().sort((a, b) => score(b) - score(a))[0] || null;
  } catch {
    return null;
  }
}

// Incremented by stopSpeaking() and by every new speak() call, so a
// stale sentence chain never starts talking over a newer one.
let speakGeneration = 0;

export function stopSpeaking() {
  speakGeneration += 1;
  try {
    const s = synth();
    if (s && typeof s.cancel === 'function') s.cancel();
  } catch { /* noop */ }
}

function speakOne(s, chunk, lang, voice, index) {
  return new Promise((resolve) => {
    try {
      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
      if (voice) {
        utterance.voice = voice;
        if (voice.lang) utterance.lang = voice.lang;
      }
      // Slight drift keeps it human: the first sentence a touch
      // brighter, later ones settle; questions lift at the end.
      const lift = /[?？]\s*$/.test(chunk) ? 0.05 : 0;
      utterance.pitch = Math.max(0.9, Math.min(1.25, 1.1 - index * 0.02 + lift));
      utterance.rate = index === 0 ? 1.0 : 0.97;
      let done = false;
      const finish = () => {
        if (!done) {
          done = true;
          resolve();
        }
      };
      utterance.onend = finish;
      utterance.onerror = finish;
      s.speak(utterance);
      setTimeout(finish, Math.max(2500, chunk.length * 130));
    } catch {
      resolve();
    }
  });
}

export async function speak(text, lang, opts = {}) {
  const generation = ++speakGeneration;
  try {
    const s = synth();
    const chunks = speechChunks(text, !!opts.full);
    if (!s || typeof s.speak !== 'function' || typeof SpeechSynthesisUtterance === 'undefined' || !chunks.length) return;
    if (typeof s.cancel === 'function') s.cancel();
    const voice = pickVoice(lang);
    for (let i = 0; i < chunks.length; i += 1) {
      if (generation !== speakGeneration) return;
      // eslint-disable-next-line no-await-in-loop
      await speakOne(s, chunks[i], lang, voice, i);
      if (generation !== speakGeneration) return;
      if (i < chunks.length - 1) {
        // A breath between sentences — people pause, readers don't.
        // eslint-disable-next-line no-await-in-loop
        await new Promise((r) => setTimeout(r, 140));
      }
    }
  } catch { /* speech is best-effort */ }
}

export default speak;
