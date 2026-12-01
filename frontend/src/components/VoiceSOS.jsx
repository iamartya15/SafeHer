import { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Ear } from 'lucide-react';
import { toast } from 'react-hot-toast';

/**
 * Voice SOS — hands-free trigger for the SOS page.
 *
 * Uses the browser's SpeechRecognition (Chrome / Android Chrome).
 * While switched on it listens continuously for a code word —
 * "madad", "bachao", "help" or "SOS" — and fires the page's normal
 * SOS trigger. Honest limits, stated on the card itself: Chrome-only,
 * the page must stay open, and the mic must be allowed. It is an aid,
 * never a replacement for the hold button.
 */

const CODE_WORDS = ['madad', 'bachao', 'help', 'sos', 'मदद', 'बचाओ'];
const RecognitionCtor =
  typeof window !== 'undefined'
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null;

export default function VoiceSOS({ onTrigger }) {
  const [enabled, setEnabled] = useState(false);
  const [heard, setHeard] = useState('');
  const [error, setError] = useState('');
  const recogRef = useRef(null);
  const enabledRef = useRef(false);
  const firedRef = useRef(false);

  const supported = !!RecognitionCtor;

  const stop = () => {
    enabledRef.current = false;
    if (recogRef.current) {
      try { recogRef.current.onend = null; recogRef.current.stop(); } catch { /* noop */ }
      recogRef.current = null;
    }
  };

  const start = () => {
    if (!supported) return;
    const recog = new RecognitionCtor();
    recog.lang = 'hi-IN';
    recog.continuous = true;
    recog.interimResults = true;
    recog.onresult = (event) => {
      let text = '';
      for (let i = 0; i < event.results.length; i++) {
        text += event.results[i][0].transcript + ' ';
      }
      const lower = text.toLowerCase();
      setHeard(text.trim().slice(-60));
      if (!firedRef.current && CODE_WORDS.some((w) => lower.includes(w))) {
        firedRef.current = true;
        stop();
        setEnabled(false);
        toast.success('Awaaz suni gayi — SOS bheja ja raha hai!');
        onTrigger();
      }
    };
    recog.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        setError('Mic ki anumati nahi mili. Browser settings me mic allow karo.');
        enabledRef.current = false;
        setEnabled(false);
      }
    };
    recog.onend = () => {
      // Chrome stops after a pause — restart while the user wants it on.
      if (enabledRef.current && !firedRef.current) {
        try { recog.start(); } catch { /* already running */ }
      }
    };
    recogRef.current = recog;
    enabledRef.current = true;
    firedRef.current = false;
    try { recog.start(); } catch { /* noop */ }
  };

  useEffect(() => stop, []);

  const toggle = () => {
    if (enabled) {
      stop();
      setEnabled(false);
    } else {
      setError('');
      setHeard('');
      setEnabled(true);
      start();
    }
  };

  return (
    <div className="rounded-3xl p-5" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}>
      <div className="flex items-start gap-3.5">
        <span className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ background: enabled ? 'rgba(239,68,68,0.14)' : 'rgba(217,70,239,0.12)', border: `1px solid ${enabled ? 'rgba(239,68,68,0.4)' : 'rgba(217,70,239,0.35)'}` }}>
          {enabled ? <Ear className="w-5 h-5 text-red-400 animate-pulse" /> : <Mic className="w-5 h-5 text-fuchsia-400" />}
        </span>
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>Voice SOS — awaaz se madad</h3>
          <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            On karne par ye page sunta rahega. Mushkil me bas bolo — <strong>"Madad"</strong>, <strong>"Bachao"</strong>,
            <strong> "Help"</strong> ya <strong>"SOS"</strong> — aur SOS apne aap chal jayega.
          </p>
          {enabled && (
            <p className="text-[11px] mt-2 text-red-300 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-ping inline-block" />
              Sun raha hai… {heard && <span style={{ color: 'var(--text-muted)' }}>({heard})</span>}
            </p>
          )}
          {error && <p className="text-[11px] mt-2 text-amber-400">{error}</p>}
          {!supported && (
            <p className="text-[11px] mt-2 text-amber-400">
              Is browser me awaaz wali suvidha nahi hai — Chrome ya Android Chrome par milegi.
            </p>
          )}
          <p className="text-[11px] mt-2" style={{ color: 'var(--text-muted)' }}>
            Seema: sirf Chrome/Android par, page khula aur mic on rehna chahiye. Ye sahayata hai, dabakar rakhne wale SOS button ka badal nahi.
          </p>
        </div>
        <button
          onClick={toggle}
          disabled={!supported}
          className="px-4 py-2.5 rounded-xl text-xs font-bold shrink-0 disabled:opacity-50 flex items-center gap-1.5"
          style={enabled
            ? { background: '#dc2626', color: '#fff' }
            : { background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
        >
          {enabled ? <><MicOff className="w-3.5 h-3.5" /> Band karo</> : <><Mic className="w-3.5 h-3.5" /> On karo</>}
        </button>
      </div>
    </div>
  );
}
