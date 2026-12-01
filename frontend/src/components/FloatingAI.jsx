import { useState, useRef, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { X, Send, Loader2, Check, PhoneCall, Mic } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { useAuth } from '../hooks/useAuth';
import { useTranslation } from '../context/i18nContext';
import * as chatService from '../services/chatService';
import AiAvatar from './AiAvatar';
import { describeAction, executeAction } from '../utils/aiActions';
import { extractEmail, isCancelText, relationshipFrom } from '../utils/aiSlot';

/**
 * SafeHer AI, one tap away on every page (owner request, 1 Dec 2026).
 * A floating button opens a chat panel: signed-in users can ask
 * questions AND get app tasks done (the assistant proposes an action,
 * the user confirms, then it runs through the real APIs). Guests who
 * cannot sign in still get advice and guidance here; account actions
 * ask them to sign in, and Guest SOS stays one tap away.
 */
const FloatingAI = () => {
  const { user } = useAuth();
  const { t, language } = useTranslation();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [pendingSlot, setPendingSlot] = useState(null);
  const [listening, setListening] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  // The toggle shows the signed-in user's own photo (their Google profile
  // photo, or one they uploaded in Profile) when they have a real one.
  // Guests and users without a photo keep the AI assistant avatar.
  const userPhoto = user?.avatar && !user.avatar.includes('default-avatar.png') ? user.avatar : null;
  const endRef = useRef(null);
  const listRef = useRef(null);
  const recogRef = useRef(null);

  // On open, start from the first message, fully visible.
  useEffect(() => {
    if (open && listRef.current) listRef.current.scrollTop = 0;
  }, [open ]);
  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const pushModel = (content) => setMessages((prev) => [...prev, { role: 'model', content }]);

  const handleSend = async (rawText) => {
    const text = (rawText ?? input).trim();
    if (!text || loading) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: text }]);
    // Slot filling: the assistant asked for a missing detail (the
    // guardian's email). This reply belongs to that pending action.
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
        const actionName = pendingSlot.action;
        setPendingSlot(null);
        setMessages((prev) => [...prev, { role: 'action', proposal: { action: actionName, params }, status: 'pending' }]);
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
          setMessages((prev) => [...prev, { role: 'action', proposal, status: 'pending' }]);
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
        if (finalText) { setListening(false); handleSend(finalText); }
        else if (interim) setInput(interim);
      };
      rec.onend = () => setListening(false);
      rec.onerror = () => setListening(false);
      recogRef.current = rec;
      setListening(true);
      rec.start();
    } catch (err) { setListening(false); }
  };

  const handleConfirm = async (idx) => {
    const card = messages[idx];
    if (!card || card.status !== 'pending') return;
    setMessages((prev) => prev.map((m, i) => (i === idx ? { ...m, status: 'working' } : m)));
    const result = await executeAction(card.proposal);
    setMessages((prev) => prev.map((m, i) => (i === idx ? { ...m, status: result.ok ? 'done' : 'failed' } : m)));
    pushModel(result.message);
  };

  const handleCancel = (idx) => {
    setMessages((prev) => prev.map((m, i) => (i === idx ? { ...m, status: 'cancelled' } : m)));
    pushModel(t('aiCancelledNote'));
  };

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
            <AiAvatar gender={user?.gender} size={38} typing={loading} alive />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-extrabold leading-tight" style={{ color: 'var(--text-primary)' }}>
                SafeHer AI {!user && <span className="ml-1 text-[9px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 font-bold uppercase tracking-wider">{t('aiGuestBadge')}</span>}
              </p>
              <p className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>{t('aiPanelSub')}</p>
            </div>
            <button onClick={() => setOpen(false)} className="p-1.5 rounded-full hover:bg-white/10" style={{ color: 'var(--text-secondary)' }} aria-label="Close AI chat">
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
                <AiAvatar gender={user?.gender} size={72} alive />
                <p className="text-xs max-w-[240px]" style={{ color: 'var(--text-secondary)' }}>{t('aiPanelSub')}</p>
                <div className="flex flex-wrap justify-center gap-1.5 px-2">
                  {quickChips.map((chip) => (
                    <button key={chip} onClick={() => handleSend(chip)}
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
                      {msg.status === 'pending' && (
                        <>
                          <p className="mt-1" style={{ color: 'var(--text-secondary)' }}>{t('aiConfirmQ')}</p>
                          <div className="flex gap-2 mt-2">
                            <button onClick={() => handleConfirm(i)} className="btn-primary py-1.5 px-3 text-[11px] inline-flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" /> {t('aiYesDoIt')}
                            </button>
                            <button onClick={() => handleCancel(i)} className="btn-secondary py-1.5 px-3 text-[11px]">{t('aiNotNow')}</button>
                          </div>
                        </>
                      )}
                      {msg.status === 'working' && <p className="mt-1.5 inline-flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}><Loader2 className="w-3 h-3 animate-spin" /> {t('aiWorking')}</p>}
                      {msg.status === 'done' && <p className="mt-1.5 font-bold text-emerald-400">✓ Done</p>}
                      {msg.status === 'failed' && <p className="mt-1.5 font-bold text-red-400">✕ Could not be done</p>}
                      {msg.status === 'cancelled' && <p className="mt-1.5" style={{ color: 'var(--text-secondary)' }}>Cancelled</p>}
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

          {/* Input */}
          <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="p-3 shrink-0 flex gap-2 border-t border-white/5" style={{ background: 'var(--bg-surface)' }}>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={listening ? t('aiListening') : t('aiInputPh')}
              disabled={loading}
              className="flex-1 glass-input text-xs py-2.5"
            />
            {SR && (
              <button type="button" onClick={startVoice} disabled={loading}
                className="py-2.5 px-3 shrink-0 rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/10 inline-flex items-center justify-center"
                style={listening ? { background: '#dc2626', color: '#fff', borderColor: '#dc2626' } : { color: 'var(--brand)' }}
                aria-label="Voice input">
                <Mic className="w-4 h-4" />
              </button>
            )}
            <button type="submit" disabled={loading || !input.trim()} className="btn-primary py-2.5 px-3.5 shrink-0" aria-label="Send message">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating button */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="fixed z-[1560] bottom-5 right-5 w-14 h-14 rounded-full shadow-2xl overflow-hidden ring-2 ring-fuchsia-400/60 hover:scale-105 active:scale-95 transition-transform ai-fab-halo"
        aria-label={open ? 'Close SafeHer AI' : 'Open SafeHer AI'}
        title="SafeHer AI"
      >
        {open ? (
          <span className="w-full h-full flex items-center justify-center text-white" style={{ background: 'linear-gradient(135deg,#d946ef,#7c3aed)' }}>
            <X className="w-6 h-6" />
          </span>
        ) : userPhoto && !photoFailed ? (
          <img src={userPhoto} alt="" referrerPolicy="no-referrer" onError={() => setPhotoFailed(true)} className="w-full h-full object-cover" />
        ) : (
          <AiAvatar gender={user?.gender} size={56} alive bare />
        )}
      </button>
    </>
  );
};

export default FloatingAI;
