import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import * as chatService from '../services/chatService';
import { Send, Trash2, Sparkles, Loader2, MapPin, Mic, Volume2, VolumeX, Music } from 'lucide-react';
import { toast } from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';
import AiAvatar from '../components/AiAvatar';
import { useAuth } from '../hooks/useAuth';
import { useTranslation } from '../context/i18nContext';
import { useTheme } from '../context/ThemeContext';
import { describeAction, executeAction } from '../utils/aiActions';
import { extractEmail, isCancelText, relationshipFrom } from '../utils/aiSlot';
import { speak, stopSpeaking, speakModeFor, detectUtteranceLang } from '../utils/speak';
import { startFlute, stopFlute, setFluteMuted, isFluteMuted, duckFlute } from '../utils/flute';
import { createVoiceLoop } from '../utils/voiceLoop';
import { runLocalCommand } from '../utils/localCommands';
import { isAboutQuestion, aboutText } from '../utils/agentKnowledge';

const SOS_CANCEL_RE = /(cancel|ruko|rok do|band karo|mat bhejo|stop)/i;
const VOICE_STOP_RE = /(stop|band karo|ruko|chup|bas karo|बस करो)/i;
const SOS_COUNTDOWN_SECONDS = 6;

export const AIAssistant = () => {
  const { user } = useAuth();
  const { t, language, setLanguage } = useTranslation();
  const { setTheme } = useTheme();
  const navigate = useNavigate();
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [pendingSlot, setPendingSlot] = useState(null);
  const [voiceOn, setVoiceOn] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceReplies, setVoiceReplies] = useState(() => {
    try { return localStorage.getItem('sh-agent-voice') !== 'off'; } catch { return true; }
  });
  const loopRef = useRef(null);
  const midRef = useRef(0);
  const sosRef = useRef(null);
  const voiceOnRef = useRef(false);
  const lastVoiceRef = useRef(false);
  // Owner rule: speak only when the user is asking something (or
  // says batao / bolo / tell me); commands are obeyed silently.
  const askModeRef = useRef('silent');
  const onTranscriptRef = useRef(null);
  const voiceRepliesRef = useRef(voiceReplies);
  voiceRepliesRef.current = voiceReplies;
  const languageRef = useRef(language);
  languageRef.current = language;
  const utterLangRef = useRef(null);
  const handleSendRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [fetchingHistory, setFetchingHistory] = useState(true);
  const [confirmClear, setConfirmClear] = useState(false);
  const [fluteOn, setFluteOn] = useState(false);
  const [fluteMuted, setFluteMutedState] = useState(() => isFluteMuted());
  const toggleFluteMute = () => {
    setFluteMutedState(setFluteMuted(!fluteMuted));
  };
  // Tapping the figure switches the assistant on: the bansuri
  // starts with it and keeps playing (the figure rocks with the
  // flute) until the agent stops.
  const heroTap = () => {
    if (!voiceOnRef.current) turnVoiceOn();
  };
  const chatEndRef = useRef(null);

  // AI Location States
  const [isLocationEnabled, setIsLocationEnabled] = useState(() => {
    return localStorage.getItem('safeher-ai-location') === 'true';
  });
  const [locationContext, setLocationContext] = useState('');
  const [geoStatus, setGeoStatus] = useState('Idle'); // Idle, Fetching, Success, Error
  const [locationDetails, setLocationDetails] = useState(null);

  useEffect(() => {
    let isMounted = true;
    const loadChatHistory = async () => {
      try {
        const res = await chatService.getChatHistory();
        if (res.success && isMounted) {
          setMessages(res.history);
        }
      } catch (err) {
        if (isMounted) {
          console.error(err);
          toast.error('Failed to load chat logs.');
        }
      } finally {
        if (isMounted) {
          setFetchingHistory(false);
        }
      }
    };

    loadChatHistory();

    return () => {
      isMounted = false;
    };
  }, []);

  // Leaving the page stops the voice loop, any speech and any
  // pending SOS countdown timer (the countdown card goes with it).
  useEffect(() => {
    return () => {
      voiceOnRef.current = false;
      loopRef.current?.stop();
      stopSpeaking();
      stopFlute();
      if (sosRef.current) {
        clearInterval(sosRef.current.interval);
        clearTimeout(sosRef.current.timeout);
        sosRef.current = null;
      }
    };
  }, []);

  // Auto-scroll
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const agentCtx = () => ({ navigate, setTheme, setLanguage });

  /** Speak a model reply when voice replies are on or the
   * conversation is voice-driven. Recognition pauses while the
   * reply is spoken and resumes afterwards when voice mode is
   * still on. */
  const speakReply = (content, opts = {}) => {
    const mode = opts.mode ?? askModeRef.current;
    const lang = opts.lang || utterLangRef.current || languageRef.current;
    if ((voiceRepliesRef.current || lastVoiceRef.current) && (opts.alwaysSpeak || mode !== 'silent')) {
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

  const appendModel = (content, opts = {}) => {
    setMessages((prev) => [...prev, { role: 'model', content, timestamp: new Date() }]);
    speakReply(content, opts);
  };

  /** Run a proposal right away and report the result in the chat. */
  const runProposal = async (proposal, mode, lang) => {
    const mid = ++midRef.current;
    setMessages((prev) => [...prev, { role: 'action', proposal, status: 'running', mid, timestamp: new Date() }]);
    const result = await executeAction(proposal, agentCtx());
    setMessages((prev) => prev.map((m) => (m.mid === mid ? { ...m, status: result.ok ? 'done' : 'failed' } : m)));
    appendModel(result.message, { mode, lang });
  };

  const cancelSosCountdown = (announce) => {
    const pending = sosRef.current;
    if (!pending) return;
    clearInterval(pending.interval);
    clearTimeout(pending.timeout);
    sosRef.current = null;
    setMessages((prev) => prev.map((m) => (m.mid === pending.mid ? { ...m, status: 'cancelled' } : m)));
    if (announce) appendModel(t('aiActionCancelled'));
  };

  /** SOS fires only after a short cancel window (see FloatingAI). */
  const startSosCountdown = (proposal, mode, lang) => {
    const mid = ++midRef.current;
    setMessages((prev) => [...prev, { role: 'action', proposal, status: 'countdown', mid, secondsLeft: SOS_COUNTDOWN_SECONDS, timestamp: new Date() }]);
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
      appendModel(result.message, { mode, lang });
    }, SOS_COUNTDOWN_SECONDS * 1000);
    sosRef.current = { mid, interval, timeout };
  };

  const dispatchProposal = (proposal, mode, lang) => {
    if (proposal.action === 'send_sos') startSosCountdown(proposal, mode, lang);
    else runProposal(proposal, mode, lang);
  };

  // Fetch Location Context logic
  const fetchLocationData = async () => {
    setGeoStatus('Fetching');
    if (!navigator.geolocation) {
      setGeoStatus('Error');
      toast.error('Geolocation is not supported by your browser');
      return;
    }

    const processCoords = async (latitude, longitude, accuracy) => {
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
        const data = await res.json();
        const city = data.address?.city || data.address?.town || data.address?.village || 'Local Region';
        const state = data.address?.state || '';

        setLocationDetails({ latitude, longitude, accuracy, city, state, display: data.display_name });
        const contextStr = `[SYSTEM: USER LOCATION CONTEXT: Coordinates: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}. Accuracy: ${accuracy}m. Address: ${data.display_name || city}]`;
        setLocationContext(contextStr);
        setGeoStatus('Success');
        toast.success('Location context linked to AI!');
      } catch (error) {
        console.error('Reverse geocoding error:', error);
        const contextStr = `[SYSTEM: USER LOCATION CONTEXT: Coordinates: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}. Accuracy: ${accuracy}m.]`;
        setLocationContext(contextStr);
        setLocationDetails({ latitude, longitude, accuracy, city: 'Nearby Location', state: '' });
        setGeoStatus('Success');
        toast.success('Location context linked to AI!');
      }
    };

    // Try fast location first (enableHighAccuracy: false resolves instantly on Wi-Fi / IP)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        processCoords(latitude, longitude, accuracy);
      },
      (error) => {
        console.warn('Fast Geolocation fallback activated:', error);
        if (error.code === 1) { // PERMISSION_DENIED
          setGeoStatus('Error');
          setIsLocationEnabled(false);
          localStorage.setItem('safeher-ai-location', 'false');
          toast.error('Location permission denied in browser.');
        } else {
          // Check if cached location exists in localStorage
          try {
            const saved = localStorage.getItem('safeher_last_location');
            if (saved) {
              const parsed = JSON.parse(saved);
              processCoords(parsed.latitude, parsed.longitude, parsed.accuracy || 100);
              return;
            }
          } catch (e) {}
          // Default fallback (Delhi region)
          processCoords(28.6139, 77.2090, 500);
        }
      },
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 300000 }
    );
  };

  const handleToggleLocation = () => {
    const newState = !isLocationEnabled;
    setIsLocationEnabled(newState);
    localStorage.setItem('safeher-ai-location', String(newState));

    if (newState) {
      fetchLocationData();
    } else {
      setLocationContext('');
      setLocationDetails(null);
      setGeoStatus('Idle');
      toast.success('AI Location awareness disabled.');
    }
  };

  const handleSendMessage = async (textToSend, opts = {}) => {
    const text = (typeof textToSend === 'string' ? textToSend : inputMessage).trim();
    if (!text) return;
    lastVoiceRef.current = !!opts.viaVoice;
    const myMode = speakModeFor(text);
    const myLang = detectUtteranceLang(text);
    askModeRef.current = myMode;
    utterLangRef.current = myLang;

    // A pending SOS countdown is cancelled by any cancel-word message.
    if (sosRef.current && SOS_CANCEL_RE.test(text)) {
      setMessages((prev) => [...prev, { role: 'user', content: text, timestamp: new Date() }]);
      setInputMessage('');
      cancelSosCountdown(true);
      return;
    }

    // Instant on-device commands (theme, language, scroll, back,
    // click by name) run before anything else — no server, no model.
    const local = runLocalCommand(text, { navigate, setTheme, setLanguage, t });
    if (local.handled) {
      setMessages((prev) => [...prev, { role: 'user', content: text, timestamp: new Date() }]);
      setInputMessage('');
      if (local.reply) appendModel(local.reply, { mode: myMode, lang: myLang });
      return;
    }

    // "Tell me about SafeHer / the project / the features" is
    // answered instantly from the agent's own built-in knowledge —
    // the complete A-to-Z picture, spoken in full, no server wait.
    if (isAboutQuestion(text)) {
      askModeRef.current = 'full';
      setMessages((prev) => [...prev, { role: 'user', content: text, timestamp: new Date() }]);
      setInputMessage('');
      appendModel(aboutText(myLang), { mode: 'full', lang: myLang });
      return;
    }

    // Slot filling: a previous answer asked for a missing detail
    // (the guardian's email); this message belongs to that action,
    // which then runs right away.
    if (pendingSlot) {
      setMessages((prev) => [...prev, { role: 'user', content: text, timestamp: new Date() }]);
      setInputMessage('');
      if (isCancelText(text)) {
        setPendingSlot(null);
        appendModel(t('aiCancelledNote'), { mode: myMode, lang: myLang });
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
        appendModel(t('aiAskEmailAgain'), { alwaysSpeak: true, lang: myLang });
      }
      return;
    }

    // Action first: if the message asks the agent to DO something in
    // the app, it runs right away — no confirmation card.
    try {
      const act = await chatService.proposeAction(text);
      if (act?.success && act.proposal) {
        if (act.proposal.needsInput === 'email') {
          setPendingSlot({ action: act.proposal.action, params: act.proposal.params || {} });
          setMessages((prev) => [
            ...prev,
            { role: 'user', content: text, timestamp: new Date() },
            { role: 'model', content: t('aiAskGuardianEmail'), timestamp: new Date() }
          ]);
          setInputMessage('');
          speakReply(t('aiAskGuardianEmail'), { alwaysSpeak: true, lang: myLang });
          return;
        }
        setMessages((prev) => [...prev, { role: 'user', content: text, timestamp: new Date() }]);
        setInputMessage('');
        dispatchProposal(act.proposal, myMode, myLang);
        return;
      }
    } catch (e) { /* fall through to a normal answer */ }

    const tempUserMsg = { role: 'user', content: text, timestamp: new Date() };
    setMessages((prev) => [...prev, tempUserMsg]);
    setInputMessage('');
    setLoading(true);

    try {
      // Pass locationContext to backend
      const res = await chatService.sendChatMessage(text, locationContext);
      if (res.success) {
        setMessages(res.history);
        const last = [...(res.history || [])].reverse().find((m) => m.role === 'model');
        if (last) speakReply(last.content, { mode: myMode, lang: myLang });
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to communicate with AI model.');
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setLoading(false);
    }
  };
  handleSendRef.current = handleSendMessage;

  const SR = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;

  const ensureLoop = () => {
    if (!loopRef.current) {
      loopRef.current = createVoiceLoop({
        lang: () => utterLangRef.current || languageRef.current,
        onFinal: (text) => onTranscriptRef.current?.(text),
        onInterim: (interim) => setInputMessage(interim),
        onError: () => {
          voiceOnRef.current = false;
          setVoiceOn(false);
        },
      });
    }
    return loopRef.current;
  };

  const turnVoiceOff = () => {
    voiceOnRef.current = false;
    setVoiceOn(false);
    loopRef.current?.stop();
    stopSpeaking();
    setSpeaking(false);
    stopFlute();
    setFluteOn(false);
  };

  const turnVoiceOn = () => {
    if (ensureLoop().start()) {
      voiceOnRef.current = true;
      setVoiceOn(true);
      lastVoiceRef.current = true;
      if (startFlute()) setFluteOn(true);
    }
  };

  /** One spoken phrase in: a stop phrase ends voice mode (not a
   * command), a cancel word during the SOS countdown cancels the
   * SOS, everything else goes through the normal send pipeline. */
  const onTranscript = (text) => {
    lastVoiceRef.current = true;
    if (sosRef.current && SOS_CANCEL_RE.test(text)) {
      handleSendRef.current?.(text, { viaVoice: true });
      return;
    }
    if (VOICE_STOP_RE.test(text)) {
      turnVoiceOff();
      return;
    }
    handleSendRef.current?.(text, { viaVoice: true });
  };
  onTranscriptRef.current = onTranscript;

  const onMicClick = () => {
    if (voiceOn) { turnVoiceOff(); return; }
    turnVoiceOn();
  };



  const toggleVoiceReplies = () => {
    setVoiceReplies((v) => {
      const next = !v;
      try { localStorage.setItem('sh-agent-voice', next ? 'on' : 'off'); } catch { /* noop */ }
      if (!next) stopSpeaking();
      return next;
    });
  };

  const handleClearHistory = async () => {
    const toastId = toast.loading('Clearing history...');
    try {
      const res = await chatService.clearChatHistory();
      if (res.success) {
        setMessages([]);
        setConfirmClear(false);
        toast.success('History cleared successfully.', { id: toastId });
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to wipe logs.', { id: toastId });
    }
  };

  const templates = [
    { label: 'Nearest hospital', text: 'Where is the nearest hospital?' },
    { label: 'I feel unsafe', text: "I feel unsafe right now. What should I do?" },
    { label: 'Find safe places', text: "Can you suggest some safe places nearby?" }
  ];

  return (
    <div className="flex flex-col h-[calc(100vh-100px)] space-y-4">

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center shrink-0 gap-4">
        <div className="flex items-center gap-3">
          <AiAvatar gender={user?.gender} size={48} typing={loading} />
          <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            {t('aiAgentTitle')}
          </h1>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <p className="text-slate-400 text-xs">Ask for safety advice.</p>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/15 border border-purple-500/30 font-bold uppercase tracking-wider inline-flex items-center gap-1.5 whitespace-nowrap" style={{ color: 'var(--brand)' }}>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              <Sparkles className="w-3 h-3 shrink-0" /> Gemini Active
            </span>
          </div>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          {/* Bansuri mute toggle (small) */}
          <button
            onClick={toggleFluteMute}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-all whitespace-nowrap bg-slate-800/50 border-slate-700/50 text-slate-400 hover:text-slate-300"
            style={{ opacity: fluteMuted ? 0.5 : 1 }}
            aria-label={fluteMuted ? t('aiFluteUnmute') : t('aiFluteMute')}
            title={fluteMuted ? t('aiFluteUnmute') : t('aiFluteMute')}
          >
            <Music className="w-3.5 h-3.5" />
          </button>

          {/* Voice replies toggle */}
          <button
            onClick={toggleVoiceReplies}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all whitespace-nowrap bg-slate-800/50 border-slate-700/50 text-slate-400 hover:text-slate-300"
            aria-label={t('aiVoiceReplies')}
            title={t('aiVoiceReplies')}
          >
            {voiceReplies ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">{t('aiVoiceReplies')}</span>
          </button>

          {/* Location Toggle */}
          <button
            onClick={handleToggleLocation}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all whitespace-nowrap ${
              isLocationEnabled
                ? 'bg-purple-500/10 border-purple-500/40 hover:bg-purple-500/20'
                : 'bg-slate-800/50 border-slate-700/50 text-slate-400 hover:text-slate-300'
            }`}
            style={isLocationEnabled ? { color: 'var(--brand)' } : undefined}
          >
            {geoStatus === 'Fetching' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <MapPin className="w-3.5 h-3.5" />}
            {isLocationEnabled ? 'Location Linked' : 'Enable AI Location'}
          </button>

          {messages.length > 0 && (
            confirmClear ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Clear all chats?</span>
                <button onClick={handleClearHistory} className="btn-danger py-1.5 px-3 text-xs">Yes</button>
                <button onClick={() => setConfirmClear(false)} className="btn-secondary py-1.5 px-3 text-xs">No</button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmClear(true)}
                className="btn-secondary py-1.5 px-3 flex items-center gap-1.5 text-xs text-red-400 border-red-500/10 hover:bg-red-500/5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Clear</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 glass-card rounded-2xl border border-white/5 overflow-hidden flex flex-col relative bg-slate-900/30">

        {/* Honest scope disclaimer: always visible, not dismissible. */}
        <div className="alert-info border-x-0 border-t-0 rounded-none px-4 py-2 text-[11px]" role="note">
          <span>SafeHer AI gives safety information and can do app tasks for you, like adding a guardian, starting a journey or sending an SOS, only after you confirm in the chat. It is not an emergency service. In an emergency, call <a href="tel:112" className="font-bold underline">112</a>.</span>
        </div>

        {/* Status Banner if Location Enabled */}
        {isLocationEnabled && locationDetails && (
          <div className="bg-purple-900/20 border-b border-purple-500/20 px-4 py-2 flex items-center justify-between">
            <div className="flex items-center gap-2 text-[11px] text-purple-300">
              <MapPin className="w-3 h-3" />
              <span className="truncate max-w-[200px] md:max-w-md">
                Location: {locationDetails.city}, {locationDetails.state}
              </span>
            </div>
            <button onClick={fetchLocationData} className="text-[10px] text-purple-400 hover:text-purple-300 underline">
              Refresh
            </button>
          </div>
        )}
        {isLocationEnabled && geoStatus === 'Error' && (
          <div className="bg-red-900/20 border-b border-red-500/20 px-4 py-2 flex items-center justify-between text-[11px] text-red-300">
            <span>Location is off or unavailable.</span>
            <button onClick={fetchLocationData} className="underline hover:text-red-200">Retry</button>
          </div>
        )}

        {/* Chat Logs */}
        <div className="flex-1 p-4 md:p-6 overflow-y-auto space-y-4">
          {fetchingHistory ? (
            <div className="h-full flex items-center justify-center text-slate-500 text-xs">
              <Loader2 className="w-5 h-5 animate-spin mr-1.5" /> Loading chats...
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-sm mx-auto space-y-4">
              <AiAvatar gender={user?.gender} size={190} typing={loading} alive full playing={fluteOn && !fluteMuted} onTap={heroTap} />
              <div>
                <h3 className="text-sm font-bold text-white">AI Safety Helper</h3>
                <p className="text-xs text-slate-400 leading-relaxed mt-1">
                  {t('aiAgentHint')}
                </p>
              </div>

              <div className="flex flex-col gap-2 w-full pt-2">
                {templates.map((tpl, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSendMessage(tpl.text)}
                    className="w-full text-left p-3 rounded-xl border border-white/5 bg-slate-950/40 hover:bg-slate-950/70 hover:border-purple-500/20 text-xs text-slate-300 transition-all font-medium leading-tight"
                  >
                    👉 {tpl.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg, i) => {
                if (msg.role === 'action') {
                  return (
                    <div key={i} className="msg-in flex gap-3 max-w-[85%]">
                      <AiAvatar gender={user?.gender} size={32} />
                      <div className="p-4 rounded-2xl rounded-tl-none bg-slate-900/80 border border-fuchsia-500/25 text-xs leading-relaxed text-slate-200">
                        <p className="font-semibold">{describeAction(msg.proposal, t)}</p>
                        {msg.status === 'countdown' && (
                          <>
                            <p className="text-red-400 font-semibold mt-1">{t('aiSosCountdown').replace('{seconds}', String(msg.secondsLeft ?? SOS_COUNTDOWN_SECONDS))}</p>
                            <div className="flex gap-2 mt-2.5">
                              <button onClick={() => cancelSosCountdown(true)} className="btn-secondary py-1.5 px-3 text-[11px]">{t('aiCancelBtn')}</button>
                            </div>
                          </>
                        )}
                        {msg.status === 'running' && <p className="text-slate-400 mt-1.5 inline-flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> {t('aiWorking')}</p>}
                        {msg.status === 'done' && <p className="mt-1.5 font-bold text-emerald-400">✓ Done</p>}
                        {msg.status === 'failed' && <p className="mt-1.5 font-bold text-red-400">✕ Could not be done</p>}
                        {msg.status === 'cancelled' && <p className="text-slate-500 mt-1.5">{t('aiActionCancelled')}</p>}
                      </div>
                    </div>
                  );
                }
                const isModel = msg.role === 'model';
                return (
                  <div key={i} className={`msg-in flex gap-3 max-w-[85%] ${isModel ? '' : 'ml-auto flex-row-reverse'}`}>
                    {isModel ? (
                      <AiAvatar gender={user?.gender} size={32} />
                    ) : (
                      <div className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-sm font-bold bg-slate-800 border border-slate-700 text-slate-200">
                        U
                      </div>
                    )}
                    <div className={`p-4 rounded-2xl text-xs leading-relaxed ${
                      isModel
                        ? 'bg-slate-900/80 border border-white/5 text-slate-200 rounded-tl-none font-light markdown-body prose prose-invert max-w-none'
                        : 'bg-gradient-to-br from-purple-600 to-fuchsia-600 text-white rounded-tr-none font-medium'
                    }`}>
                      {isModel ? (
                         <ReactMarkdown>{msg.content}</ReactMarkdown>
                      ) : (
                         <p className="whitespace-pre-line">{msg.content}</p>
                      )}
                    </div>
                  </div>
                );
              })}
              {loading && (
                <div className="msg-in flex gap-3 max-w-[85%]">
                  <AiAvatar gender={user?.gender} size={32} typing />
                  <div className="p-4 rounded-2xl rounded-tl-none bg-slate-900/80 border border-white/5 flex items-center gap-1.5" aria-live="polite">
                    <span className="typing-dot" />
                    <span className="typing-dot" />
                    <span className="typing-dot" />
                    <span className="sr-only">Thinking...</span>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </>
          )}
        </div>

        {/* Input Form Bar */}
        <div className="p-4 border-t border-white/5 bg-slate-950/40 shrink-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder={voiceOn ? t('aiListening') : "What's happening?"}
              disabled={loading || fetchingHistory}
              className="flex-1 glass-input text-xs py-3 pr-10 focus:ring-purple-500 focus:border-purple-500"
            />
            {SR && (
              <button
                type="button"
                onClick={onMicClick}
                disabled={loading || fetchingHistory}
                className="py-3 px-4 flex items-center justify-center shrink-0 rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/10"
                style={voiceOn ? { background: '#dc2626', color: '#fff', borderColor: '#dc2626' } : { color: 'var(--brand)' }}
                aria-label="Voice input"
              >
                <Mic className="w-5 h-5" />
              </button>
            )}
            <button
              type="submit"
              disabled={loading || fetchingHistory || !inputMessage.trim()}
              className="btn-primary py-3 px-5 flex items-center justify-center shrink-0"
              aria-label="Send"
            >
              <Send className="w-5 h-5" />
            </button>
          </form>
        </div>

      </div>
    </div>
  );
};
export default AIAssistant;
