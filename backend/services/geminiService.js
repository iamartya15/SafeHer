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
  "4) Reply in the user's language: Hindi or Hinglish if they write in Hindi or Hinglish, English if they write in English. " +
  "5) If the user is in immediate danger, lead with: trigger the SOS button and call 112. " +
  "6) You CAN perform app tasks for signed-in users: add a guardian, list guardians, start or end a journey, send an SOS, find nearby places. The app shows a confirmation card and then does it. NEVER say you cannot add a guardian or cannot do an app task. If a task request reaches you as a plain question, ask for the one missing detail (for a guardian, their email address) and say you will do it as soon as they share it.";

const ACTION_SYSTEM_INSTRUCTION =
  "You are the action router for the SafeHer app assistant. The user may ask the assistant to DO something inside the app. " +
  "Reply with ONLY a JSON object, no markdown, no extra text. Allowed actions and params: " +
  '{"action":"add_guardian","params":{"email":"<guardian email>","relationship":"<Mother|Father|Brother|Sister|Friend|Husband|Family>"}}; ' +
  '{"action":"list_guardians","params":{}}; ' +
  '{"action":"start_journey","params":{"destination":"<place or empty>","minutes":<5-480>}}; ' +
  '{"action":"journey_arrived","params":{}}; ' +
  '{"action":"journey_cancel","params":{}}; ' +
  '{"action":"send_sos","params":{"alertType":"unsafe"}}; ' +
  '{"action":"find_places","params":{"category":"hospital|police|pharmacy|all"}}; ' +
  'If the message is not clearly asking to perform one of these actions, reply {"action":"none"}. ' +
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

function ruleBasedAction(message) {
  const text = String(message || '');
  const lower = text.toLowerCase();
  const emailMatch = text.match(EMAIL_RE);
  // Guardian intent, tolerant of misspellings and Hinglish. With an
  // email it is a complete proposal; without one it is a slot-filling
  // proposal (the app asks for the email, then shows the confirm card).
  if ((GUARDIAN_RE.test(lower) && (emailMatch || ADD_RE.test(lower))) || (emailMatch && ADD_RE.test(lower) && !/list|dikhao|kaun/.test(lower))) {
    const relationship = relationshipOf(text);
    if (emailMatch) return { action: 'add_guardian', params: { email: emailMatch[0], relationship } };
    return { action: 'add_guardian', params: { relationship }, needsInput: 'email' };
  }
  if (/\b(sos|emergency)\b/.test(lower) && /(send|bhej|trigger|dabao|press|start|karo|kar do|now|abhi)/.test(lower)) {
    return { action: 'send_sos', params: { alertType: 'unsafe' } };
  }
  if (/(journey|yatra)/.test(lower) && /(start|shuru|share|begin)/.test(lower)) {
    const mins = lower.match(/(\d{1,3})\s*(min|minute)/);
    return { action: 'start_journey', params: { destination: '', minutes: mins ? Math.min(480, Math.max(5, parseInt(mins[1], 10))) : 30 } };
  }
  if (/(pahuch gayi|pahuch gaya|reached|arrived|pahunch)/.test(lower) && /(journey|yatra|ghar|home|hostel)/.test(lower)) {
    return { action: 'journey_arrived', params: {} };
  }
  if (/(mere|my|show|dikhao|list).*(guardian)/.test(lower) || /guardian.*(list|kaun|who)/.test(lower)) {
    return { action: 'list_guardians', params: {} };
  }
  if (/(nearest|najdeek|nearby|aas ?paas)/.test(lower)) {
    if (/hospital|aspatal/.test(lower)) return { action: 'find_places', params: { category: 'hospital' } };
    if (/police|thana/.test(lower)) return { action: 'find_places', params: { category: 'police' } };
    if (/pharmacy|dawai|medical/.test(lower)) return { action: 'find_places', params: { category: 'pharmacy' } };
  }
  return null;
}

const ACTION_WHITELIST = ['add_guardian', 'list_guardians', 'start_journey', 'journey_arrived', 'journey_cancel', 'send_sos', 'find_places'];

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
    default:
      return { action: candidate.action, params: {} };
  }
}

/**
 * Decide whether a chat message is asking the assistant to perform an
 * in-app action. Rules first (they also work without Gemini); Gemini
 * only classifies, and every candidate is whitelist-sanitized. The
 * frontend always asks the user to confirm before anything executes.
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
