import { useState, useEffect, useRef } from 'react';
import * as chatService from '../services/chatService';
import { Send, Trash2, Sparkles, Loader2, MapPin, Mic } from 'lucide-react';
import { toast } from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';
import AiAvatar from '../components/AiAvatar';
import { useAuth } from '../hooks/useAuth';
import { useTranslation } from '../context/i18nContext';
import { Check } from 'lucide-react';
import { describeAction, executeAction } from '../utils/aiActions';
import { extractEmail, isCancelText, relationshipFrom } from '../utils/aiSlot';

export const AIAssistant = () => {
  const { user } = useAuth();
  const { t, language } = useTranslation();
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [pendingSlot, setPendingSlot] = useState(null);
  const [listening, setListening] = useState(false);
  const recogRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [fetchingHistory, setFetchingHistory] = useState(true);
  const [confirmClear, setConfirmClear] = useState(false);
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

  // Auto-scroll
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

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

  const handleSendMessage = async (textToSend) => {
    const text = textToSend || inputMessage.trim();
    if (!text) return;

    // Slot filling: a previous answer asked for a missing detail
    // (the guardian's email); this message belongs to that action.
    if (pendingSlot) {
      setMessages((prev) => [...prev, { role: 'user', content: text, timestamp: new Date() }]);
      setInputMessage('');
      if (isCancelText(text)) {
        setPendingSlot(null);
        setMessages((prev) => [...prev, { role: 'model', content: t('aiCancelledNote'), timestamp: new Date() }]);
        return;
      }
      const email = extractEmail(text);
      if (email) {
        const params = { ...pendingSlot.params, email };
        const rel = relationshipFrom(text);
        if (rel) params.relationship = rel;
        const actionName = pendingSlot.action;
        setPendingSlot(null);
        setMessages((prev) => [...prev, { role: 'action', proposal: { action: actionName, params }, status: 'pending', sourceText: text }]);
      } else {
        setMessages((prev) => [...prev, { role: 'model', content: t('aiAskEmailAgain'), timestamp: new Date() }]);
      }
      return;
    }

    // Action first: if the message asks the assistant to DO something
    // in the app, show a confirm card instead of a plain answer.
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
          return;
        }
        setMessages((prev) => [
          ...prev,
          { role: 'user', content: text, timestamp: new Date() },
          { role: 'action', proposal: act.proposal, status: 'pending', sourceText: text }
        ]);
        setInputMessage('');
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
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to communicate with AI model.');
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setLoading(false);
    }
  };

  const SR = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
  const startVoice = () => {
    if (!SR || listening || loading) return;
    try {
      const rec = new SR();
      rec.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
      rec.interimResults = true;
      rec.continuous = false;
      rec.onresult = (e) => {
        let interim = '';
        let finalText = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) finalText += e.results[i][0].transcript;
          else interim += e.results[i][0].transcript;
        }
        if (finalText) { setListening(false); handleSendMessage(finalText); }
        else if (interim) setInputMessage(interim);
      };
      rec.onend = () => setListening(false);
      rec.onerror = () => setListening(false);
      recogRef.current = rec;
      setListening(true);
      rec.start();
    } catch (err) { setListening(false); }
  };

  const handleActionConfirm = async (idx) => {
    const card = messages[idx];
    if (!card || card.status !== 'pending') return;
    setMessages((prev) => prev.map((m, i) => (i === idx ? { ...m, status: 'working' } : m)));
    const result = await executeAction(card.proposal);
    setMessages((prev) => [
      ...prev.map((m, i) => (i === idx ? { ...m, status: result.ok ? 'done' : 'failed' } : m)),
      { role: 'model', content: result.message, timestamp: new Date() }
    ]);
  };

  const handleActionCancel = (idx) => {
    const card = messages[idx];
    setMessages((prev) => prev.map((m, i) => (i === idx ? { ...m, status: 'cancelled' } : m)));
    if (card?.sourceText) {
      // Still answer the original message as a normal question.
      setTimeout(() => handleSendMessageNormal(card.sourceText), 50);
    }
  };

  const handleSendMessageNormal = async (text) => {
    setLoading(true);
    try {
      const res = await chatService.sendChatMessage(text, locationContext);
      if (res.success) setMessages(res.history);
    } catch (err) {
      toast.error('Failed to communicate with AI model.');
    } finally {
      setLoading(false);
    }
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
            AI Emergency Advisor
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
              <AiAvatar gender={user?.gender} size={88} typing={loading} alive />
              <div>
                <h3 className="text-sm font-bold text-white">AI Safety Helper</h3>
                <p className="text-xs text-slate-400 leading-relaxed mt-1">
                  Ask a question, or turn on location for nearby help.
                </p>
              </div>
              
              <div className="flex flex-col gap-2 w-full pt-2">
                {templates.map((t, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSendMessage(t.text)}
                    className="w-full text-left p-3 rounded-xl border border-white/5 bg-slate-950/40 hover:bg-slate-950/70 hover:border-purple-500/20 text-xs text-slate-300 transition-all font-medium leading-tight"
                  >
                    👉 {t.label}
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
                        {msg.status === 'pending' && (
                          <>
                            <p className="text-slate-400 mt-1">{t('aiConfirmQ')}</p>
                            <div className="flex gap-2 mt-2.5">
                              <button onClick={() => handleActionConfirm(i)} className="btn-primary py-1.5 px-3 text-[11px] inline-flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" /> {t('aiYesDoIt')}
                              </button>
                              <button onClick={() => handleActionCancel(i)} className="btn-secondary py-1.5 px-3 text-[11px]">{t('aiNotNow')}</button>
                            </div>
                          </>
                        )}
                        {msg.status === 'working' && <p className="text-slate-400 mt-1.5 inline-flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> {t('aiWorking')}</p>}
                        {msg.status === 'done' && <p className="mt-1.5 font-bold text-emerald-400">✓ Done</p>}
                        {msg.status === 'failed' && <p className="mt-1.5 font-bold text-red-400">✕ Could not be done</p>}
                        {msg.status === 'cancelled' && <p className="text-slate-500 mt-1.5">Cancelled</p>}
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
              onFocus={() => setInputFocused(true)}
              onBlur={() => setInputFocused(false)}
              placeholder={listening ? t('aiListening') : "What's happening?"}
              disabled={loading || fetchingHistory}
              className="flex-1 glass-input text-xs py-3 pr-10 focus:ring-purple-500 focus:border-purple-500"
            />
            {SR && (
              <button
                type="button"
                onClick={startVoice}
                disabled={loading || fetchingHistory}
                className="py-3 px-4 flex items-center justify-center shrink-0 rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/10"
                style={listening ? { background: '#dc2626', color: '#fff', borderColor: '#dc2626' } : { color: 'var(--brand)' }}
                aria-label="Voice input"
              >
                <Mic className="w-5 h-5" />
              </button>
            )}
            <button
              type="submit"
              disabled={loading || fetchingHistory || !inputMessage.trim()}
              className="btn-primary py-3 px-5 flex items-center justify-center shrink-0"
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
