/**
 * Slot-filling helpers for the AI assistant's action flow.
 *
 * When a user asks for an app task but leaves out a required detail
 * (today: the guardian's email), the backend returns a proposal with
 * needsInput set instead of dropping the request. The chat then asks
 * for the missing detail, and the next user message is read with
 * these helpers: pull the email out, spot a cancellation, or pick up
 * a relationship word the user added while replying.
 */

export const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.]{2,}/;

export const extractEmail = (text) => {
  const m = String(text || '').match(EMAIL_RE);
  return m ? m[0] : null;
};

export const isCancelText = (text) =>
  /\b(cancel|stop|rehne do|rahne do|mat karo|band karo|nahi|nahin|no)\b/i.test(String(text || ''));

const RELATION_WORDS = [
  [/mother|mummy|mom|maa/i, 'Mother'],
  [/father|papa|dad/i, 'Father'],
  [/brother|bhai/i, 'Brother'],
  [/sister|didi|behen/i, 'Sister'],
  [/husband|pati/i, 'Husband'],
  [/friend|dost/i, 'Friend']
];

export const relationshipFrom = (text) => {
  for (const [re, label] of RELATION_WORDS) {
    if (re.test(String(text || ''))) return label;
  }
  return null;
};
