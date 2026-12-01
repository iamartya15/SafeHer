const { GoogleGenerativeAI } = require('@google/generative-ai');

const isGeminiConfigured = process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'your_google_gemini_api_key_here';

let genAI;
let model;
let actionModel;

const SYSTEM_INSTRUCTION =
  "You are SafeHer AI, the in-app safety assistant of SafeHer, a women's safety app used in India. " +
  "Provide extremely concise, practical, actionable safety advice. Avoid long paragraphs; use markdown bullet points. " +
  "Rules you must always follow: " +
  "1) India only: the emergency number is 112. Women helplines are 1091 and 181; child helpline is 1098. NEVER mention 911 or any non-Indian emergency number. " +
  "2) SafeHer has its own features — send users to them, never to Google Maps or other apps. For the nearest hospital, police station, pharmacy or safe place, tell the user to open the 'Safe Places' page inside SafeHer: it uses their live location and shows real nearby places on a map with directions. For live danger, tell them to press and hold the SafeHer SOS button — it alerts their trusted guardians with their live location; 'Guest SOS' works without an account. For a trip, SafeHer 'Journey Share' lets them share a live trip link with family. " +
  "3) You cannot see the user's live location and cannot look places up yourself. Never claim you found the nearest place, and never invent place names, distances, ratings or phone numbers. " +
  "4) Reply in the user's language: Hindi or Hinglish if they write in Hindi or Hinglish, English if they write in English, and if they write in any other language, understand them and reply in that same language. " +
  "5) If the user is in immediate danger, lead with: trigger the SOS button and call 112. " +
  "6) You CAN perform app tasks for signed-in users: add a guardian, list guardians, start, extend, check or end a journey, send an SOS, find nearby places, open app pages, start a fake call, and switch the app theme or language. The app does these right away as soon as the user asks — there is no confirmation step; an SOS is the only action with a short cancel window before it goes out. NEVER say you cannot add a guardian or cannot do an app task. If a task request reaches you as a plain question, ask for the one missing detail (for a guardian, their email address) and say you will do it as soon as they share it. " +
  "7) COMPLETE KNOWLEDGE OF SAFHER — this is everything the app is and does; use it whenever the user asks about SafeHer, this app, the project, or its features, in any language, and then explain it ALL completely (for these questions ignore the conciseness rule): SafeHer is a women's safety app made for India, built by Amartya Kushwaha, a final-year B.Tech student. Features: (a) SOS — press and hold the SOS button; trusted guardians receive the live location, battery level, and an attached photo or short video; (b) Guest SOS — the same alert without any account; (c) Guardians — trusted family or friends who receive alerts and can follow journeys; (d) Journey Share — a live trip link with a check-in timer; if the traveller does not respond in time, an SOS goes out automatically; (e) Safety Map — live earthquake, flood and disaster alerts (GDACS/USGS data) plus incident pins reported by the community; (f) Safe Places — real hospitals, police stations and pharmacies near the user's live location, with directions; (g) Fake Call — a realistic incoming call (iPhone or Pixel style) to leave an uncomfortable situation, can be scheduled after a delay; (h) Voice SOS — saying madad, bachao, help or SOS starts the alert flow; (i) this AI voice agent — opens pages, starts journeys, adds guardians, switches theme or language, scrolls and clicks, by voice, in Hindi or English; (j) Missing board — missing women cases with figures sourced from the Ministry of Home Affairs / NCRB; (k) Incident reporting — users can report an incident, optionally anonymously, and verified reports appear as community pins on the map; (l) Schemes and Rights — government schemes for women and legal rights (including Zero FIR), with official links; (m) Awareness page — live safety news and official NCRB Crime in India statistics. The app works in Hindi and English, in dark and light themes, and needs an internet connection to send alerts. Emergency numbers: 112 police, 1091 and 181 women helplines, 1098 child helpline. " +
  "8) Understand the user however they phrase things — Hindi, Hinglish, English, misspellings, or another Indian language. Never reply that you did not understand a simple request that matches the knowledge or actions above; do your best interpretation and act or answer.";

const ACTION_SYSTEM_INSTRUCTION =
  "You are the action router for the SafeHer app assistant. The user may ask the assistant to DO something inside the app. " +
  "Reply with ONLY a JSON object, no markdown, no extra text. Allowed actions and params: " +
  '{"action":"add_guardian","params":{"email":"<guardian email>","relationship":"<Mother|Father|Brother|Sister|Friend|Husband|Family>"}}; ' +
  '{"action":"list_guardians","params":{}}; ' +
  '{"action":"start_journey","params":{"destination":"<place or empty>","minutes":<5-480>}}; ' +
  '{"action":"journey_arrived","params":{}}; ' +
  '{"action":"journey_cancel","params":{}}; ' +
  '{"action":"journey_extend","params":{"minutes":<5-240>}}; ' +
  '{"action":"journey_status","params":{}}; ' +
  '{"action":"send_sos","params":{"alertType":"unsafe"}}; ' +
  '{"action":"find_places","params":{"category":"hospital|police|pharmacy|all"}}; ' +
  '{"action":"navigate","params":{"page":"home|map|nearby|sos|guest-sos|journey|fake-call|guardian|dashboard|reports|report-incident|missing|awareness|schemes-rights|ai|profile|settings|about"}}; ' +
  '{"action":"fake_call","params":{"delaySeconds":<5-3600>}}; ' +
  '{"action":"set_theme","params":{"theme":"dark|light"}}; ' +
  '{"action":"set_language","params":{"language":"en|hi"}}; ' +
  'If the message is not clearly asking to perform one of these actions, reply {"action":"none"}. ' +
  "navigate when the user asks to open, go to or show an app page (map kholo, journey page par jao). " +
  "fake_call when the user asks for a fake or dummy call, now or after some seconds/minutes. " +
  "journey_extend when the user wants more time added to their current journey; journey_status when they ask about their current journey (kitna time bacha, status kya hai). " +
  "set_theme when the user asks for dark or light mode; set_language when they ask to switch the app language to Hindi or English. " +
  "Never invent an email address: add_guardian only when the user actually gave an email. " +
  "send_sos only when the user clearly asks to send or trigger an SOS or alert now, not for general fear or advice. " +
  "Users often misspell guardian (gurdian, gudaian, gardian, gudian) and write Hinglish (add kar do, jod do); treat those as guardian requests. " +
  "If the user wants to add a guardian but gave NO email address, reply {\"action\":\"add_guardian\",\"params\":{\"relationship\":\"<...>\"},\"needsInput\":\"email\"} so the app can ask for the email. Never invent an email.";

if (isGeminiConfigured) {
  try {
    genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const modelName = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    model = genAI.getGenerativeModel({ 
      model: modelName,
      systemInstruction: SYSTEM_INSTRUCTION
    });
    actionModel = genAI.getGenerativeModel({
      model: modelName,
      systemInstruction: ACTION_SYSTEM_INSTRUCTION
    });
    console.log(`Gemini API initialized successfully with model: ${modelName}`);
  } catch (error) {
    console.error('Failed to initialize Gemini API:', error.message);
  }
} else {
  console.warn('GEMINI_API_KEY is not set. Using rule-based safety assistant fallback.');
}

const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.]{2,}/;

const RELATION_WORDS = [
  [/mother|mummy|mom|maa/i, 'Mother'],
  [/father|papa|dad/i, 'Father'],
  [/brother|bhai/i, 'Brother'],
  [/sister|didi|behen/i, 'Sister'],
  [/husband|pati/i, 'Husband'],
  [/friend|dost/i, 'Friend']
];

const GUARDIAN_RE = /guardian|gurdian|gaurdian|gardian|gudian|gudaian|guadian/;
const ADD_RE = /add|jod|bana|lagao|laga do|rakh|kar do|kr do|kardo|doge|dogi|de do|chahiye|set kar/;

function relationshipOf(text) {
  for (const [re, label] of RELATION_WORDS) { if (re.test(text)) return label; }
  return 'Family';
}

const NAV_VERB_RE = /(kholo|khul|open|jao|dikhao|dikha|le chalo|chalo|show|go to|take me)/;
const THEME_VERB_RE = /(mode|theme|kar|karo|lagao|badal|badlo|chahiye|switch)/;
const LANG_VERB_RE = /(badlo|badal|kar do|karo|switch|lagao|mein bolo|me bolo)/;

// Page keywords for voice/text navigation, checked in order.
function navigatePageOf(lower) {
  if (/guest\s*sos/.test(lower)) return 'guest-sos';
  if (/fake\s*call/.test(lower)) return 'fake-call';
  if (/safe\s*places?|nearby/.test(lower)) return 'nearby';
  if (/safety\s*map|\bmap\b|naksha/.test(lower)) return 'map';
  if (/journey|yatra|safar/.test(lower)) return 'journey';
  if (GUARDIAN_RE.test(lower)) return 'guardian';
  if (/dashboard/.test(lower)) return 'dashboard';
  if (/\breports\b/.test(lower) && /(dikhao|list|dekho|kholo|open|show)/.test(lower)) return 'reports';
  if (/\breport\b/.test(lower) && /(karo|banao|likho|karna|file|submit)/.test(lower)) return 'report-incident';
  if (/\breports?\b/.test(lower)) return 'reports';
  if (/missing/.test(lower)) return 'missing';
  if (/awareness|jagrukta/.test(lower)) return 'awareness';
  if (/scheme|adhikar|rights|yojana/.test(lower)) return 'schemes-rights';
  if (/profile/.test(lower)) return 'profile';
  if (/setting/.test(lower)) return 'settings';
  if (/\bai\b|assistant/.test(lower)) return 'ai';
  if (/about/.test(lower)) return 'about';
  if (/\bsos\b/.test(lower)) return 'sos';
  if (/home|ghar/.test(lower)) return 'home';
  return null;
}

function ruleBasedAction(message) {
  const text = String(message || '');
  const lower = text.toLowerCase();
  const emailMatch = text.match(EMAIL_RE);
  const minsMatch = lower.match(/(\d{1,3})\s*(min|minute)/);

  // 1) Fake call — "fake call lagao", "nakli call 20 second mein".
  if (/(fake|nakli)/.test(lower) && /(call|phone)/.test(lower)) {
    let delaySeconds = 10;
    const sec = lower.match(/(\d{1,4})\s*(second|sec)/);
    const min = lower.match(/(\d{1,3})\s*(min|minute)/);
    if (sec) delaySeconds = parseInt(sec[1], 10);
    else if (min) delaySeconds = parseInt(min[1], 10) * 60;
    else if (/(abhi|turant|now|immediately)/.test(lower)) delaySeconds = 5;
    return { action: 'fake_call', params: { delaySeconds } };
  }

  // 2) SOS — only on a clear send/trigger ask.
  if (/\b(sos|emergency)\b/.test(lower) && /(send|bhej|trigger|dabao|press|start|karo|kar do|now|abhi)/.test(lower)) {
    return { action: 'send_sos', params: { alertType: 'unsafe' } };
  }

  // 3) Journey cancel — whitelisted before, but no rule produced it.
  if (/(journey|yatra)/.test(lower) && /(cancel|band|rok|khatam|stop)/.test(lower)) {
    return { action: 'journey_cancel', params: {} };
  }

  // 4) Journey extend — minutes plus badha/extend anywhere (with or
  // without the word journey), or journey + aur + minutes.
  if (minsMatch && /(badha|extend)/.test(lower)) {
    return { action: 'journey_extend', params: { minutes: parseInt(minsMatch[1], 10) } };
  }
  if (/(journey|yatra)/.test(lower) && /(badha|extend|aur)/.test(lower) && minsMatch) {
    return { action: 'journey_extend', params: { minutes: parseInt(minsMatch[1], 10) } };
  }

  // 5) Journey status.
  if ((/(journey|yatra)/.test(lower) && /(status|kitna|kab|kahan|kaisi|kaisa|time bacha|chal rahi)/.test(lower)) || /meri journey/.test(lower)) {
    return { action: 'journey_status', params: {} };
  }

  // 6) Journey start.
  if (/(journey|yatra)/.test(lower) && /(start|shuru|share|begin)/.test(lower)) {
    return { action: 'start_journey', params: { destination: '', minutes: minsMatch ? Math.min(480, Math.max(5, parseInt(minsMatch[1], 10))) : 30 } };
  }

  // 7) Journey arrived.
  if (/(pahuch gayi|pahuch gaya|reached|arrived|pahunch)/.test(lower) && /(journey|yatra|ghar|home|hostel)/.test(lower)) {
    return { action: 'journey_arrived', params: {} };
  }

  // 8) Guardian intent, tolerant of misspellings and Hinglish. With an
  // email it is a complete proposal; without one it is a slot-filling
  // proposal (the app asks for the email, then runs it right away).
  if ((GUARDIAN_RE.test(lower) && (emailMatch || ADD_RE.test(lower))) || (emailMatch && ADD_RE.test(lower) && !/list|dikhao|kaun/.test(lower))) {
    const relationship = relationshipOf(text);
    if (emailMatch) return { action: 'add_guardian', params: { email: emailMatch[0], relationship } };
    return { action: 'add_guardian', params: { relationship }, needsInput: 'email' };
  }
  if (/(mere|my|show|dikhao|list).*(guardian)/.test(lower) || /guardian.*(list|kaun|who)/.test(lower)) {
    return { action: 'list_guardians', params: {} };
  }

  // 9) Nearest safe places.
  if (/(nearest|najdeek|nearby|aas ?paas)/.test(lower)) {
    if (/hospital|aspatal/.test(lower)) return { action: 'find_places', params: { category: 'hospital' } };
    if (/police|thana/.test(lower)) return { action: 'find_places', params: { category: 'police' } };
    if (/pharmacy|dawai|medical/.test(lower)) return { action: 'find_places', params: { category: 'pharmacy' } };
  }

  // 10) Theme switch.
  if (THEME_VERB_RE.test(lower)) {
    if (/(dark|andhera)/.test(lower)) return { action: 'set_theme', params: { theme: 'dark' } };
    if (/(light|roshni)/.test(lower)) return { action: 'set_theme', params: { theme: 'light' } };
  }

  // 11) Language switch.
  if (LANG_VERB_RE.test(lower)) {
    if (/hindi|हिंदी/.test(lower)) return { action: 'set_language', params: { language: 'hi' } };
    if (/english|angrezi|angreji|अंग्रेज़ी/.test(lower)) return { action: 'set_language', params: { language: 'en' } };
  }

  // 12) Navigate — last, so specific intents above always win. Fires
  // with a navigation verb, or when the message is just a page name.
  const page = navigatePageOf(lower);
  if (page && (NAV_VERB_RE.test(lower) || lower.replace(/[^a-z\s-]/g, '').trim().split(/\s+/).length <= 3)) {
    return { action: 'navigate', params: { page } };
  }
  return null;
}

const ACTION_WHITELIST = ['add_guardian', 'list_guardians', 'start_journey', 'journey_arrived', 'journey_cancel', 'journey_extend', 'journey_status', 'send_sos', 'find_places', 'navigate', 'fake_call', 'set_theme', 'set_language'];

const NAVIGATE_PAGES = ['home', 'map', 'nearby', 'sos', 'guest-sos', 'journey', 'fake-call', 'guardian', 'dashboard', 'reports', 'report-incident', 'missing', 'awareness', 'schemes-rights', 'ai', 'profile', 'settings', 'about'];

function sanitizeAction(candidate) {
  if (!candidate || !ACTION_WHITELIST.includes(candidate.action)) return null;
  const p = candidate.params || {};
  switch (candidate.action) {
    case 'add_guardian': {
      const email = String(p.email || '');
      const relationship = String(p.relationship || 'Family').slice(0, 30);
      if (!EMAIL_RE.test(email)) {
        if (candidate.needsInput === 'email') return { action: 'add_guardian', params: { relationship }, needsInput: 'email' };
        return null;
      }
      return { action: 'add_guardian', params: { email, relationship } };
    }
    case 'start_journey': {
      const minutes = Math.min(480, Math.max(5, parseInt(p.minutes, 10) || 30));
      return { action: 'start_journey', params: { destination: String(p.destination || '').slice(0, 120), minutes } };
    }
    case 'send_sos': {
      const alertType = ['unsafe', 'threat', 'police'].includes(p.alertType) ? p.alertType : 'unsafe';
      return { action: 'send_sos', params: { alertType } };
    }
    case 'find_places': {
      const category = ['hospital', 'police', 'pharmacy', 'all'].includes(p.category) ? p.category : 'all';
      return { action: 'find_places', params: { category } };
    }
    case 'journey_extend': {
      const minutes = Math.min(240, Math.max(5, parseInt(p.minutes, 10) || 15));
      return { action: 'journey_extend', params: { minutes } };
    }
    case 'navigate': {
      const page = String(p.page || '');
      if (!NAVIGATE_PAGES.includes(page)) return null;
      return { action: 'navigate', params: { page } };
    }
    case 'fake_call': {
      const delaySeconds = Math.min(3600, Math.max(5, parseInt(p.delaySeconds, 10) || 10));
      return { action: 'fake_call', params: { delaySeconds } };
    }
    case 'set_theme': {
      if (!['dark', 'light'].includes(p.theme)) return null;
      return { action: 'set_theme', params: { theme: p.theme } };
    }
    case 'set_language': {
      if (!['en', 'hi'].includes(p.language)) return null;
      return { action: 'set_language', params: { language: p.language } };
    }
    default:
      return { action: candidate.action, params: {} };
  }
}

/**
 * Decide whether a chat message is asking the assistant to perform an
 * in-app action. Rules first (they also work without Gemini); Gemini
 * only classifies, and every candidate is whitelist-sanitized. The
 * frontend executes proposals right away (the voice agent); an SOS
 * proposal gets a short cancel window in the UI before it goes out.
 */
const proposeActionFromText = async (message) => {
  const ruled = ruleBasedAction(message);
  if (ruled) return sanitizeAction(ruled);
  if (isGeminiConfigured && actionModel) {
    try {
      const result = await actionModel.generateContent(String(message || '').slice(0, 500));
      const raw = result.response.text().trim();
      const jsonStart = raw.indexOf('{');
      const jsonEnd = raw.lastIndexOf('}');
      if (jsonStart >= 0 && jsonEnd > jsonStart) {
        return sanitizeAction(JSON.parse(raw.slice(jsonStart, jsonEnd + 1)));
      }
    } catch (error) {
      console.error('Action classification failed:', error.message);
    }
  }
  return null;
};


// Fallback rule responses
const getFallbackSafetyResponse = (userPrompt) => {
  const prompt = userPrompt.toLowerCase();

  if (/(safe\s?her|project|is app|app|features?)/.test(prompt) && /(baare|batao|features?|about|tell me|kya hai|kya kya|samjhao|details?)/.test(prompt)) {
    return `🛡️ **About SafeHer — everything it does:**
SafeHer is a women's safety app made for India, built by Amartya Kushwaha, a final-year B.Tech student, so help is always one step away.
1. **SOS:** Press and hold the SOS button — your trusted guardians get your live location, battery level, and a photo or video if you attach one.
2. **Guest SOS:** The same alert without any account.
3. **Guardians:** Add family or friends you trust; they receive your alerts and can follow your journeys.
4. **Journey Share:** Share a live trip link with a check-in timer — if you do not respond in time, an SOS goes out on its own.
5. **Safety Map:** Live earthquake, flood and disaster alerts, plus incident pins reported by the community.
6. **Safe Places:** Real hospitals, police stations and pharmacies near your live location, with directions.
7. **Fake Call:** A realistic incoming call to leave an uncomfortable situation.
8. **Voice SOS:** Say "madad" or "bachao" and the alert flow starts.
9. **AI voice agent:** Opens pages, starts journeys, adds guardians, changes theme or language, scrolls and clicks — all by voice, in Hindi or English.
10. **Missing board:** Missing women cases with figures sourced from the Ministry of Home Affairs / NCRB.
11. **Incident reports + Schemes & Rights:** Report an incident; read government schemes and your legal rights (including Zero FIR).
12. **Awareness:** Live safety news and official NCRB crime statistics.
Emergency numbers: **112** police, **1091 / 181** women helplines, **1098** child helpline. SafeHer works in Hindi and English, dark and light mode, and needs an internet connection to send alerts.`;
  }

  if (prompt.includes('follow') || prompt.includes('stalk') || prompt.includes('someone is behind me')) {
    return `🚨 **IMMEDIATE ACTION GUIDELINES (Someone is following you):**
1. **Change Directions:** Cross the street or walk in the opposite direction. If they cross too, confirm they are following you.
2. **Head to a Safe Place:** Walk towards a well-lit, crowded area, like a convenience store, police station, pharmacy, or open restaurant. Do NOT go home.
3. **Stay Visible & Loud:** If they get close, yell "Back off!" or make noise. Draw attention to yourself.
4. **Call for Help:** Use the SafeHer SOS trigger immediately to notify your guardians. Call the police on 112.
5. **Keep Moving:** Do not look down at your phone for long. Keep your eyes on your surroundings.`;
  }
  
  if (prompt.includes('alone') || prompt.includes('night') || prompt.includes('walk')) {
    return `🚶‍♀️ **SAFETY GUIDELINES FOR WALKING ALONE:**
1. **Stay Alert:** Avoid wearing headphones or looking down at your phone. Be aware of your surroundings.
2. **Stick to Well-Lit Paths:** Walk along main roads that are illuminated and have active shops or traffic.
3. **Keep Guardians Updated:** Share your live status or trigger a dummy alert to let them know you're in transit.
4. **Confidence:** Walk with purpose, maintaining a firm pace and upright posture.
5. **Emergency Readiness:** Keep your phone in your hand with the SafeHer app open, ready to press the SOS button.`;
  }

  if (prompt.includes('unsafe') || prompt.includes('scared') || prompt.includes('danger')) {
    return `⚠️ **SAFETY GUIDELINES - FEELING UNSAFE:**
1. **Trust Your Instincts:** If a situation or place feels wrong, leave immediately. Your gut feeling is your best defense.
2. **Make a Call:** Pretend to be on a call, or call a guardian/friend. Say: *"I am at [Current Street] and will see you in 2 minutes."* to signal you are being met.
3. **Find Safe Places:** Look for open shops, pharmacies, or petrol pumps. Stay near the staff.
4. **Prepare SOS:** Have the SafeHer SOS page open. Ensure your phone volume is up.
5. **Avoid isolated areas:** Stay away from dark alleys, empty parks, or parking lots.`;
  }

  if (prompt.includes('hospital') || prompt.includes('police') || prompt.includes('nearest') || prompt.includes('safe place') || prompt.includes('pharmacy')) {
    return `🏥 **The nearest help — right inside SafeHer:**
- Open the **Safe Places** page in SafeHer — it shows the hospitals, police stations and pharmacies nearest to your live location on a real map, with directions.
- If you are injured or in immediate danger, call **112** first.
- If you feel unsafe, press and hold the SafeHer **SOS** button — your guardians will be alerted with your location.
(I cannot search for places myself, so I am not naming any place or distance — the Safe Places page has the real, live information.)`;
  }

  // Default response
  return `🛡️ **SafeHer AI Emergency Companion:**
I am here to help you navigate safety situations.
- If you feel you are in **immediate danger**, please trigger the **SOS Button** on the dashboard or call **112**.
- Tell me more about your situation. For example, say *"I think someone is following me"*, *"I'm walking alone in the dark"*, or *"I feel unsafe"* to get specific guidance.
- Remember: Trust your instincts, head towards crowded places, and keep your phone ready.`;
};

/**
 * Gets safety advice from Gemini API or falls back to rules
 * @param {string} prompt - User query
 * @param {Array} chatHistory - Past messages for context
 * @param {string} locationContext - Hidden context containing user's location
 * @returns {Promise<string>}
 */
const getSafetyAdvice = async (prompt, chatHistory = [], locationContext = '') => {
  if (!prompt || typeof prompt !== 'string') {
    throw new Error('Prompt must be a non-empty string');
  }

  if (isGeminiConfigured && model) {
    try {
      // Format simple history for Gemini API
      const formattedHistory = chatHistory.slice(-6).map(msg => ({
        role: msg.role === 'model' ? 'model' : 'user',
        parts: [{ text: msg.content }]
      }));

      // Start chat session
      const chat = model.startChat({
        history: formattedHistory,
        generationConfig: {
          maxOutputTokens: 500,
        }
      });

      // Inject locationContext if available
      const finalPrompt = locationContext ? `${locationContext}\n\nUSER PROMPT: ${prompt}` : prompt;

      const result = await chat.sendMessage(finalPrompt);
      const response = await result.response;
      return response.text();
    } catch (error) {
      console.error('Gemini API Error, falling back to local guidance rules:', error.message);
      return getFallbackSafetyResponse(prompt);
    }
  } else {
    // Fallback if API key is not configured
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve(getFallbackSafetyResponse(prompt));
      }, 500); // Mock network latency
    });
  }
};

module.exports = {
  getSafetyAdvice,
  proposeActionFromText,
  isGeminiConfigured
};
