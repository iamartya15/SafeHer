/**
 * Continuous voice input for the SafeHer AI agent (owner request,
 * 2 Dec 2026: tap the mic ONCE, then it keeps listening and runs
 * command after command until the user says "stop").
 *
 * createVoiceLoop({ lang, onFinal, onError, onInterim }) returns
 * { start(), stop(), isRunning() }. `lang` is 'hi' | 'en' or a
 * function returning one (read fresh at every restart). Only final
 * recognition results reach onFinal; interim results go to the
 * optional onInterim. When the recognizer ends on its own (silence
 * timeout etc.) it restarts after ~250ms while the loop is meant
 * to be running. A 'not-allowed' or 'audio-capture' error stops
 * the loop for good and reports through onError; softer errors
 * ('no-speech', 'network', 'aborted') are left to the restart.
 * Everything is guarded when SpeechRecognition does not exist:
 * start() simply returns false.
 */

export function createVoiceLoop({ lang, onFinal, onError, onInterim } = {}) {
  const SR = typeof window !== 'undefined'
    ? (window.SpeechRecognition || window.webkitSpeechRecognition)
    : null;

  let running = false;
  let rec = null;
  let restartTimer = null;

  const resolveLang = () => {
    try {
      const l = typeof lang === 'function' ? lang() : lang;
      return l === 'hi' ? 'hi-IN' : 'en-IN';
    } catch {
      return 'en-IN';
    }
  };

  const startRec = () => {
    if (!running || !SR) return;
    try {
      const r = new SR();
      rec = r;
      r.lang = resolveLang();
      r.continuous = true;
      r.interimResults = true;
      r.onresult = (e) => {
        let finalText = '';
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) finalText += res[0].transcript;
          else interim += res[0].transcript;
        }
        if (finalText.trim()) {
          try { onFinal && onFinal(finalText.trim()); } catch { /* noop */ }
        } else if (interim && onInterim) {
          try { onInterim(interim); } catch { /* noop */ }
        }
      };
      r.onend = () => {
        if (!running) return;
        clearTimeout(restartTimer);
        restartTimer = setTimeout(startRec, 250);
      };
      r.onerror = (e) => {
        const err = e && e.error;
        if (err === 'not-allowed' || err === 'audio-capture') {
          running = false;
          clearTimeout(restartTimer);
          try { onError && onError(err); } catch { /* noop */ }
        }
        // 'no-speech' / 'network' / 'aborted': onend restarts us.
      };
      r.start();
    } catch {
      // A start() race (recognizer already active) — retry shortly.
      if (running) {
        clearTimeout(restartTimer);
        restartTimer = setTimeout(startRec, 350);
      }
    }
  };

  return {
    start() {
      if (!SR) return false;
      if (running) return true;
      running = true;
      startRec();
      return true;
    },
    stop() {
      running = false;
      clearTimeout(restartTimer);
      try { rec && rec.stop(); } catch { /* noop */ }
      rec = null;
    },
    isRunning() {
      return running;
    },
  };
}

export default createVoiceLoop;
