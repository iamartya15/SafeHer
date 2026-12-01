/**
 * Voice replies for the SafeHer AI agent: speak a model reply aloud
 * with the browser's built-in speech synthesis. Markdown and emoji
 * are stripped first so the voice reads clean text. speak() resolves
 * when the utterance ends (or errors, or the engine never fires an
 * event — a generous backstop timer keeps callers from hanging).
 */

const stripForSpeech = (text) =>
  String(text || '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{2190}-\u{21FF}]/gu, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/^\s*[-•*]\s+/gm, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

const synth = () => (typeof window !== 'undefined' ? window.speechSynthesis : null);

export function stopSpeaking() {
  try {
    const s = synth();
    if (s && typeof s.cancel === 'function') s.cancel();
  } catch { /* noop */ }
}

export function speak(text, lang) {
  return new Promise((resolve) => {
    try {
      const s = synth();
      const clean = stripForSpeech(text);
      if (!s || typeof s.speak !== 'function' || typeof SpeechSynthesisUtterance === 'undefined' || !clean) {
        resolve();
        return;
      }
      if (typeof s.cancel === 'function') s.cancel();
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
      utterance.rate = 1.0;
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
      // Backstop: some engines (headless, stubbed) never fire end/error.
      setTimeout(finish, Math.max(3000, clean.length * 120));
    } catch {
      resolve();
    }
  });
}

export default speak;
