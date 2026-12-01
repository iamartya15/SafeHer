/**
 * Instant on-device voice commands for the SafeHer AI agent.
 * Theme, language, scrolling, going back and clicking things by
 * name do not need the server or the AI model at all, so they run
 * locally the moment the words are heard — no network round-trip,
 * no model flakiness. runLocalCommand returns { handled: true,
 * reply } when it acted (reply is spoken back), or
 * { handled: false } so the caller falls through to the normal
 * action/chat pipeline. Patterns are tolerant of Hinglish and of
 * the small mistakes speech recognition makes.
 */

const VERBISH = /(on|off|karo|kar do|lagao|chalu|chaalu|band|badlo|badal|switch|करो|चालू|बंद|कर दो)/;
const MODEISH = /(mode|theme|मोड|थीम)/;

function themeCommand(lower, ctx) {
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

function languageCommand(lower, ctx) {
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

function scrollCommand(lower) {
  // Scroll orders are short phrases; a long sentence that merely
  // mentions "upar" is a conversation, not a scroll command.
  if (lower.trim().split(/\s+/).length > 6) return null;
  const slide = /(scroll|school|sroll|scrol|slide|स्क्रॉल|स्लाइड|jao|jayo|chalo|चलो|badho|बढ़ो|karo|करो|go|move|le jao)/.test(lower) || lower.trim().split(/\s+/).length <= 3;
  if (!slide) return null;
  const h = Math.round(window.innerHeight * 0.75);
  if (/(sabse upar|bilkul upar|सबसे ऊपर|top)/.test(lower)) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return { handled: true, reply: null };
  }
  if (/(sabse neeche|sabse niche|bilkul neeche|सबसे नीचे|bottom|aakhir)/.test(lower)) {
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    return { handled: true, reply: null };
  }
  if (/(upar|oopar|ऊपर|up\b|uppar)/.test(lower)) {
    window.scrollBy({ top: -h, behavior: 'smooth' });
    return { handled: true, reply: null };
  }
  if (/(neeche|niche|neech|नीचे|down|aage|आगे)/.test(lower)) {
    window.scrollBy({ top: h, behavior: 'smooth' });
    return { handled: true, reply: null };
  }
  return null;
}

function backCommand(lower, ctx) {
  if (!/(wapas|वापस|peeche|पीछे|back)/.test(lower)) return null;
  if (!/(jao|jayo|जाओ|go|karo|करो)/.test(lower) && lower.trim().split(/\s+/).length > 2) return null;
  ctx.navigate(-1);
  return { handled: true, reply: ctx.t('aiCmdBack') };
}

const PAGE_WORDS = /(map|naksha|journey|yatra|dashboard|home|ghar|sos|guardian|report|missing|awareness|schemes|rights|profile|settings|fake call|nearby|safe place)/;
const FILLER = /(par|pe|ko|the|button|btn|batan|बटन|par click|click|dabao|दबाओ|press|tap|karo|करो|kholo|खोलो|open|please|kripya|कृपया|us|is|ye|wo|yeh|woh)/g;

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
  const norm = (s) => (s || '').toLowerCase().replace(/\s+/g, ' ').trim();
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
    best.el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    setTimeout(() => { try { best.el.click(); } catch { /* noop */ } }, 200);
  } catch { /* noop */ }
  const name = best.label.length > 32 ? `${best.label.slice(0, 32)}…` : best.label;
  return { handled: true, reply: ctx.t('aiCmdClicked').replace('{name}', name) };
}

export function runLocalCommand(text, ctx) {
  try {
    const lower = String(text || '').toLowerCase();
    if (!lower.trim()) return { handled: false };
    return (
      themeCommand(lower, ctx) ||
      languageCommand(lower, ctx) ||
      backCommand(lower, ctx) ||
      scrollCommand(lower) ||
      clickCommand(text, lower, ctx) ||
      { handled: false }
    );
  } catch {
    return { handled: false };
  }
}

export default runLocalCommand;
