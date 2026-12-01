/**
 * The SafeHer voice agent's on-device command list. Everything in
 * this registry runs the moment the words are heard — no server,
 * no AI model, no waiting — and the caller runs this list BEFORE
 * anything else, even while a chat request is still in flight, so
 * live commands are never dropped or queued behind the network.
 *
 * THE LIST (what the agent understands on-device):
 *  1. Theme     — "dark mode on karo", "light karo", "andhera karo"
 *  2. Language  — "hindi me bolo", "english karo", "हिंदी करो"
 *  3. Scroll    — "neeche jao", "page scroll karo neeche",
 *                 "neeche karo neeche karo", "upar chalo",
 *                 "sabse neeche", "scroll down", "नीचे जाओ"
 *  4. Back      — "wapas jao", "peeche jao", "go back"
 *  5. Click     — "Guest SOS dabao", "map wala button click karo",
 *                 "Get Started dabao" (any visible button/link,
 *                 matched by its name)
 * Anything else (page navigation, journey, guardians, SOS, fake
 * call, questions) goes to the AI action/chat pipeline as before.
 *
 * Matching is deliberately loose: Hinglish, Devanagari, English,
 * repeated words and the small mistakes speech recognition makes
 * ("niche", "uper", "school" for scroll) all count. A question
 * ("page ke neeche kya hai?") is never treated as a command.
 */

const VERBISH = /(on|off|karo|kar do|lagao|chalu|chaalu|band|badlo|badal|switch|करो|चालू|बंद|कर दो)/;
const MODEISH = /(mode|theme|मोड|थीम)/;
const QUESTIONISH = /(\?|क्या|कैसे|कहाँ|कहां|कब|क्यों|कौन|\bkya\b|\bkaise\b|\bkahan\b|\bkab\b|\bkyun\b|\bkaun\b|\bwhat\b|\bhow\b|\bwhere\b|\bwhen\b|\bwhy\b|\bwho\b)/;

function themeCommand(text, lower, ctx) {
  const hasDark = /(dark|डार्क|andhera|अंधेरा)/.test(lower);
  const hasLight = /(light|लाइट|ujala|उजाला|roshni|रौशनी)/.test(lower);
  if (!hasDark && !hasLight) return null;
  if (!MODEISH.test(lower) && !VERBISH.test(lower)) return null;
  const off = /(off|band|बंद)/.test(lower) && !/(on|chalu|chaalu|चालू)/.test(lower);
  let theme = null;
  if (hasDark) theme = off ? 'light' : 'dark';
  else if (hasLight) theme = off ? 'dark' : 'light';
  if (!theme) return null;
  ctx.setTheme(theme);
  return { handled: true, reply: ctx.t(theme === 'dark' ? 'aiCmdThemeDark' : 'aiCmdThemeLight') };
}

function languageCommand(text, lower, ctx) {
  const wants = /(bolo|karo|kar do|badlo|badal|switch|lagao|mein|me |बोलो|करो|में)/.test(lower) || lower.trim().split(/\s+/).length <= 2;
  if (!wants) return null;
  if (/(hindi|हिंदी|हिन्दी)/.test(lower)) {
    ctx.setLanguage('hi');
    return { handled: true, reply: ctx.t('aiCmdLang') };
  }
  if (/(english|angrezi|angreji|अंग्रेज़ी|अंग्रेजी)/.test(lower)) {
    ctx.setLanguage('en');
    return { handled: true, reply: ctx.t('aiCmdLang') };
  }
  return null;
}

/** The element that actually scrolls on this page: the window on
 * most pages, an inner container on a few. Try the window first;
 * if it did not move, use the biggest scrollable element. */
function scrollTarget() {
  const doc = document.scrollingElement || document.documentElement;
  if (doc && doc.scrollHeight > doc.clientHeight + 4) return window;
  let best = null;
  let bestRoom = 0;
  document.querySelectorAll('main, section, div').forEach((el) => {
    const room = el.scrollHeight - el.clientHeight;
    if (room > bestRoom && el.clientHeight > 200) {
      const oy = getComputedStyle(el).overflowY;
      if (oy === 'auto' || oy === 'scroll') { best = el; bestRoom = room; }
    }
  });
  return best || window;
}

function scrollStep(dir) {
  const target = scrollTarget();
  const h = Math.round(window.innerHeight * 0.9);
  try { target.scrollBy({ top: dir * h, behavior: 'auto' }); } catch { /* noop */ }
}

function scrollToEdge(bottom) {
  const target = scrollTarget();
  try {
    if (target === window) window.scrollTo({ top: bottom ? document.body.scrollHeight : 0, behavior: 'auto' });
    else target.scrollTo({ top: bottom ? target.scrollHeight : 0, behavior: 'auto' });
  } catch { /* noop */ }
}

function scrollCommand(text, lower) {
  if (QUESTIONISH.test(lower)) return null;
  const words = lower.trim().split(/\s+/).length;
  const hasDown = /(neeche|niche|neech|नीचे|\bdown\b)/.test(lower);
  const hasUp = /(upar|oopar|uppar|ऊपर|\bup\b)/.test(lower);
  if (!hasDown && !hasUp) return null;
  // A direction word plus any scroll-ish context counts, however
  // the sentence is built; a bare direction phrase counts too.
  const context = /(scroll|school|sroll|scrol|slide|page|पेज|jao|jayo|jaao|चलो|chalo|karo|करो|badho|बढ़ो|le jao|aur|और|thoda|थोड़ा)/.test(lower);
  if (!context && words > 4) return null;
  if (/(sabse upar|bilkul upar|सबसे ऊपर|\btop\b)/.test(lower)) { scrollToEdge(false); return { handled: true, reply: null }; }
  if (/(sabse neeche|sabse niche|bilkul neeche|सबसे नीचे|\bbottom\b|aakhir|आखिर)/.test(lower)) { scrollToEdge(true); return { handled: true, reply: null }; }
  if (hasUp && !hasDown) { scrollStep(-1); return { handled: true, reply: null }; }
  if (hasDown) { scrollStep(1); return { handled: true, reply: null }; }
  return null;
}

function backCommand(text, lower, ctx) {
  if (!/(wapas|वापस|peeche|पीछे|\bback\b)/.test(lower)) return null;
  if (!/(jao|jayo|जाओ|\bgo\b|karo|करो)/.test(lower) && lower.trim().split(/\s+/).length > 2) return null;
  ctx.navigate(-1);
  return { handled: true, reply: ctx.t('aiCmdBack') };
}

const PAGE_WORDS = /(map|naksha|journey|yatra|dashboard|home|ghar|sos|guardian|report|missing|awareness|schemes|rights|profile|settings|fake call|nearby|safe place)/;
const FILLER = /(par|pe|ko|the|button|btn|batan|बटन|wala|wali|wale|वाला|वाली|par click|click|dabao|दबाओ|press|tap|karo|करो|kholo|खोलो|open|please|kripya|कृपया|us|is|ye|wo|yeh|woh)/g;

function clickCommand(text, lower, ctx) {
  const hasClickVerb = /(click|dabao|दबाओ|press|tap karo|टैप)/.test(lower);
  const hasOpenVerb = /(kholo|खोलो|open)/.test(lower);
  if (!hasClickVerb && !hasOpenVerb) return null;
  const target = lower.replace(FILLER, ' ').replace(/\s+/g, ' ').trim();
  if (!target) return null;
  // "Map kholo" is a navigation order, not a click — the action
  // pipeline handles those. Explicit click verbs always click.
  if (!hasClickVerb && PAGE_WORDS.test(target)) return null;
  const els = [...document.querySelectorAll('button, a, [role="button"], input[type="submit"], input[type="button"]')]
    .filter((el) => el.offsetParent !== null || el.getClientRects().length > 0);
  const norm = (s) => (s || '').toLowerCase().replace(/[^a-z0-9\u0900-\u097F ]/gi, ' ').replace(/\s+/g, ' ').trim();
  let best = null;
  let bestScore = 0;
  for (const el of els) {
    const label = norm(el.innerText || el.getAttribute('aria-label') || el.title || el.value || '');
    if (!label) continue;
    let score = 0;
    if (label === target) score = 3;
    else if (label.startsWith(target) || target.startsWith(label)) score = 2;
    else if (label.includes(target) || target.includes(label)) score = 1;
    if (score > bestScore) { bestScore = score; best = { el, label }; }
  }
  if (!best) return { handled: true, reply: ctx.t('aiCmdNotFound') };
  try {
    best.el.scrollIntoView({ block: 'center', behavior: 'auto' });
    setTimeout(() => { try { best.el.click(); } catch { /* noop */ } }, 120);
  } catch { /* noop */ }
  const name = best.label.length > 32 ? `${best.label.slice(0, 32)}…` : best.label;
  return { handled: true, reply: ctx.t('aiCmdClicked').replace('{name}', name) };
}

/** The command list, in the order it is tried. */
const COMMAND_LIST = [
  { id: 'theme', run: themeCommand },
  { id: 'language', run: languageCommand },
  { id: 'back', run: backCommand },
  { id: 'scroll', run: scrollCommand },
  { id: 'click', run: clickCommand },
];

export function runLocalCommand(text, ctx) {
  try {
    const lower = String(text || '').toLowerCase();
    if (!lower.trim()) return { handled: false };
    for (const cmd of COMMAND_LIST) {
      const out = cmd.run(text, lower, ctx);
      if (out) return out;
    }
    return { handled: false };
  } catch {
    return { handled: false };
  }
}

export default runLocalCommand;
