import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Phone, PhoneOff, Mic, MicOff, Volume2, Grid3X3, User, Clock,
  ImagePlus, Music, Trash2, Bell, MessageSquare, AlarmClock, Video, Plus, Contact
} from 'lucide-react';
import { useTranslation } from '../context/i18nContext';

/**
 * Fake Call — an escape prop for uncomfortable situations.
 *
 * The user picks a caller name, an optional caller photo, a ringtone
 * (two synthesized tones or her own uploaded audio) and one of three
 * call-screen templates (iPhone / Android / Simple). Scheduling asks
 * the browser for fullscreen right away (a user gesture is required
 * for the Fullscreen API), so when the delay ends the ring screen is
 * already fullscreen like a real call. No real call ever happens.
 * Settings persist in localStorage on her own device only.
 */

const DELAYS = [
  { labelKey: 'fcNow', seconds: 3 },
  { labelKey: 'fc10s', seconds: 10 },
  { labelKey: 'fc1m', seconds: 60 },
  { labelKey: 'fc5m', seconds: 300 }
];

const LS = {
  name: 'safeher-fc-name',
  template: 'safeher-fc-template',
  photo: 'safeher-fc-photo',
  ringtone: 'safeher-fc-ringtone',
  ringAudio: 'safeher-fc-ringaudio',
  ringName: 'safeher-fc-ringname'
};

function lsGet(key, fallback) {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
}
function lsSet(key, value) {
  try {
    if (value === null || value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* storage full/blocked — settings just won't persist */ }
}

/* ---------------- ringtone engine ---------------- */

function useRingtone() {
  const ctxRef = useRef(null);
  const timerRef = useRef(null);
  const audioRef = useRef(null);

  const stop = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    if (ctxRef.current) { ctxRef.current.close().catch(() => {}); ctxRef.current = null; }
    if (audioRef.current) {
      try { audioRef.current.pause(); audioRef.current.currentTime = 0; } catch { /* noop */ }
      audioRef.current = null;
    }
    if (navigator.vibrate) { try { navigator.vibrate(0); } catch { /* noop */ } }
  }, []);

  const startSynth = useCallback((kind) => {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      ctxRef.current = ctx;
      const burst = () => {
        if (!ctxRef.current) return;
        const t0 = ctx.currentTime;
        if (kind === 'iphone') {
          // Bright two-note chime pattern, repeated — marimba-ish bells.
          [[1318, 0], [1046, 0.22], [1318, 0.55], [1046, 0.77]].forEach(([freq, off]) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0, t0 + off);
            gain.gain.linearRampToValueAtTime(0.055, t0 + off + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, t0 + off + 0.5);
            osc.connect(gain).connect(ctx.destination);
            osc.start(t0 + off);
            osc.stop(t0 + off + 0.55);
          });
        } else {
          // Classic dual-tone ring burst (440 + 480 Hz), 1.6s on.
          [440, 480].forEach((freq) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0, t0);
            gain.gain.linearRampToValueAtTime(0.06, t0 + 0.05);
            gain.gain.setValueAtTime(0.06, t0 + 1.5);
            gain.gain.linearRampToValueAtTime(0, t0 + 1.6);
            osc.connect(gain).connect(ctx.destination);
            osc.start(t0);
            osc.stop(t0 + 1.65);
          });
        }
        if (navigator.vibrate) { try { navigator.vibrate([600, 200, 600]); } catch { /* noop */ } }
      };
      burst();
      timerRef.current = setInterval(burst, kind === 'iphone' ? 2400 : 3200);
    } catch { /* no audio — the visual ring screen still works */ }
  }, []);

  const start = useCallback((ringtone, customAudio) => {
    stop();
    if (ringtone === 'custom' && customAudio) {
      try {
        const audio = new Audio(customAudio);
        audio.loop = true;
        audioRef.current = audio;
        audio.play().catch(() => startSynth('classic'));
        if (navigator.vibrate) { try { navigator.vibrate([600, 200, 600]); } catch { /* noop */ } }
        timerRef.current = setInterval(() => {
          if (navigator.vibrate) { try { navigator.vibrate([600, 200, 600]); } catch { /* noop */ } }
        }, 3200);
        return;
      } catch { /* fall through to synth */ }
    }
    startSynth(ringtone === 'iphone' ? 'iphone' : 'classic');
  }, [stop, startSynth]);

  useEffect(() => stop, [stop]);
  return { start, stop };
}

function formatCallTime(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

/* ---------------- shared bits ---------------- */

function Avatar({ photo, initial, size }) {
  if (photo) {
    return <img src={photo} alt="" className="rounded-full object-cover mx-auto" style={{ width: size, height: size }} />;
  }
  return (
    <div className="rounded-full mx-auto flex items-center justify-center font-extrabold text-white"
      style={{ width: size, height: size, fontSize: size * 0.42, background: 'linear-gradient(135deg, #d946ef, #7c3aed)' }}>
      {initial}
    </div>
  );
}

function RoundBtn({ onClick, bg, label, children, pulse }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <button onClick={onClick} className={`rounded-full flex items-center justify-center ${pulse ? 'animate-pulse' : ''}`}
        style={{ width: 66, height: 66, background: bg, boxShadow: pulse ? '0 0 0 12px rgba(34,197,94,0.16)' : 'none' }}
        aria-label={label}>
        {children}
      </button>
      <span className="text-[11px]" style={{ color: 'rgba(255,255,255,0.75)' }}>{label}</span>
    </div>
  );
}

/* ---------------- templates ---------------- */

function IPhoneScreen(p) {
  return (
    <div className="call-screen fixed inset-0 z-[2000] flex flex-col px-8 pt-16 pb-10"
      style={{ background: 'linear-gradient(180deg, #2b2b30 0%, #1c1c1e 55%, #101012 100%)' }}>
      <div className="text-center">
        <Avatar photo={p.photo} initial={p.initial} size={104} />
        <h2 className="font-semibold mt-5" style={{ fontSize: 34, color: '#ffffff' }}>{p.name}</h2>
        <p className="text-[15px] mt-1" style={{ color: 'rgba(255,255,255,0.6)' }}>
          {p.phase === 'ringing' ? 'mobile' : p.callTime}
        </p>
      </div>

      <div className="flex-1" />

      {p.phase === 'incall' && (
        <div className="grid grid-cols-3 gap-x-8 gap-y-5 justify-items-center mb-10">
          {[
            { icon: p.muted ? <MicOff className="w-7 h-7" /> : <Mic className="w-7 h-7" />, label: 'mute', on: p.toggleMute, active: p.muted },
            { icon: <Grid3X3 className="w-7 h-7" />, label: 'keypad' },
            { icon: <Volume2 className="w-7 h-7" />, label: 'speaker', on: p.toggleSpeaker, active: p.speaker },
            { icon: <Plus className="w-7 h-7" />, label: 'add call' },
            { icon: <Video className="w-7 h-7" />, label: 'FaceTime' },
            { icon: <Contact className="w-7 h-7" />, label: 'contacts' }
          ].map((b) => (
            <button key={b.label} onClick={b.on || undefined} className="flex flex-col items-center gap-1">
              <span className="rounded-full flex items-center justify-center"
                style={{ width: 62, height: 62, background: b.active ? '#ffffff' : 'rgba(255,255,255,0.16)', color: b.active ? '#111' : '#fff' }}>
                {b.icon}
              </span>
              <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.8)' }}>{b.label}</span>
            </button>
          ))}
        </div>
      )}

      {p.phase === 'ringing' && (
        <div className="flex justify-between px-6 mb-8">
          <div className="flex flex-col items-center gap-1">
            <AlarmClock className="w-6 h-6" style={{ color: 'rgba(255,255,255,0.85)' }} />
            <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.85)' }}>Remind Me</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <MessageSquare className="w-6 h-6" style={{ color: 'rgba(255,255,255,0.85)' }} />
            <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.85)' }}>Message</span>
          </div>
        </div>
      )}

      {p.phase === 'ringing' ? (
        <div className="flex justify-between px-2">
          <RoundBtn onClick={p.onEnd} bg="#ff3b30" label="Decline"><PhoneOff className="w-8 h-8 text-white" /></RoundBtn>
          <RoundBtn onClick={p.onAccept} bg="#34c759" label="Accept" pulse><Phone className="w-8 h-8 text-white" /></RoundBtn>
        </div>
      ) : (
        <div className="flex justify-center">
          <RoundBtn onClick={p.onEnd} bg="#ff3b30" label=""><PhoneOff className="w-8 h-8 text-white" /></RoundBtn>
        </div>
      )}
    </div>
  );
}

function AndroidScreen(p) {
  return (
    <div className="call-screen fixed inset-0 z-[2000] flex flex-col items-center justify-between px-6 pt-20 pb-14"
      style={{ background: 'linear-gradient(180deg, #17102b 0%, #0b0714 100%)' }}>
      <div className="text-center">
        <Avatar photo={p.photo} initial={p.initial} size={110} />
        <h2 className="text-3xl font-bold mt-6" style={{ color: '#ffffff' }}>{p.name}</h2>
        <p className="text-sm mt-2" style={{ color: 'rgba(255,255,255,0.65)' }}>
          {p.phase === 'ringing' ? p.t('fcIncoming') : p.callTime}
        </p>
      </div>

      {p.phase === 'incall' && (
        <div className="flex items-center gap-7">
          <button onClick={p.toggleMute} className="flex flex-col items-center gap-1.5" aria-label="Mute">
            <span className="rounded-full flex items-center justify-center" style={{ width: 58, height: 58, background: p.muted ? '#fff' : 'rgba(255,255,255,0.14)', color: p.muted ? '#17102b' : '#fff' }}>
              {p.muted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
            </span>
            <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.8)' }}>Mute</span>
          </button>
          <button onClick={p.toggleSpeaker} className="flex flex-col items-center gap-1.5" aria-label="Speaker">
            <span className="rounded-full flex items-center justify-center" style={{ width: 58, height: 58, background: p.speaker ? '#fff' : 'rgba(255,255,255,0.14)', color: p.speaker ? '#17102b' : '#fff' }}>
              <Volume2 className="w-6 h-6" />
            </span>
            <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.8)' }}>Speaker</span>
          </button>
          <span className="flex flex-col items-center gap-1.5">
            <span className="rounded-full flex items-center justify-center" style={{ width: 58, height: 58, background: 'rgba(255,255,255,0.14)', color: '#fff' }}>
              <Grid3X3 className="w-6 h-6" />
            </span>
            <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.8)' }}>Keypad</span>
          </span>
        </div>
      )}

      {p.phase === 'ringing' ? (
        <div className="w-full max-w-xs flex justify-between px-2">
          <RoundBtn onClick={p.onEnd} bg="#ef4444" label="Decline"><PhoneOff className="w-8 h-8 text-white" /></RoundBtn>
          <RoundBtn onClick={p.onAccept} bg="#22c55e" label="Accept" pulse><Phone className="w-8 h-8 text-white" /></RoundBtn>
        </div>
      ) : (
        <div className="flex justify-center">
          <RoundBtn onClick={p.onEnd} bg="#ef4444" label=""><PhoneOff className="w-8 h-8 text-white" /></RoundBtn>
        </div>
      )}
    </div>
  );
}

function SimpleScreen(p) {
  return (
    <div className="call-screen fixed inset-0 z-[2000] flex flex-col items-center justify-between px-6 pt-24 pb-16"
      style={{ background: '#0a0a0f' }}>
      <div className="text-center">
        <Avatar photo={p.photo} initial={p.initial} size={96} />
        <h2 className="text-2xl font-bold mt-5" style={{ color: '#ffffff' }}>{p.name}</h2>
        <p className="text-sm mt-1.5" style={{ color: 'rgba(255,255,255,0.55)' }}>
          {p.phase === 'ringing' ? p.t('fcIncoming') : p.callTime}
        </p>
      </div>
      {p.phase === 'ringing' ? (
        <div className="w-full max-w-xs space-y-3">
          <button onClick={p.onAccept} className="w-full py-4 rounded-full font-bold text-white text-base" style={{ background: '#22c55e' }}>
            Accept
          </button>
          <button onClick={p.onEnd} className="w-full py-4 rounded-full font-bold text-white text-base" style={{ background: '#ef4444' }}>
            Decline
          </button>
        </div>
      ) : (
        <button onClick={p.onEnd} className="w-full max-w-xs py-4 rounded-full font-bold text-white text-base" style={{ background: '#ef4444' }}>
          End Call
        </button>
      )}
    </div>
  );
}

/* ---------------- page ---------------- */

export default function FakeCallPage() {
  const { t } = useTranslation();
  const [phase, setPhase] = useState('setup'); // setup | waiting | ringing | incall
  const [callerName, setCallerName] = useState(() => lsGet(LS.name, 'Mummy'));
  const [template, setTemplate] = useState(() => lsGet(LS.template, 'iphone'));
  const [photo, setPhoto] = useState(() => lsGet(LS.photo, ''));
  const [ringtone, setRingtone] = useState(() => lsGet(LS.ringtone, 'classic'));
  const [ringAudio, setRingAudio] = useState(() => lsGet(LS.ringAudio, ''));
  const [ringName, setRingName] = useState(() => lsGet(LS.ringName, ''));
  const [delay, setDelay] = useState(10);
  const [waitLeft, setWaitLeft] = useState(0);
  const [callSeconds, setCallSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(false);
  const ring = useRingtone();
  const timersRef = useRef([]);
  const photoInputRef = useRef(null);
  const ringInputRef = useRef(null);

  const clearTimers = () => {
    timersRef.current.forEach((x) => { clearTimeout(x); clearInterval(x); });
    timersRef.current = [];
  };
  useEffect(() => clearTimers, []);

  const enterFullscreen = () => {
    try {
      const el = document.documentElement;
      if (el.requestFullscreen && !document.fullscreenElement) {
        el.requestFullscreen().catch(() => { /* iOS Safari etc. — continue without it */ });
      }
    } catch { /* noop */ }
  };
  const exitFullscreen = () => {
    try { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch { /* noop */ }
  };

  const schedule = () => {
    lsSet(LS.name, callerName);
    enterFullscreen(); // must happen inside the tap gesture
    clearTimers();
    setPhase('waiting');
    setWaitLeft(delay);
    const countdown = setInterval(() => setWaitLeft((v) => Math.max(0, v - 1)), 1000);
    const ringAt = setTimeout(() => {
      clearInterval(countdown);
      setPhase('ringing');
      ring.start(ringtone, ringAudio);
    }, delay * 1000);
    timersRef.current = [countdown, ringAt];
  };

  const cancelWait = () => { clearTimers(); exitFullscreen(); setPhase('setup'); };

  const accept = () => {
    ring.stop();
    setCallSeconds(0);
    setPhase('incall');
    const tm = setInterval(() => setCallSeconds((v) => v + 1), 1000);
    timersRef.current = [tm];
  };

  const endCall = () => {
    ring.stop();
    clearTimers();
    exitFullscreen();
    setPhase('setup');
    setMuted(false);
    setSpeaker(false);
  };

  const pickTemplate = (tpl) => { setTemplate(tpl); lsSet(LS.template, tpl); };
  const pickRingtone = (r) => { setRingtone(r); lsSet(LS.ringtone, r); };

  const onPhotoFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const size = 256;
      canvas.width = size; canvas.height = size;
      const ctx = canvas.getContext('2d');
      const side = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
      setPhoto(dataUrl);
      lsSet(LS.photo, dataUrl);
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(file);
  };

  const onRingFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setRingAudio(dataUrl);
      setRingName(file.name);
      setRingtone('custom');
      lsSet(LS.ringtone, 'custom');
      lsSet(LS.ringName, file.name);
      // Persist the audio only if it comfortably fits localStorage (~2.5 MB).
      if (dataUrl.length < 2_500_000) lsSet(LS.ringAudio, dataUrl);
      else lsSet(LS.ringAudio, null);
    };
    reader.readAsDataURL(file);
  };

  const name = callerName.trim() || 'Mummy';
  const initial = name.charAt(0).toUpperCase();
  const screenProps = {
    t, photo, initial, name, phase,
    callTime: formatCallTime(callSeconds),
    muted, speaker,
    toggleMute: () => setMuted((v) => !v),
    toggleSpeaker: () => setSpeaker((v) => !v),
    onAccept: accept, onEnd: endCall
  };

  const chipStyle = (active) => active
    ? { background: 'var(--brand)', color: '#fff' }
    : { background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)' };

  return (
    <div className="max-w-xl mx-auto px-4 py-10 pb-16">
      <div className="text-center">
        <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl" style={{ background: 'rgba(217,70,239,0.12)', border: '1px solid rgba(217,70,239,0.35)' }}>
          <Phone className="w-7 h-7 text-fuchsia-400" />
        </span>
        <h1 className="text-2xl md:text-3xl font-extrabold mt-4" style={{ color: 'var(--text-primary)' }}>Fake Call</h1>
        <p className="text-sm mt-2 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          {t('fcSubtitle')}
        </p>
      </div>

      {phase === 'setup' && (
        <div className="rounded-3xl p-6 mt-8 space-y-6" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}>
          <div>
            <label className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>{t('fcCallerLabel')}</label>
            <div className="relative mt-2">
              <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-fuchsia-400" />
              <input
                value={callerName}
                onChange={(e) => setCallerName(e.target.value)}
                maxLength={30}
                placeholder={t('fcCallerPh')}
                className="w-full rounded-xl py-3 pl-10 pr-3 text-sm outline-none"
                style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>{t('fcPhoto')}</label>
            <div className="flex items-center gap-3 mt-2">
              {photo
                ? <img src={photo} alt="" className="w-12 h-12 rounded-full object-cover" />
                : <span className="w-12 h-12 rounded-full flex items-center justify-center text-lg font-extrabold text-white" style={{ background: 'linear-gradient(135deg, #d946ef, #7c3aed)' }}>{initial}</span>}
              <button onClick={() => photoInputRef.current?.click()} className="px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5" style={chipStyle(false)}>
                <ImagePlus className="w-3.5 h-3.5" /> {photo ? t('fcPhotoChange') : t('fcPhotoAdd')}
              </button>
              {photo && (
                <button onClick={() => { setPhoto(''); lsSet(LS.photo, null); }} className="px-3 py-2 rounded-full text-xs font-bold text-red-400 flex items-center gap-1" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)' }}>
                  <Trash2 className="w-3.5 h-3.5" /> {t('fcRemove')}
                </button>
              )}
              <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={onPhotoFile} />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>{t('fcTemplate')}</label>
            <div className="grid grid-cols-3 gap-2 mt-2">
              {[
                { id: 'iphone', label: t('fcTplIphone'), bg: 'linear-gradient(180deg,#3a3a3c,#1c1c1e)' },
                { id: 'android', label: t('fcTplAndroid'), bg: 'linear-gradient(180deg,#241245,#0b0714)' },
                { id: 'simple', label: t('fcTplSimple'), bg: '#0a0a0f' }
              ].map((tpl) => (
                <button key={tpl.id} onClick={() => pickTemplate(tpl.id)}
                  className="rounded-2xl p-2.5 text-left"
                  style={template === tpl.id
                    ? { border: '2px solid var(--brand)', background: 'var(--bg-primary)' }
                    : { border: '1px solid var(--border-color)', background: 'var(--bg-primary)' }}>
                  <span className="block rounded-lg h-16 relative overflow-hidden" style={{ background: tpl.bg }}>
                    <span className="absolute left-1/2 top-2 -translate-x-1/2 w-6 h-6 rounded-full" style={{ background: 'linear-gradient(135deg,#d946ef,#7c3aed)' }} />
                    <span className="absolute bottom-2 left-2 w-4 h-4 rounded-full" style={{ background: '#ef4444' }} />
                    <span className="absolute bottom-2 right-2 w-4 h-4 rounded-full" style={{ background: '#22c55e' }} />
                  </span>
                  <span className="block text-xs font-bold mt-2" style={{ color: 'var(--text-primary)' }}>{tpl.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
              <Bell className="w-3.5 h-3.5" /> {t('fcRingtone')}
            </label>
            <div className="flex flex-wrap gap-2 mt-2">
              <button onClick={() => pickRingtone('classic')} className="px-4 py-2 rounded-full text-sm font-semibold" style={chipStyle(ringtone === 'classic')}>{t('fcRingDefault')}</button>
              <button onClick={() => pickRingtone('iphone')} className="px-4 py-2 rounded-full text-sm font-semibold" style={chipStyle(ringtone === 'iphone')}>{t('fcRingIphone')}</button>
              <button onClick={() => ringAudio ? pickRingtone('custom') : ringInputRef.current?.click()} className="px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-1.5" style={chipStyle(ringtone === 'custom')}>
                <Music className="w-3.5 h-3.5" /> {ringAudio ? (ringName || t('fcRingUpload')) : t('fcRingUpload')}
              </button>
              {ringAudio && (
                <button onClick={() => ringInputRef.current?.click()} className="px-3 py-2 rounded-full text-xs font-bold" style={chipStyle(false)}>{t('fcPhotoChange')}</button>
              )}
              <input ref={ringInputRef} type="file" accept="audio/*" className="hidden" onChange={onRingFile} />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
              <Clock className="w-3.5 h-3.5" /> {t('fcDelayLabel')}
            </label>
            <div className="flex flex-wrap gap-2 mt-2">
              {DELAYS.map((d) => (
                <button key={d.seconds} onClick={() => setDelay(d.seconds)} className="px-4 py-2 rounded-full text-sm font-semibold" style={chipStyle(delay === d.seconds)}>
                  {t(d.labelKey)}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={schedule}
            className="w-full py-3.5 rounded-xl font-bold text-white text-sm flex items-center justify-center gap-2"
            style={{ background: 'linear-gradient(135deg, #d946ef, #7c3aed)' }}
          >
            <Phone className="w-4 h-4" /> {t('fcSchedule')}
          </button>
          <p className="text-[11px] text-center" style={{ color: 'var(--text-muted)' }}>{t('fcFsNote')}</p>
        </div>
      )}

      {phase === 'waiting' && (
        <div className="rounded-3xl p-8 mt-8 text-center" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {t('fcWaitingFrom').replace('{n}', name)}
          </p>
          <p className="text-5xl font-extrabold mt-3 tabular-nums" style={{ color: 'var(--text-primary)' }}>{waitLeft}s</p>
          <p className="text-xs mt-3" style={{ color: 'var(--text-muted)' }}>{t('fcWaitingNote')}</p>
          <button onClick={cancelWait} className="mt-5 px-5 py-2.5 rounded-xl text-xs font-bold text-red-400" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)' }}>
            {t('fcCancel')}
          </button>
        </div>
      )}

      {(phase === 'ringing' || phase === 'incall') && (
        template === 'iphone' ? <IPhoneScreen {...screenProps} />
          : template === 'simple' ? <SimpleScreen {...screenProps} />
            : <AndroidScreen {...screenProps} />
      )}
    </div>
  );
}
