import { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { X, Loader2, PhoneCall, Mic, Volume2, VolumeX, Music } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { useAuth } from '../hooks/useAuth';
import { useTranslation } from '../context/i18nContext';
import { useTheme } from '../context/ThemeContext';
import * as chatService from '../services/chatService';
import AiAvatar from './AiAvatar';
import { describeAction, executeAction } from '../utils/aiActions';
import { extractEmail, isCancelText, relationshipFrom } from '../utils/aiSlot';
import { speak, stopSpeaking } from '../utils/speak';
import { startFlute, stopFlute, setFluteMuted, isFluteMuted, duckFlute } from '../utils/flute';
import { createVoiceLoop } from '../utils/voiceLoop';

/**
 * SafeHer AI Agent, one tap away on every page (owner request,
 * 1 Dec 2026; upgraded 2 Dec 2026 to a voice agent). The floating
 * panel is VOICE-ONLY: one tap on the big mic starts a continuous
 * listening loop (utils/voiceLoop) and every spoken command runs
 * right away through the real APIs — no confirmation card, no
 * re-tapping the mic. Saying "stop" (or band karo / ruko) ends
 * voice mode. An SOS is the one exception: it starts a 6-second
 * countdown the user can cancel by tapping Cancel or by saying
 * "cancel". Replies are spoken back when voice replies are on
 * (recognition pauses while the agent speaks). The typed chat
 * lives on the full /ai page. Guests still get advice and guidance
 * here; account actions ask them to sign in, and Guest SOS stays
 * one tap away.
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
  const [open, setOpen] = useState(false);
  const openRef = useRef(false);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pendingSlot, setPendingSlot] = useState(null);
  const [voiceOn, setVoiceOn] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState(false);
  const [showStopped, setShowStopped] = useState(false);
  const [voiceReplies, setVoiceReplies] = useState(() => {
    try { return localStorage.getItem('sh-agent-voice') !== 'off'; } catch { return true; }
  });
  const [fluteOn, setFluteOn] = useState(false);
  const [fluteMuted, setFluteMutedState] = useState(() => isFluteMuted());
  const silenceFlute = () => { stopFlute(); setFluteOn(false); };
  // The tune follows the agent: it plays while voice mode is on
  // and stops when the agent stops. The picture tap only toggles
  // it manually while the agent is off; the small header button
  // mutes it at any time.
  const toggleFlute = () => {
    if (voiceOnRef.current) return;
    if (fluteOn) { silenceFlute(); return; }
    if (startFlute()) setFluteOn(true);
  };
  const toggleFluteMute = () => {
    setFluteMutedState(setFluteMuted(!fluteMuted));
  };
  const endRef = useRef(null);
  const listRef = useRef(null);
  const loopRef = useRef(null);
  const midRef = useRef(0);
  const sosRef = useRef(null);
  const voiceOnRef = useRef(false);
  const lastVoiceRef = useRef(false);
  const voiceRepliesRef = useRef(voiceReplies);
  voiceRepliesRef.current = voiceReplies;
  const languageRef = useRef(language);
  languageRef.current = language;
  const handleCommandRef = useRef(null);
  const onTranscriptRef = useRef(null);

  // On open, start from the first message, fully visible.
  useEffect(() => {
    if (open && listRef.current) listRef.current.scrollTop = 0;
  }, [open ]);
  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const agentCtx = () => ({ navigate, setTheme, setLanguage });

  /** Append a model reply; speak it when voice replies are on or the
   * conversation is voice-driven. Recognition pauses while the reply
   * is spoken (so the agent does not hear itself) and resumes
   * afterwards when voice mode is still on. */
  const pushModel = (content) => {
    setMessages((prev) => [...prev, { role: 'model', content }]);
    if (voiceRepliesRef.current || lastVoiceRef.current) {
      duckFlute(true);
      setSpeaking(true);
      loopRef.current?.stop();
      speak(content, languageRef.current).then(() => {
        duckFlute(false);
        setSpeaking(false);
        if (voiceOnRef.current) {
          setTimeout(() => { if (voiceOnRef.current) loopRef.current?.start(); }, 250);
        }
      });
    }
  };

  /** Run a proposal right away and report the result in the chat. */
  const runProposal = async (proposal) => {
    const mid = ++midRef.current;
    setMessages((prev) => [...prev, { role: 'action', proposal, status: 'running', mid }]);
    const result = await executeAction(proposal, agentCtx());
    setMessages((prev) => prev.map((m) => (m.mid === mid ? { ...m, status: result.ok ? 'done' : 'failed' } : m)));
    pushModel(result.message);
  };

  const cancelSosCountdown = (announce) => {
    const pending = sosRef.current;
    if (!pending) return;
    clearInterval(pending.interval);
    clearTimeout(pending.timeout);
    sosRef.current = null;
    setMessages((prev) => prev.map((m) => (m.mid === pending.mid ? { ...m, status: 'cancelled' } : m)));
    if (announce) pushModel(t('aiActionCancelled'));
  };

  /** SOS is the one action that does not fire instantly: a short
   * countdown gives the user time to cancel an accidental trigger. */
  const startSosCountdown = (proposal) => {
    const mid = ++midRef.current;
    setMessages((prev) => [...prev, { role: 'action', proposal, status: 'countdown', mid, secondsLeft: SOS_COUNTDOWN_SECONDS }]);
    const startedAt = Date.now();
    const interval = setInterval(() => {
      const left = SOS_COUNTDOWN_SECONDS - Math.floor((Date.now() - startedAt) / 1000);
      setMessages((prev) => prev.map((m) => (m.mid === mid ? { ...m, secondsLeft: Math.max(0, left) } : m)));
    }, 250);
    const timeout = setTimeout(async () => {
      clearInterval(interval);
      sosRef.current = null;
      setMessages((prev) => prev.map((m) => (m.mid === mid ? { ...m, status: 'running' } : m)));
      const result = await executeAction(proposal, agentCtx());
      setMessages((prev) => prev.map((m) => (m.mid === mid ? { ...m, status: result.ok ? 'done' : 'failed' } : m)));
      pushModel(result.message);
    }, SOS_COUNTDOWN_SECONDS * 1000);
    sosRef.current = { mid, interval, timeout };
  };

  const dispatchProposal = (proposal) => {
    if (proposal.action === 'send_sos') startSosCountdown(proposal);
    else runProposal(proposal);
  };

  const handleCommand = async (rawText, opts = {}) => {
    const text = (rawText ?? '').trim();
    if (!text || loading) return;
    lastVoiceRef.current = !!opts.viaVoice;
    // A pending SOS countdown is cancelled by any cancel-word message.
    if (sosRef.current && SOS_CANCEL_RE.test(text)) {
      setMessages((prev) => [...prev, { role: 'user', content: text }]);
      cancelSosCountdown(true);
      return;
    }
    setMessages((prev) => [...prev, { role: 'user', content: text }]);
    // Slot filling: the assistant asked for a missing detail (the
    // guardian's email). This reply belongs to that pending action,
    // which then runs right away.
    if (user && pendingSlot) {
      if (isCancelText(text)) {
        setPendingSlot(null);
        pushModel(t('aiCancelledNote'));
        return;
      }
      const email = extractEmail(text);
      if (email) {
        const params = { ...pendingSlot.params, email };
        const rel = relationshipFrom(text);
        if (rel) params.relationship = rel;
        const proposal = { action: pendingSlot.action, params };
        setPendingSlot(null);
        dispatchProposal(proposal);
      } else {
        pushModel(t('aiAskEmailAgain'));
      }
      return;
    }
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
            pushModel(t('aiAskGuardianEmail'));
            return;
          }
          dispatchProposal(proposal);
          return;
        }
        const res = await chatService.sendChatMessage(text);
        if (res.success) pushModel(res.reply);
      } else {
        const history = messages.filter((m) => m.role === 'user' || m.role === 'model').slice(-6);
        const res = await chatService.guestChatMessage(text, history);
        if (res.success) pushModel(res.reply);
      }
    } catch (e) {
      pushModel('Sorry, I could not answer just now. Please try again. In an emergency, call 112.');
    } finally {
      setLoading(false);
    }
  };
  handleCommandRef.current = handleCommand;

  const voiceSupported = typeof window !== 'undefined'
    && !!(window.SpeechRecognition || window.webkitSpeechRecognition);

  const ensureLoop = () => {
    if (!loopRef.current) {
      loopRef.current = createVoiceLoop({
        lang: () => languageRef.current,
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
    silenceFlute();
    if (note) setShowStopped(true);
  };

  const turnVoiceOn = () => {
    setShowStopped(false);
    setVoiceError(false);
    if (ensureLoop().start()) {
      voiceOnRef.current = true;
      setVoiceOn(true);
      lastVoiceRef.current = true;
      if (startFlute()) setFluteOn(true);
    } else {
      setVoiceError(true);
    }
  };

  /** One spoken phrase in: a stop phrase ends voice mode (it is not
   * a command), a cancel word during the SOS countdown cancels the
   * SOS, everything else runs through the normal command pipeline. */
  const onTranscript = (text) => {
    lastVoiceRef.current = true;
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

  const onMicClick = () => {
    if (voiceOn) { turnVoiceOff(); return; }
    turnVoiceOn();
  };

  // Leaving the page stops recognition and speech for good.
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

  const closePanel = () => {
    openRef.current = false;
    turnVoiceOff(false);
    stopSpeaking();
    silenceFlute();
    setOpen(false);
  };

  // One tap on the Krishna button opens the panel AND switches the
  // assistant on: the bansuri starts with it and keeps playing
  // (the header figure rocks with the flute) until the agent stops.
  const openPanel = () => {
    openRef.current = true;
    setOpen(true);
    if (!voiceOnRef.current) turnVoiceOn();
  };

  const voiceStatus = (!voiceSupported || voiceError)
    ? t('aiVoiceUnsupported')
    : speaking
      ? t('aiSpeaking')
      : voiceOn
        ? `${t('aiListening')} · ${t('aiStopHint')}`
        : showStopped
          ? t('aiVoiceStopped')
          : t('aiTapToTalk');

  // On the full AI page the assistant is already open full-screen;
  // the floating button would cover the page's own Send button.
  if (location.pathname === '/ai') return null;

  const quickChips = user
    ? ['I feel unsafe', 'Add a guardian', 'Start a journey', 'Nearest hospital']
    : ['I need help', 'How do I sign up?', 'What is Guest SOS?', 'Emergency numbers'];

  return (
    <>
      {open && (
        <div className="fixed z-[1550] bottom-24 right-4 left-4 sm:left-auto sm:w-[384px] flex flex-col rounded-3xl overflow-hidden shadow-2xl border border-white/10"
          style={{ height: 'min(560px, 72vh)', background: 'var(--bg-surface)' }}>
          {/* Header */}
          <div className="flex items-center gap-3 px-4 py-3 shrink-0" style={{ background: 'linear-gradient(135deg, rgba(217,70,239,.18), rgba(124,58,237,.18))' }}>
            <AiAvatar gender={user?.gender} size={38} typing={loading} alive playing={fluteOn && !fluteMuted} onTap={toggleFlute} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-extrabold leading-tight" style={{ color: 'var(--text-primary)' }}>
                {t('aiAgentTitle')} {!user && <span className="ml-1 text-[9px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 font-bold uppercase tracking-wider">{t('aiGuestBadge')}</span>}
              </p>
              <p className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>{t('aiPanelSub')}</p>
            </div>
            <button onClick={toggleFluteMute} className="p-1.5 rounded-full hover:bg-white/10" style={{ color: 'var(--text-secondary)', opacity: fluteMuted ? 0.45 : 1 }} aria-label={fluteMuted ? t('aiFluteUnmute') : t('aiFluteMute')} title={fluteMuted ? t('aiFluteUnmute') : t('aiFluteMute')}>
              <Music className="w-4 h-4" />
            </button>
            <button onClick={toggleVoiceReplies} className="p-1.5 rounded-full hover:bg-white/10" style={{ color: 'var(--text-secondary)' }} aria-label={t('aiVoiceReplies')} title={t('aiVoiceReplies')}>
              {voiceReplies ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            </button>
            <button onClick={closePanel} className="p-1.5 rounded-full hover:bg-white/10" style={{ color: 'var(--text-secondary)' }} aria-label="Close AI chat">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-4 py-2 text-[10px] shrink-0 border-b border-white/5" style={{ color: 'var(--text-secondary)', background: 'var(--bg-surface)' }}>
            {t('aiDisclaimerShort')}
          </div>
          {!user && (
            <div className="px-4 py-2 text-[11px] shrink-0 flex items-center justify-between gap-2" style={{ background: 'rgba(245,158,11,.08)', color: 'var(--text-secondary)' }}>
              <span className="leading-snug">{t('aiGuestHint')}</span>
              <Link to="/guest-sos" onClick={() => setOpen(false)} className="shrink-0 inline-flex items-center gap-1 font-bold text-red-400 underline">
                <PhoneCall className="w-3.5 h-3.5" /> Guest SOS
              </Link>
            </div>
          )}

          {/* Messages */}
          <div ref={listRef} className="flex-1 overflow-y-auto p-3 space-y-3">
            {messages.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-center gap-3 py-4">
                <p className="text-xs max-w-[240px]" style={{ color: 'var(--text-secondary)' }}>{t('aiAgentHint')}</p>
                <div className="flex flex-wrap justify-center gap-1.5 px-2">
                  {quickChips.map((chip) => (
                    <button key={chip} onClick={() => handleCommand(chip)}
                      className="text-[11px] px-2.5 py-1.5 rounded-full border border-fuchsia-500/30 bg-fuchsia-500/10 font-semibold" style={{ color: 'var(--brand)' }}>
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((msg, i) => {
              if (msg.role === 'action') {
                return (
                  <div key={i} className="flex gap-2">
                    <AiAvatar gender={user?.gender} size={26} />
                    <div className="p-3 rounded-2xl rounded-tl-none text-xs max-w-[85%]" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-muted)', color: 'var(--text-primary)' }}>
                      <p className="font-semibold leading-relaxed">{describeAction(msg.proposal, t)}</p>
                      {msg.status === 'countdown' && (
                        <>
                          <p className="mt-1 font-semibold text-red-400">{t('aiSosCountdown').replace('{seconds}', String(msg.secondsLeft ?? SOS_COUNTDOWN_SECONDS))}</p>
                          <div className="flex gap-2 mt-2">
                            <button onClick={() => cancelSosCountdown(true)} className="btn-secondary py-1.5 px-3 text-[11px]">{t('aiCancelBtn')}</button>
                          </div>
                        </>
                      )}
                      {msg.status === 'running' && <p className="mt-1.5 inline-flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}><Loader2 className="w-3 h-3 animate-spin" /> {t('aiWorking')}</p>}
                      {msg.status === 'done' && <p className="mt-1.5 font-bold text-emerald-400">✓ Done</p>}
                      {msg.status === 'failed' && <p className="mt-1.5 font-bold text-red-400">✕ Could not be done</p>}
                      {msg.status === 'cancelled' && <p className="mt-1.5" style={{ color: 'var(--text-secondary)' }}>{t('aiActionCancelled')}</p>}
                    </div>
                  </div>
                );
              }
              const isModel = msg.role === 'model';
              return (
                <div key={i} className={`flex gap-2 ${isModel ? '' : 'flex-row-reverse'}`}>
                  {isModel && <AiAvatar gender={user?.gender} size={26} />}
                  <div className={`p-3 rounded-2xl text-xs leading-relaxed max-w-[85%] ${isModel ? 'rounded-tl-none markdown-body prose prose-invert max-w-none' : 'rounded-tr-none text-white font-medium'}`}
                    style={isModel ? { background: 'var(--bg-surface)', border: '1px solid var(--border-muted)', color: 'var(--text-primary)' } : { background: 'linear-gradient(135deg,#9333ea,#c026d3)' }}>
                    {isModel ? <ReactMarkdown>{msg.content}</ReactMarkdown> : <p className="whitespace-pre-line">{msg.content}</p>}
                  </div>
                </div>
              );
            })}
            {loading && (
              <div className="flex gap-2 items-center">
                <AiAvatar gender={user?.gender} size={26} typing />
                <span className="inline-flex gap-1 p-3 rounded-2xl rounded-tl-none" style={{ background: 'var(--bg-surface)' }}>
                  <span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" />
                </span>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Voice-only footer: one big mic button. Tap once and the
              agent keeps listening; say "stop" or tap again to end. */}
          <div className="p-3 shrink-0 flex flex-col items-center gap-1.5 border-t border-white/5" style={{ background: 'var(--bg-surface)' }}>
            <button type="button" onClick={onMicClick}
              className="relative w-14 h-14 rounded-full inline-flex items-center justify-center text-white shadow-lg transition-transform hover:scale-105 active:scale-95"
              style={{ background: voiceOn ? '#dc2626' : 'linear-gradient(135deg,#d946ef,#7c3aed)' }}
              aria-label="Voice input">
              {voiceOn && <span className="absolute inset-0 rounded-full animate-ping" style={{ background: 'rgba(220,38,38,.35)' }} />}
              <Mic className="w-6 h-6 relative" />
            </button>
            <p className="text-[11px] text-center leading-snug" style={{ color: 'var(--text-secondary)' }}>{voiceStatus}</p>
          </div>
        </div>
      )}

      {/* Floating button */}
      <button
        onClick={() => (open ? closePanel() : openPanel())}
        className="fixed z-[1560] bottom-5 right-5 w-14 h-14 rounded-full shadow-2xl overflow-hidden ring-2 ring-fuchsia-400/60 hover:scale-105 active:scale-95 transition-transform ai-fab-halo"
        aria-label={open ? 'Close SafeHer AI' : 'Open SafeHer AI'}
        title="SafeHer AI"
      >
        {open ? (
          <span className="w-full h-full flex items-center justify-center text-white" style={{ background: 'linear-gradient(135deg,#d946ef,#7c3aed)' }}>
            <X className="w-6 h-6" />
          </span>
        ) : (
          <AiAvatar gender={user?.gender} size={56} alive bare />
        )}
      </button>
    </>
  );
};

export default FloatingAI;
