import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Phone, PhoneOff, Mic, MicOff, Volume2, Grid3X3, User, Clock,
  ImagePlus, Music, Trash2, Bell, MessageCircle, Voicemail, Video, MoreHorizontal,
  Signal, Wifi, BatteryFull, MessageSquare, MoreVertical, UserPlus, BellRing
} from 'lucide-react';
import { useTranslation } from '../context/i18nContext';

/**
 * Fake Call — an escape prop for uncomfortable situations.
 *
 * The user picks a caller name, an optional caller photo, an optional
 * call-screen background image, a ringtone (two synthesized tones or
 * her own uploaded audio) and one of three call-screen templates
 * (iPhone / Android / Simple). The iPhone template mirrors the real
 * iOS screens: status bar with Dynamic Island, slide-to-answer on the
 * ring screen, frosted six-button grid in call. Scheduling asks the
 * browser for fullscreen right away (a user gesture is required for
 * the Fullscreen API), so when the delay ends the ring screen is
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
  bg: 'safeher-fc-bg',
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

/** Persist a data URL only when it comfortably fits localStorage. */
function lsSetIfFits(key, dataUrl) {
  if (dataUrl && dataUrl.length < 2_500_000) lsSet(key, dataUrl);
  else lsSet(key, null);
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

/** Custom background layer shared by all templates. */
function BgLayer({ bgImage, fallbackGradient, imageOverlay }) {
  return (
    <>
      {bgImage
        ? <img src={bgImage} alt="" className="absolute inset-0 w-full h-full object-cover" />
        : <div className="absolute inset-0" style={{ background: fallbackGradient }} />}
      {bgImage && <div className="absolute inset-0" style={{ background: imageOverlay || 'linear-gradient(180deg, rgba(0,0,0,0.42), rgba(0,0,0,0.18) 45%, rgba(0,0,0,0.45))' }} />}
    </>
  );
}

/* ---------------- iPhone template (mirrors the real iOS screens) ---------------- */

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function IOSStatusBar({ inCall }) {
  const now = useClock();
  const hh = now.getHours() % 12 || 12;
  const mm = String(now.getMinutes()).padStart(2, '0');
  return (
    <div className="absolute top-0 inset-x-0 z-20 flex items-start justify-between px-8 pt-4">
      <span className="w-16 text-[15px] font-semibold leading-none pt-1.5" style={{ color: '#fff' }}>{hh}:{mm}</span>
      <span className="w-[104px] h-[28px] rounded-full bg-black flex items-center justify-end pr-2.5 gap-1.5">
        {inCall && <span className="w-[7px] h-[7px] rounded-full" style={{ background: '#ff9f0a' }} />}
        <span className="w-2.5 h-2.5 rounded-full" style={{ background: '#101014', boxShadow: 'inset 0 0 2.5px rgba(90,130,255,0.7)' }} />
      </span>
      <span className="w-16 flex items-center justify-end gap-1.5 pt-1" style={{ color: '#fff' }}>
        <Signal className="w-4 h-4" />
        <Wifi className="w-4 h-4" />
        <BatteryFull className="w-6 h-6" />
      </span>
    </div>
  );
}

function SlideToAnswer({ onAnswer }) {
  const trackRef = useRef(null);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startRef = useRef(0);
  const maxRef = useRef(0);
  const KNOB = 52;

  const onDown = (e) => {
    const track = trackRef.current;
    if (!track) return;
    maxRef.current = track.offsetWidth - KNOB - 12;
    startRef.current = e.clientX - dragX;
    setDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (!dragging) return;
    const x = e.clientX - startRef.current;
    setDragX(Math.max(0, Math.min(maxRef.current, x)));
  };
  const onUp = () => {
    if (!dragging) return;
    setDragging(false);
    if (dragX > maxRef.current * 0.5) onAnswer();
    else setDragX(0);
  };

  return (
    <div
      ref={trackRef}
      className="relative h-[62px] rounded-full mx-1 select-none touch-none"
      style={{ background: 'rgba(255,255,255,0.3)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)' }}
      onClick={() => { if (dragX === 0) onAnswer(); }}
      role="button"
      aria-label="Slide to answer"
    >
      <span className="absolute inset-0 flex items-center justify-center text-[20px] font-normal pl-12"
        style={{
          opacity: Math.max(0.1, 1 - dragX / 150),
          background: 'linear-gradient(100deg, rgba(255,255,255,0.55) 42%, #ffffff 50%, rgba(255,255,255,0.55) 58%)',
          backgroundSize: '220% 100%',
          WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
          animation: 'fc-shimmer 2.4s linear infinite'
        }}>
        slide to answer
      </span>
      <span
        className="absolute top-[5.5px] left-[6px] rounded-full bg-white flex items-center justify-center cursor-grab active:cursor-grabbing"
        style={{
          width: KNOB, height: KNOB,
          transform: `translateX(${dragX}px)`,
          transition: dragging ? 'none' : 'transform 0.25s ease',
          boxShadow: '0 2px 10px rgba(0,0,0,0.3)'
        }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onClick={(e) => e.stopPropagation()}
      >
        <Phone className="w-7 h-7" style={{ color: '#34c759', fill: '#34c759' }} />
      </span>
    </div>
  );
}

function IOSFrostBtn({ label, onClick, active, danger, dim, children }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-1.5" style={dim ? { opacity: 0.42 } : undefined}>
      <span className="rounded-full flex items-center justify-center"
        style={{
          width: 64, height: 64,
          background: danger ? '#ff3b30' : active ? '#ffffff' : 'rgba(255,255,255,0.18)',
          color: danger || active ? (danger ? '#fff' : '#14232b') : '#fff',
          backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)',
          border: '1px solid rgba(255,255,255,0.14)'
        }}>
        {children}
      </span>
      <span className="text-[11px]" style={{ color: 'rgba(255,255,255,0.9)' }}>{label}</span>
    </button>
  );
}

function KeypadDots() {
  return (
    <span className="grid grid-cols-3 gap-[3.5px]">
      {Array.from({ length: 9 }).map((_, i) => (
        <span key={i} className="w-[5.5px] h-[5.5px] rounded-full bg-current" />
      ))}
    </span>
  );
}

function IPhoneScreen(p) {
  const ringing = p.phase === 'ringing';
  // Ringing with a photo and no custom background: the photo is the
  // full-bleed Contact Poster, exactly like iOS 17+. In call, the same
  // photo becomes the heavily blurred, darkened backdrop.
  const poster = ringing && p.photo && !p.bgImage ? p.photo : null;
  const blurredPhoto = !ringing && p.photo && !p.bgImage ? p.photo : null;
  return (
    <div className="call-screen fixed inset-0 z-[2000] overflow-hidden" style={{ color: '#fff', fontFamily: '-apple-system, "SF Pro Text", "Segoe UI", Roboto, sans-serif' }}>
      {poster ? (
        <>
          <img src={poster} alt="" className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.38), rgba(0,0,0,0.05) 45%, rgba(0,0,0,0.42))' }} />
        </>
      ) : blurredPhoto ? (
        <>
          <img src={blurredPhoto} alt="" className="absolute inset-0 w-full h-full object-cover"
            style={{ filter: 'blur(34px) brightness(0.72) saturate(1.1)', transform: 'scale(1.25)' }} />
          <div className="absolute inset-0" style={{ background: 'rgba(10,12,20,0.25)' }} />
        </>
      ) : (
        <BgLayer
          bgImage={p.bgImage}
          fallbackGradient={ringing
            ? 'linear-gradient(180deg, #5d6a63 0%, #6a6a5f 34%, #776852 66%, #7d5f40 100%)'
            : 'linear-gradient(180deg, #5d7a8c 0%, #3c5f7c 38%, #2b5876 70%, #1d4e68 100%)'}
          imageOverlay="linear-gradient(180deg, rgba(0,0,0,0.5), rgba(0,0,0,0.28) 45%, rgba(0,0,0,0.52))"
        />
      )}
      <IOSStatusBar inCall={!ringing} />

      <div className="relative z-10 flex flex-col h-full px-7 pt-[96px] pb-8">
        {ringing ? (
          <>
            <h2 className="text-center font-semibold" style={{ fontSize: 36, color: '#fff', textShadow: '0 1px 10px rgba(0,0,0,0.3)', letterSpacing: '-0.01em' }}>{p.name}</h2>
            <p className="text-center mt-1.5" style={{ fontSize: 17, color: 'rgba(255,255,255,0.68)' }}>mobile</p>
            <div className="flex-1" />
            <div className="flex justify-between px-10 mb-6">
              <button onClick={p.onEnd} className="flex flex-col items-center gap-1.5" aria-label="Message">
                <span className="rounded-full flex items-center justify-center" style={{ width: 52, height: 52, background: 'rgba(255,255,255,0.24)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)' }}>
                  <MessageCircle className="w-6 h-6" style={{ color: '#fff' }} />
                </span>
                <span className="text-[11px]" style={{ color: 'rgba(255,255,255,0.95)' }}>Message</span>
              </button>
              <button onClick={p.onEnd} className="flex flex-col items-center gap-1.5" aria-label="Voicemail">
                <span className="rounded-full flex items-center justify-center" style={{ width: 52, height: 52, background: 'rgba(255,255,255,0.24)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)' }}>
                  <Voicemail className="w-6 h-6" style={{ color: '#fff' }} />
                </span>
                <span className="text-[11px]" style={{ color: 'rgba(255,255,255,0.95)' }}>Voicemail</span>
              </button>
            </div>
            <SlideToAnswer onAnswer={p.onAccept} />
          </>
        ) : (
          <>
            <h2 className="text-center font-semibold" style={{ fontSize: 32, color: '#fff', letterSpacing: '-0.01em' }}>{p.name}</h2>
            <p className="text-center mt-1" style={{ fontSize: 17, color: 'rgba(255,255,255,0.72)' }}>{p.callTime}</p>
            <div style={{ height: '11%' }} />
            <div className="grid grid-cols-3 gap-x-8 gap-y-7 justify-items-center px-3">
              <IOSFrostBtn label="mute" onClick={p.toggleMute} active={p.muted}>{p.muted ? <MicOff className="w-7 h-7" /> : <Mic className="w-7 h-7" />}</IOSFrostBtn>
              <IOSFrostBtn label="keypad"><KeypadDots /></IOSFrostBtn>
              <IOSFrostBtn label="audio" onClick={p.toggleSpeaker} active={p.speaker}><Volume2 className="w-7 h-7" /></IOSFrostBtn>
              <IOSFrostBtn label="add call"><UserPlus className="w-7 h-7" /></IOSFrostBtn>
              <IOSFrostBtn label="FaceTime" dim><Video className="w-7 h-7" /></IOSFrostBtn>
              <IOSFrostBtn label="contacts"><User className="w-7 h-7" /></IOSFrostBtn>
            </div>
            <div className="flex-1" />
            <div className="flex justify-center mb-1">
              <button onClick={p.onEnd} aria-label="End call"
                className="rounded-full flex items-center justify-center active:scale-95 transition-transform"
                style={{ width: 66, height: 66, background: '#ff3b30', boxShadow: '0 4px 18px rgba(0,0,0,0.35)' }}>
                <Phone className="w-8 h-8" style={{ color: '#fff', fill: '#fff', transform: 'rotate(135deg)' }} />
              </button>
            </div>
          </>
        )}
        <div className="mx-auto mt-5 rounded-full" style={{ width: 134, height: 5, background: 'rgba(255,255,255,0.85)' }} />
      </div>
    </div>
  );
}

/* ---------------- Android (Google Phone / Pixel style) + Simple ---------------- */

function useAppTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.getAttribute('data-theme') || 'dark');
  useEffect(() => {
    const el = document.documentElement;
    const obs = new MutationObserver(() => setTheme(el.getAttribute('data-theme') || 'dark'));
    obs.observe(el, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);
  return theme;
}

function PixelStatusBar({ dark }) {
  const now = useClock();
  const hh = now.getHours() % 12 || 12;
  const mm = String(now.getMinutes()).padStart(2, '0');
  const color = dark ? '#e8eaed' : '#1c1e21';
  return (
    <div className="absolute top-0 inset-x-0 z-20 flex items-start justify-between px-7 pt-4">
      <span className="w-16 text-[13.5px] font-semibold leading-none pt-1" style={{ color }}>{hh}:{mm}</span>
      <span className="w-[17px] h-[17px] rounded-full bg-black ring-2 ring-black/70" />
      <span className="w-16 flex items-center justify-end gap-1.5" style={{ color }}>
        <Signal className="w-4 h-4" />
        <Wifi className="w-4 h-4" />
        <BatteryFull className="w-6 h-6" />
      </span>
    </div>
  );
}

function AnswerSwipe({ dark, onAccept, onEnd }) {
  const trackRef = useRef(null);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startRef = useRef(0);
  const maxRef = useRef(0);
  const KNOB = 60;

  const onDown = (e) => {
    const track = trackRef.current;
    if (!track) return;
    maxRef.current = (track.offsetWidth - KNOB) / 2 - 6;
    startRef.current = e.clientX - dragX;
    setDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (!dragging) return;
    const x = e.clientX - startRef.current;
    setDragX(Math.max(-maxRef.current, Math.min(maxRef.current, x)));
  };
  const onUp = () => {
    if (!dragging) return;
    setDragging(false);
    if (dragX > maxRef.current * 0.45) onAccept();
    else if (dragX < -maxRef.current * 0.45) onEnd();
    else setDragX(0);
  };

  const thumbBg = dragX > 34 ? '#188038' : dragX < -34 ? '#d93025' : '#ffffff';
  const thumbFg = dragX > 34 || dragX < -34 ? '#ffffff' : '#188038';
  return (
    <div ref={trackRef} className="relative h-[76px] rounded-full select-none touch-none mx-1"
      style={{ background: dark ? '#26262b' : '#e2e6ee' }}>
      <button onClick={onEnd} className="absolute left-0 top-0 h-full pl-5 pr-3 flex items-center gap-1.5 text-[15px] font-medium"
        style={{ color: dark ? '#f2b8b5' : '#b3261e' }} aria-label="Decline">
        <Phone className="w-5 h-5" style={{ fill: 'currentColor', transform: 'rotate(135deg)' }} /> Decline
      </button>
      <button onClick={onAccept} className="absolute right-0 top-0 h-full pr-5 pl-3 flex items-center gap-1.5 text-[15px] font-medium"
        style={{ color: dark ? '#a8dab5' : '#137333' }} aria-label="Answer">
        Answer <Phone className="w-5 h-5" style={{ fill: 'currentColor' }} />
      </button>
      <span
        className="absolute top-[8px] left-1/2 rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing shadow-md"
        style={{
          width: KNOB, height: KNOB, background: thumbBg,
          transform: `translateX(calc(-50% + ${dragX}px))`,
          transition: dragging ? 'none' : 'transform 0.25s ease, background 0.15s ease'
        }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <Phone className="w-7 h-7" style={{ color: thumbFg, fill: thumbFg }} />
      </span>
    </div>
  );
}

function PixelOvalBtn({ label, onClick, active, dark, children }) {
  return (
    <button onClick={onClick} aria-label={label}
      className="flex flex-col items-center justify-center gap-0.5 transition-all duration-200"
      style={{
        width: 82, height: 62,
        borderRadius: active ? 18 : 999,
        background: active ? (dark ? '#a8c7fa' : '#0b57d0') : (dark ? '#26262b' : '#e7e4ef'),
        color: active ? (dark ? '#062e6f' : '#ffffff') : (dark ? '#e8eaed' : '#2b2d30'),
        boxShadow: '0 1px 3px rgba(0,0,0,0.12)'
      }}>
      {children}
      <span className="text-[10.5px] font-medium leading-none">{label}</span>
    </button>
  );
}

function AndroidScreen(p) {
  const appTheme = useAppTheme();
  const dark = p.bgImage ? true : appTheme !== 'light';
  const C = dark
    ? { text: '#e8eaed', sub: '#9aa0a6', chip: '#26262b' }
    : { text: '#1c1e21', sub: '#5f6368', chip: '#e7e4ef' };
  const ringing = p.phase === 'ringing';
  const scallop = '58% 42% 55% 45% / 55% 48% 52% 45%';
  return (
    <div className="call-screen fixed inset-0 z-[2000] overflow-hidden" style={{ color: C.text, fontFamily: '"Google Sans", Roboto, "Segoe UI", sans-serif' }}>
      <BgLayer
        bgImage={p.bgImage}
        fallbackGradient={dark ? '#131314' : '#f8fafd'}
        imageOverlay="linear-gradient(180deg, rgba(0,0,0,0.4), rgba(0,0,0,0.15) 45%, rgba(0,0,0,0.45))"
      />
      <PixelStatusBar dark={dark} />
      <div className="relative z-10 flex flex-col h-full px-6 pt-[64px] pb-9">
        {!ringing && (
          <p className="text-center text-[13px] font-medium tabular-nums" style={{ color: p.bgImage ? 'rgba(255,255,255,0.85)' : C.sub }}>{p.callTime}</p>
        )}
        <div className="text-center mt-2">
          <h2 className="font-medium" style={{ fontSize: 34, color: p.bgImage ? '#fff' : C.text, letterSpacing: '-0.01em' }}>{p.name}</h2>
          <p className="text-[14.5px] mt-1" style={{ color: p.bgImage ? 'rgba(255,255,255,0.8)' : C.sub }}>Mobile</p>
        </div>

        <div className="flex justify-center mt-10">
          {p.photo ? (
            <img src={p.photo} alt=""
              className="object-cover shadow-lg"
              style={{
                width: ringing ? 148 : 112, height: ringing ? 148 : 112,
                borderRadius: ringing ? scallop : '50%',
                animation: ringing ? 'fc-spin-slow 26s linear infinite' : 'none'
              }} />
          ) : (
            <div className="flex items-center justify-center font-bold text-white shadow-lg"
              style={{
                width: ringing ? 148 : 112, height: ringing ? 148 : 112, fontSize: ringing ? 56 : 42,
                background: 'linear-gradient(135deg, #d946ef, #7c3aed)',
                borderRadius: ringing ? scallop : '50%',
                animation: ringing ? 'fc-spin-slow 26s linear infinite' : 'none'
              }}>
              {p.initial}
            </div>
          )}
        </div>

        <div className="flex-1" />

        {ringing ? (
          <div className="space-y-5">
            <div className="flex justify-center gap-2.5">
              <button onClick={p.onEnd} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-[13.5px] font-medium"
                style={{ background: p.bgImage ? 'rgba(20,20,25,0.55)' : C.chip, color: p.bgImage ? '#fff' : C.text }}>
                <BellRing className="w-4 h-4" /> Urgent?
              </button>
              <button onClick={p.onEnd} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-[13.5px] font-medium"
                style={{ background: p.bgImage ? 'rgba(20,20,25,0.55)' : C.chip, color: p.bgImage ? '#fff' : C.text }}>
                <MessageSquare className="w-4 h-4" /> Message
              </button>
            </div>
            <AnswerSwipe dark={dark} onAccept={p.onAccept} onEnd={p.onEnd} />
          </div>
        ) : (
          <div className="space-y-7">
            <div className="flex justify-center gap-3">
              <PixelOvalBtn label="Keypad" dark={dark}><KeypadDots /></PixelOvalBtn>
              <PixelOvalBtn label="Mute" dark={dark} onClick={p.toggleMute} active={p.muted}>
                {p.muted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
              </PixelOvalBtn>
              <PixelOvalBtn label="Speaker" dark={dark} onClick={p.toggleSpeaker} active={p.speaker}><Volume2 className="w-6 h-6" /></PixelOvalBtn>
              <PixelOvalBtn label="More" dark={dark}><MoreVertical className="w-6 h-6" /></PixelOvalBtn>
            </div>
            <div className="flex justify-center">
              <button onClick={p.onEnd} aria-label="End call"
                className="h-[66px] w-[204px] rounded-full flex items-center justify-center shadow-md active:scale-[0.98] transition-transform"
                style={{ background: '#d93025' }}>
                <Phone className="w-8 h-8 text-white" style={{ fill: '#fff', transform: 'rotate(135deg)' }} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SimpleScreen(p) {
  const appTheme = useAppTheme();
  const dark = p.bgImage ? true : appTheme !== 'light';
  const text = dark ? '#ffffff' : '#17171c';
  const sub = dark ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.55)';
  return (
    <div className="call-screen fixed inset-0 z-[2000] overflow-hidden">
      <BgLayer bgImage={p.bgImage} fallbackGradient={dark ? '#0a0a0f' : '#f2f2f5'} />
      <div className="relative z-10 flex flex-col items-center justify-between h-full px-6 pt-24 pb-16">
        <div className="text-center">
          <Avatar photo={p.photo} initial={p.initial} size={96} />
          <h2 className="text-2xl font-bold mt-5" style={{ color: p.bgImage ? '#fff' : text }}>{p.name}</h2>
          <p className="text-sm mt-1.5" style={{ color: p.bgImage ? 'rgba(255,255,255,0.75)' : sub }}>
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
  const [bgImage, setBgImage] = useState(() => lsGet(LS.bg, ''));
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
  const bgInputRef = useRef(null);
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

  const schedule = (seconds, opts = {}) => {
    const secs = typeof seconds === 'number' ? seconds : delay;
    lsSet(LS.name, callerName);
    // Fullscreen only inside a real tap gesture; the AI-agent auto
    // path passes fullscreen:false and skips it (browsers would
    // reject the call without a gesture anyway).
    if (opts.fullscreen !== false) enterFullscreen();
    clearTimers();
    setPhase('waiting');
    setWaitLeft(secs);
    const countdown = setInterval(() => setWaitLeft((v) => Math.max(0, v - 1)), 1000);
    const ringAt = setTimeout(() => {
      clearInterval(countdown);
      setPhase('ringing');
      ring.start(ringtone, ringAudio);
    }, secs * 1000);
    timersRef.current = [countdown, ringAt];
  };

  // AI agent intent: the assistant can set a fake call by voice
  // ("fake call 20 second mein lagao"). It stores the intent and
  // navigates here; if the intent is fresh, start the wait right
  // away so the call rings after the delay with no tap needed.
  useEffect(() => {
    try {
      const raw = localStorage.getItem('sh-fakecall-intent');
      if (!raw) return;
      localStorage.removeItem('sh-fakecall-intent');
      const intent = JSON.parse(raw);
      const secs = Math.min(3600, Math.max(5, parseInt(intent.delaySeconds, 10) || 0));
      if (secs && Date.now() - (intent.at || 0) < 3 * 60 * 1000) {
        setDelay(secs);
        schedule(secs, { fullscreen: false });
      }
    } catch { /* a bad intent is ignored */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  const onBgFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxDim = 900;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      setBgImage(dataUrl);
      lsSetIfFits(LS.bg, dataUrl);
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
      lsSetIfFits(LS.ringAudio, dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const name = callerName.trim() || 'Mummy';
  const initial = name.charAt(0).toUpperCase();
  const screenProps = {
    t, photo, bgImage, initial, name, phase,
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
            <label className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>{t('fcBackground')}</label>
            <div className="flex items-center gap-3 mt-2">
              {bgImage
                ? <img src={bgImage} alt="" className="w-16 h-12 rounded-lg object-cover" style={{ border: '1px solid var(--border-color)' }} />
                : <span className="w-16 h-12 rounded-lg" style={{ background: 'linear-gradient(180deg, #66766e, #8a6a4c)', border: '1px solid var(--border-color)' }} />}
              <button onClick={() => bgInputRef.current?.click()} className="px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5" style={chipStyle(false)}>
                <ImagePlus className="w-3.5 h-3.5" /> {bgImage ? t('fcBgChange') : t('fcBgAdd')}
              </button>
              {bgImage && (
                <button onClick={() => { setBgImage(''); lsSet(LS.bg, null); }} className="px-3 py-2 rounded-full text-xs font-bold text-red-400 flex items-center gap-1" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)' }}>
                  <Trash2 className="w-3.5 h-3.5" /> {t('fcRemove')}
                </button>
              )}
              <input ref={bgInputRef} type="file" accept="image/*" className="hidden" onChange={onBgFile} />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>{t('fcTemplate')}</label>
            <div className="grid grid-cols-3 gap-2 mt-2">
              {[
                { id: 'iphone', label: t('fcTplIphone'), bg: 'linear-gradient(180deg,#66766e,#8a6a4c)' },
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
