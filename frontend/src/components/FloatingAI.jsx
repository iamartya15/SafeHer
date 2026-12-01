import { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Loader2, Mic, Volume2, VolumeX, Music } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTranslation } from '../context/i18nContext';
import { useTheme } from '../context/ThemeContext';
import * as chatService from '../services/chatService';
import AiAvatar from './AiAvatar';
import { executeAction } from '../utils/aiActions';
import { extractEmail, isCancelText, relationshipFrom } from '../utils/aiSlot';
import { speak, stopSpeaking, speakModeFor, detectUtteranceLang } from '../utils/speak';
import { startFlute, stopFlute, setFluteMuted, isFluteMuted, duckFlute } from '../utils/flute';
import { createVoiceLoop } from '../utils/voiceLoop';
import { runLocalCommand } from '../utils/localCommands';
import { isAboutQuestion, aboutText } from '../utils/agentKnowledge';

/**
 * SafeHer AI Agent switch, one tap away on every page (owner
 * request, 2 Dec 2026: the toggle must ONLY switch the assistant
 * on — no chat panel opens, the typed chat lives on the /ai page).
 * One tap on the Krishna button turns the agent ON: the bansuri
 * tune starts and a continuous listening loop (utils/voiceLoop)
 * runs every spoken command right away — no confirmation card, no
 * re-tapping. A small status chip above the button shows what the
 * agent is doing (listening, speaking, working), carries the tiny
 * bansuri mute and voice-reply toggles, and — for the one action
 * that is not instant — the SOS 6-second countdown with its
 * Cancel button. Saying "stop" (or band karo / ruko), or tapping
 * the button again, turns the agent off and stops the tune.
 * Deterministic orders (theme, language, scroll, back, click by
 * name) run on-device via utils/localCommands before any server
 * call. Guests get the same voice agent for advice; account
 * actions ask them to sign in.
 */

const SOS_CANCEL_RE = /(cancel|ruko|rok do|band karo|mat bhejo|stop)/i;
const VOICE_STOP_RE = /(stop|band karo|ruko|chup|bas karo|बस करो)/i;
const SOS_COUNTDOWN_SECONDS = 6;

const FloatingAI = () => {
  const { user } = useAuth();
  const { t, language, setLanguage } = useTranslation();
  const { setTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pendingSlot, setPendingSlot] = useState(null);
  const [voiceOn, setVoiceOn] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState(false);
  const [showStopped, setShowStopped] = useState(false);
  const [caption, setCaption] = useState('');
  const [lastReply, setLastReply] = useState('');
  const [sosLeft, setSosLeft] = useState(null);
  const [voiceReplies, setVoiceReplies] = useState(() => {
    try { return localStorage.getItem('sh-agent-voice') !== 'off'; } catch { return true; }
  });
  const [fluteOn, setFluteOn] = useState(false);
  const [fluteMuted, setFluteMutedState] = useState(() => isFluteMuted());
  const silenceFlute = () => { stopFlute(); setFluteOn(false); };
  // The tune follows the agent: it plays while voice mode is on
  // and stops when the agent stops. The small chip button mutes
  // it at any time.
  const toggleFluteMute = () => {
    setFluteMutedState(setFluteMuted(!fluteMuted));
  };
  const loopRef = useRef(null);
  const midRef = useRef(0);
  const sosRef = useRef(null);
  const voiceOnRef = useRef(false);
  const lastVoiceRef = useRef(false);
  // Owner rule: the voice answers out loud only when the user is
  // asking something (or says batao / bolo / tell me). Commands
  // are obeyed silently. Set fresh by every handleCommand call.
  const askModeRef = useRef('silent');
  const voiceRepliesRef = useRef(voiceReplies);
  voiceRepliesRef.current = voiceReplies;
  const languageRef = useRef(language);
  languageRef.current = language;
  const handleCommandRef = useRef(null);
  // Live commands must never be dropped: on-device commands run
  // even while a server request is in flight, and anything else is
  // queued and run right after, in the order it was spoken.
  const loadingRef = useRef(false);
  const queueRef = useRef([]);
  // The language of the last thing the user said: replies are
  // spoken in that same language, whatever it was.
  const utterLangRef = useRef(null);
  const captionTimerRef = useRef(null);
  const onTranscriptRef = useRef(null);

  // The "stopped" note on the chip fades away on its own.
  useEffect(() => {
    if (!showStopped) return undefined;
    const id = setTimeout(() => setShowStopped(false), 3500);
    return () => clearTimeout(id);
  }, [showStopped]);

  const agentCtx = () => ({ navigate, setTheme, setLanguage });

  /** Speak a model reply when voice replies are on or the
   * conversation is voice-driven. Recognition pauses while the
   * reply is spoken (so the agent does not hear itself) and
   * resumes afterwards when voice mode is still on. The chip
   * shows the reply text while it is being spoken. */
  const pushModel = (content, opts = {}) => {
    setMessages((prev) => [...prev, { role: 'model', content }]);
    // The mode and language belong to the utterance that caused
    // this reply, not to whatever was said afterwards — a scroll
    // command spoken while an answer is on its way must not mute
    // or re-language that answer.
    const mode = opts.mode ?? askModeRef.current;
    const lang = opts.lang || utterLangRef.current || languageRef.current;
    if ((voiceRepliesRef.current || lastVoiceRef.current) && (opts.alwaysSpeak || mode !== 'silent')) {
      setLastReply(content);
      duckFlute(true);
      setSpeaking(true);
      loopRef.current?.stop();
      speak(content, lang, { full: mode === 'full' }).then(() => {
        duckFlute(false);
        setSpeaking(false);
        if (voiceOnRef.current) {
          setTimeout(() => { if (voiceOnRef.current) loopRef.current?.start(); }, 250);
        }
      });
    }
  };

  /** Run a proposal right away and report the result by voice. */
  const runProposal = async (proposal, mode, lang) => {
    const mid = ++midRef.current;
    setMessages((prev) => [...prev, { role: 'action', proposal, status: 'running', mid }]);
    const result = await executeAction(proposal, agentCtx());
    setMessages((prev) => prev.map((m) => (m.mid === mid ? { ...m, status: result.ok ? 'done' : 'failed' } : m)));
    pushModel(result.message, { mode, lang });
  };

  const cancelSosCountdown = (announce) => {
    const pending = sosRef.current;
    if (!pending) return;
    clearInterval(pending.interval);
    clearTimeout(pending.timeout);
    sosRef.current = null;
    setSosLeft(null);
    setMessages((prev) => prev.map((m) => (m.mid === pending.mid ? { ...m, status: 'cancelled' } : m)));
    if (announce) pushModel(t('aiActionCancelled'));
  };

  /** SOS is the one action that does not fire instantly: a short
   * countdown on the chip gives the user time to cancel an
   * accidental trigger, by tapping Cancel or by saying "cancel". */
  const startSosCountdown = (proposal, mode, lang) => {
    const mid = ++midRef.current;
    setMessages((prev) => [...prev, { role: 'action', proposal, status: 'countdown', mid, secondsLeft: SOS_COUNTDOWN_SECONDS }]);
    setSosLeft(SOS_COUNTDOWN_SECONDS);
    const startedAt = Date.now();
    const interval = setInterval(() => {
      const left = SOS_COUNTDOWN_SECONDS - Math.floor((Date.now() - startedAt) / 1000);
      setSosLeft(Math.max(0, left));
      setMessages((prev) => prev.map((m) => (m.mid === mid ? { ...m, secondsLeft: Math.max(0, left) } : m)));
    }, 250);
    const timeout = setTimeout(async () => {
      clearInterval(interval);
      sosRef.current = null;
      setSosLeft(null);
      setMessages((prev) => prev.map((m) => (m.mid === mid ? { ...m, status: 'running' } : m)));
      const result = await executeAction(proposal, agentCtx());
      setMessages((prev) => prev.map((m) => (m.mid === mid ? { ...m, status: result.ok ? 'done' : 'failed' } : m)));
      pushModel(result.message, { mode, lang });
    }, SOS_COUNTDOWN_SECONDS * 1000);
    sosRef.current = { mid, interval, timeout, mode, lang };
  };

  const dispatchProposal = (proposal, mode, lang) => {
    if (proposal.action === 'send_sos') startSosCountdown(proposal, mode, lang);
    else runProposal(proposal, mode, lang);
  };

  const handleCommand = async (rawText, opts = {}) => {
    const text = (rawText ?? '').trim();
    if (!text) return;
    lastVoiceRef.current = !!opts.viaVoice;
    const myMode = speakModeFor(text);
    const myLang = detectUtteranceLang(text);
    askModeRef.current = myMode;
    utterLangRef.current = myLang;
    // A pending SOS countdown is cancelled by any cancel-word message.
    if (sosRef.current && SOS_CANCEL_RE.test(text)) {
      setMessages((prev) => [...prev, { role: 'user', content: text }]);
      cancelSosCountdown(true);
      return;
    }
    setMessages((prev) => [...prev, { role: 'user', content: text }]);
    // Instant on-device commands (theme, language, scroll, back,
    // click by name) run before anything else — no server, no
    // model, and NOT blocked by a request already in flight.
    const local = runLocalCommand(text, { navigate, setTheme, setLanguage, t });
    if (local.handled) {
      if (local.reply) pushModel(local.reply, { mode: myMode, lang: myLang });
      return;
    }
    // "Tell me about SafeHer / the project / the features" is
    // answered instantly from the agent's own built-in knowledge —
    // the complete A-to-Z picture, spoken in full, no server wait.
    if (isAboutQuestion(text)) {
      askModeRef.current = 'full';
      pushModel(aboutText(myLang), { mode: 'full', lang: myLang });
      return;
    }
    // A server-bound command spoken while another is still running
    // is queued, never dropped; it runs as soon as the way is clear.
    if (loadingRef.current) {
      if (queueRef.current.length < 3) queueRef.current.push(text);
      return;
    }
    // Slot filling: the assistant asked for a missing detail (the
    // guardian's email). This reply belongs to that pending action,
    // which then runs right away.
    if (user && pendingSlot) {
      if (isCancelText(text)) {
        setPendingSlot(null);
        pushModel(t('aiCancelledNote'), { mode: myMode, lang: myLang });
        return;
      }
      const email = extractEmail(text);
      if (email) {
        const params = { ...pendingSlot.params, email };
        const rel = relationshipFrom(text);
        if (rel) params.relationship = rel;
        const proposal = { action: pendingSlot.action, params };
        setPendingSlot(null);
        dispatchProposal(proposal, myMode, myLang);
      } else {
        pushModel(t('aiAskEmailAgain'), { alwaysSpeak: true, lang: myLang });
      }
      return;
    }
    loadingRef.current = true;
    setLoading(true);
    try {
      if (user) {
        let proposal = null;
        try {
          const act = await chatService.proposeAction(text);
          if (act?.success) proposal = act.proposal;
        } catch (e) { /* fall through to a normal answer */ }
        if (proposal) {
          if (proposal.needsInput === 'email') {
            setPendingSlot({ action: proposal.action, params: proposal.params || {} });
            pushModel(t('aiAskGuardianEmail'), { alwaysSpeak: true, lang: myLang });
            return;
          }
          dispatchProposal(proposal, myMode, myLang);
          return;
        }
        const res = await chatService.sendChatMessage(text);
        if (res.success) pushModel(res.reply, { mode: myMode, lang: myLang });
      } else {
        const history = messages.filter((m) => m.role === 'user' || m.role === 'model').slice(-6);
        const res = await chatService.guestChatMessage(text, history);
        if (res.success) pushModel(res.reply, { mode: myMode, lang: myLang });
      }
    } catch (e) {
      pushModel('Sorry, I could not answer just now. Please try again. In an emergency, call 112.', { mode: myMode, lang: myLang });
    } finally {
      setLoading(false);
      loadingRef.current = false;
      const next = queueRef.current.shift();
      if (next) setTimeout(() => handleCommandRef.current?.(next, { viaVoice: lastVoiceRef.current }), 30);
    }
  };
  handleCommandRef.current = handleCommand;

  const voiceSupported = typeof window !== 'undefined'
    && !!(window.SpeechRecognition || window.webkitSpeechRecognition);

  const ensureLoop = () => {
    if (!loopRef.current) {
      loopRef.current = createVoiceLoop({
        lang: () => utterLangRef.current || languageRef.current,
        onInterim: (txt) => setCaption(txt),
        onFinal: (text) => onTranscriptRef.current?.(text),
        onError: () => {
          voiceOnRef.current = false;
          setVoiceOn(false);
          setVoiceError(true);
        },
      });
    }
    return loopRef.current;
  };

  const turnVoiceOff = (note = true) => {
    voiceOnRef.current = false;
    setVoiceOn(false);
    loopRef.current?.stop();
    stopSpeaking();
    setSpeaking(false);
    setCaption('');
    silenceFlute();
    if (note) setShowStopped(true);
  };

  const turnVoiceOn = () => {
    if (startFlute()) setFluteOn(true);
    setShowStopped(false);
    setVoiceError(false);
    if (ensureLoop().start()) {
      voiceOnRef.current = true;
      setVoiceOn(true);
      lastVoiceRef.current = true;
    } else {
      silenceFlute();
      setVoiceError(true);
    }
  };

  /** One spoken phrase in: a stop phrase ends voice mode (it is not
   * a command), a cancel word during the SOS countdown cancels the
   * SOS, everything else runs through the normal command pipeline. */
  const onTranscript = (text) => {
    lastVoiceRef.current = true;
    setCaption(text);
    if (captionTimerRef.current) clearTimeout(captionTimerRef.current);
    captionTimerRef.current = setTimeout(() => setCaption(''), 3000);
    if (sosRef.current && SOS_CANCEL_RE.test(text)) {
      handleCommandRef.current?.(text, { viaVoice: true });
      return;
    }
    if (VOICE_STOP_RE.test(text)) {
      turnVoiceOff();
      return;
    }
    handleCommandRef.current?.(text, { viaVoice: true });
  };
  onTranscriptRef.current = onTranscript;

  // The toggle itself: one tap switches the agent on, the next
  // tap (or saying "stop") switches it off. Nothing else opens.
  const onFabClick = () => {
    if (voiceOn) { turnVoiceOff(); return; }
    turnVoiceOn();
  };

  // Leaving the page stops recognition, speech and the tune.
  useEffect(() => () => {
    loopRef.current?.stop();
    stopSpeaking();
    stopFlute();
  }, []);

  const toggleVoiceReplies = () => {
    setVoiceReplies((v) => {
      const next = !v;
      try { localStorage.setItem('sh-agent-voice', next ? 'on' : 'off'); } catch { /* noop */ }
      if (!next) stopSpeaking();
      return next;
    });
  };

  // On the full AI page the assistant is already open full-screen;
  // the floating switch would only get in the way there.
  if (location.pathname === '/ai') return null;

  const chipVisible = sosLeft !== null || speaking || loading || voiceOn || showStopped || voiceError || !voiceSupported;
  const chipText = (!voiceSupported || voiceError)
    ? t('aiVoiceUnsupported')
    : speaking
      ? t('aiSpeaking')
      : loading
        ? t('aiWorking')
        : voiceOn
          ? `${t('aiListening')} · ${t('aiStopHint')}`
          : t('aiVoiceStopped');

  return (
    <>
      {/* Status chip: what the agent is doing, the SOS countdown
          with its Cancel button, and the two tiny toggles. */}
      {chipVisible && (
        <div className="fixed z-[1550] bottom-[5.75rem] right-5 max-w-[82vw] sm:max-w-[340px] flex items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-2xl shadow-2xl border border-white/10"
          style={{ background: 'var(--bg-surface)' }}>
          {sosLeft !== null ? (
            <>
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse shrink-0" />
              <p className="text-[11px] font-bold text-red-400 leading-snug">
                {t('aiSosCountdown').replace('{seconds}', String(sosLeft))}
              </p>
              <button onClick={() => cancelSosCountdown(true)} className="btn-secondary py-1 px-2.5 text-[11px] shrink-0">{t('aiCancelBtn')}</button>
            </>
          ) : (
            <>
              {loading
                ? <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" style={{ color: 'var(--brand)' }} />
                : <span className={`w-2 h-2 rounded-full shrink-0 ${voiceOn ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'}`} />}
              <p className="text-[11px] leading-snug line-clamp-2" style={{ color: 'var(--text-secondary)' }}>{chipText}</p>
              <button onClick={toggleFluteMute} className="p-1.5 rounded-full hover:bg-white/10 shrink-0" style={{ color: 'var(--text-secondary)', opacity: fluteMuted ? 0.45 : 1 }} aria-label={fluteMuted ? t('aiFluteUnmute') : t('aiFluteMute')} title={fluteMuted ? t('aiFluteUnmute') : t('aiFluteMute')}>
                <Music className="w-3.5 h-3.5" />
              </button>
              <button onClick={toggleVoiceReplies} className="p-1.5 rounded-full hover:bg-white/10 shrink-0" style={{ color: 'var(--text-secondary)' }} aria-label={t('aiVoiceReplies')} title={t('aiVoiceReplies')}>
                {voiceReplies ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
            </>
          )}
        </div>
      )}

      {/* Live caption at the bottom of the screen: what the agent
          is hearing, word for word, so the user can see at a
          glance whether it heard them right. */}
      {voiceOn && caption && (
        <div className="fixed z-[1540] bottom-5 left-4 right-[5.75rem] sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[min(420px,90vw)] pointer-events-none">
          <p className="text-center text-xs leading-snug px-3 py-1.5 rounded-full shadow-lg truncate" style={{ background: 'rgba(10,6,24,0.78)', color: '#fff' }}>{caption}</p>
        </div>
      )}

      {/* The agent switch: tap = on, tap again = off. */}
      <button
        onClick={onFabClick}
        className="fixed z-[1560] bottom-5 right-5 w-14 h-14 rounded-full shadow-2xl overflow-hidden ring-2 ring-fuchsia-400/60 hover:scale-105 active:scale-95 transition-transform ai-fab-halo"
        aria-label={voiceOn ? 'Turn SafeHer AI off' : 'Turn SafeHer AI on'}
        title="SafeHer AI"
      >
        <AiAvatar gender={user?.gender} size={56} alive bare playing={fluteOn && !fluteMuted} />
        {voiceOn && <span className="absolute top-1 right-1 w-3 h-3 rounded-full bg-emerald-400 animate-pulse ring-2 ring-white/70" />}
        {voiceOn && (
          <span className="absolute bottom-1 left-1 w-5 h-5 rounded-full flex items-center justify-center text-white" style={{ background: 'rgba(220,38,38,.9)' }}>
            <Mic className="w-3 h-3" />
          </span>
        )}
      </button>
    </>
  );
};

export default FloatingAI;
