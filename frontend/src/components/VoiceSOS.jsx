import { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Ear } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useTranslation } from '../context/i18nContext';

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
  const { t } = useTranslation();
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
        toast.success(t('vsToast'));
        onTrigger();
      }
    };
    recog.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        setError(t('vsMicError'));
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
          <h3 className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>{t('vsTitle')}</h3>
          <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {t('vsDesc')} <strong>"Madad"</strong>, <strong>"Bachao"</strong>,
            <strong> "Help"</strong>, <strong>"SOS"</strong> {t('vsDesc2')}
          </p>
          {enabled && (
            <p className="text-[11px] mt-2 text-red-300 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-ping inline-block" />
              {t('vsListening')} {heard && <span style={{ color: 'var(--text-muted)' }}>({heard})</span>}
            </p>
          )}
          {error && <p className="text-[11px] mt-2 text-amber-400">{error}</p>}
          {!supported && (
            <p className="text-[11px] mt-2 text-amber-400">
              {t('vsUnsupported')}
            </p>
          )}
          <p className="text-[11px] mt-2" style={{ color: 'var(--text-muted)' }}>
            {t('vsLimit')}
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
          {enabled ? <><MicOff className="w-3.5 h-3.5" /> {t('vsOff')}</> : <><Mic className="w-3.5 h-3.5" /> {t('vsOn')}</>}
        </button>
      </div>
    </div>
  );
}
