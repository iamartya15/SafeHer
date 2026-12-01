const ChatHistory = require('../models/ChatHistory');
const { getSafetyAdvice, proposeActionFromText } = require('../services/geminiService');

/**
 * Send Message to Gemini AI Safety Assistant
 */
const sendMessage = async (req, res, next) => {
  const { message, locationContext } = req.body;
  try {
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ success: false, message: 'Message is required' });
    }

    // 1. Fetch or initialize chat history for the user
    let chat = await ChatHistory.findOne({ userId: req.user.id });
    if (!chat) {
      chat = await ChatHistory.create({ userId: req.user.id, messages: [] });
    }

    // 2. Fetch safety advice from Gemini service
    const advice = await getSafetyAdvice(message, chat.messages, locationContext);

    // 3. Save conversation exchanges to MongoDB
    chat.messages.push({ role: 'user', content: message });
    chat.messages.push({ role: 'model', content: advice });
    await chat.save();

    res.status(200).json({
      success: true,
      reply: advice,
      history: chat.messages
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Propose an in-app action for a chat message (nothing executes here;
 * the frontend confirms with the user and calls the real API itself).
 */
const proposeAction = async (req, res, next) => {
  try {
    const { message } = req.body;
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ success: false, message: 'Message is required' });
    }
    const proposal = await proposeActionFromText(message);
    return res.status(200).json({ success: true, proposal });
  } catch (error) {
    return next(error);
  }
};

/**
 * Guest chat — for visitors who are not signed in (for example, someone
 * who cannot sign in and needs help). Advice only: no account actions,
 * nothing is stored. Simple per-IP rate limit to protect the API key.
 */
const guestHits = new Map();
const GUEST_LIMIT = 20;
const GUEST_WINDOW_MS = 10 * 60 * 1000;
const guestMessage = async (req, res, next) => {
  try {
    const { message, history } = req.body;
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ success: false, message: 'Message is required' });
    }
    const ip = req.ip || 'unknown';
    const now = Date.now();
    const hits = (guestHits.get(ip) || []).filter((t) => now - t < GUEST_WINDOW_MS);
    if (hits.length >= GUEST_LIMIT) {
      return res.status(429).json({ success: false, message: 'Too many messages. Please wait a little and try again.' });
    }
    hits.push(now);
    guestHits.set(ip, hits);
    const safeHistory = Array.isArray(history)
      ? history.slice(-6).filter((m) => m && typeof m.content === 'string' && ['user', 'model'].includes(m.role))
        .map((m) => ({ role: m.role, content: m.content.slice(0, 1000) }))
      : [];
    const guestNote = '[SYSTEM: This user is a GUEST who is not signed in. You cannot perform account actions for them. If they ask you to add a guardian, send an SOS or start a journey, explain kindly that they need to sign in first, and that Guest SOS on SafeHer works without an account for emergencies. Help them with how to sign up or sign in if they are stuck.]\n\n';
    const reply = await getSafetyAdvice(guestNote + message, safeHistory, '');
    return res.status(200).json({ success: true, reply });
  } catch (error) {
    return next(error);
  }
};

/**
 * Get Chat History
 */
const getChatHistory = async (req, res, next) => {
  try {
    let chat = await ChatHistory.findOne({ userId: req.user.id });
    
    res.status(200).json({
      success: true,
      history: chat ? chat.messages : []
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Clear Chat History
 */
const clearChatHistory = async (req, res, next) => {
  try {
    const chat = await ChatHistory.findOne({ userId: req.user.id });
    if (chat) {
      chat.messages = [];
      await chat.save();
    }

    res.status(200).json({
      success: true,
      message: 'Chat history cleared successfully',
      history: []
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  sendMessage,
  getChatHistory,
  clearChatHistory,
  proposeAction,
  guestMessage
};
