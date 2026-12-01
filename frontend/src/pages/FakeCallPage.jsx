import { useState, useEffect, useRef, useCallback } from 'react';
import { Phone, PhoneOff, Mic, MicOff, Volume2, Grid3X3, User, Clock, X } from 'lucide-react';

/**
 * Fake Call — an escape prop for uncomfortable situations.
 *
 * Schedule a call from a chosen name; after the delay the phone
 * "rings" with a synthesized ringtone (WebAudio, no audio files) and
 * vibration, showing a realistic incoming-call screen. Accepting
 * shows an in-call screen with a running timer. It is a prop: no real
 * call happens, and a small SafeHer watermark stays visible so the
 * screen is never mistaken for a genuine system call UI.
 */

const DELAYS = [
  { label: 'Abhi turant', seconds: 3 },
  { label: '10 second', seconds: 10 },
  { label: '1 minute', seconds: 60 },
  { label: '5 minute', seconds: 300 }
];

function useRingtone() {
  const ctxRef = useRef(null);
  const timerRef = useRef(null);

  const stop = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    if (ctxRef.current) { ctxRef.current.close().catch(() => {}); ctxRef.current = null; }
    if (navigator.vibrate) { try { navigator.vibrate(0); } catch { /* noop */ } }
  }, []);

  const start = useCallback(() => {
    stop();
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      ctxRef.current = ctx;
      const ringOnce = () => {
        if (!ctxRef.current) return;
        const t0 = ctx.currentTime;
        // Classic dual-tone ring burst (440 + 480 Hz), 1.6s on
        [440, 480].forEach((freq) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.frequency.value = freq;
          osc.type = 'sine';
          gain.gain.setValueAtTime(0, t0);
          gain.gain.linearRampToValueAtTime(0.06, t0 + 0.05);
          gain.gain.setValueAtTime(0.06, t0 + 1.5);
          gain.gain.linearRampToValueAtTime(0, t0 + 1.6);
          osc.connect(gain).connect(ctx.destination);
          osc.start(t0);
          osc.stop(t0 + 1.65);
        });
        if (navigator.vibrate) { try { navigator.vibrate([600, 200, 600]); } catch { /* noop */ } }
      };
      ringOnce();
      timerRef.current = setInterval(ringOnce, 3200);
    } catch {
      // No audio available — the visual ring screen still works.
    }
  }, [stop]);

  useEffect(() => stop, [stop]);
  return { start, stop };
}

function formatCallTime(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export default function FakeCallPage() {
  const [phase, setPhase] = useState('setup'); // setup | waiting | ringing | incall
  const [callerName, setCallerName] = useState('Mummy');
  const [delay, setDelay] = useState(10);
  const [waitLeft, setWaitLeft] = useState(0);
  const [callSeconds, setCallSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(false);
  const ringtone = useRingtone();
  const timersRef = useRef([]);

  const clearTimers = () => {
    timersRef.current.forEach((t) => { clearTimeout(t); clearInterval(t); });
    timersRef.current = [];
  };

  useEffect(() => clearTimers, []);

  const schedule = () => {
    clearTimers();
    setPhase('waiting');
    setWaitLeft(delay);
    const countdown = setInterval(() => setWaitLeft((v) => Math.max(0, v - 1)), 1000);
    const ringAt = setTimeout(() => {
      clearInterval(countdown);
      setPhase('ringing');
      ringtone.start();
    }, delay * 1000);
    timersRef.current = [countdown, ringAt];
  };

  const cancelWait = () => {
    clearTimers();
    setPhase('setup');
  };

  const accept = () => {
    ringtone.stop();
    setCallSeconds(0);
    setPhase('incall');
    const t = setInterval(() => setCallSeconds((v) => v + 1), 1000);
    timersRef.current = [t];
  };

  const endCall = () => {
    ringtone.stop();
    clearTimers();
    setPhase('setup');
    setMuted(false);
    setSpeaker(false);
  };

  const initial = (callerName.trim() || 'M').charAt(0).toUpperCase();

  return (
    <div className="max-w-xl mx-auto px-4 py-10 pb-16">
      <div className="text-center">
        <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl" style={{ background: 'rgba(217,70,239,0.12)', border: '1px solid rgba(217,70,239,0.35)' }}>
          <Phone className="w-7 h-7 text-fuchsia-400" />
        </span>
        <h1 className="text-2xl md:text-3xl font-extrabold mt-4" style={{ color: 'var(--text-primary)' }}>Fake Call</h1>
        <p className="text-sm mt-2 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Asahaj sthiti se nikalne ke liye nakli call. Naam aur samay chuno, phone par asal jaisi call screen aayegi.
          Koi asal call nahi lagti — ye sirf ek bahana hai, surakshit nikalne ke liye.
        </p>
      </div>

      {phase === 'setup' && (
        <div className="rounded-3xl p-6 mt-8 space-y-5" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}>
          <div>
            <label className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Kis ke naam se call aaye?</label>
            <div className="relative mt-2">
              <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-fuchsia-400" />
              <input
                value={callerName}
                onChange={(e) => setCallerName(e.target.value)}
                maxLength={30}
                placeholder="Mummy, Didi, Papa…"
                className="w-full rounded-xl py-3 pl-10 pr-3 text-sm outline-none"
                style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
              <Clock className="w-3.5 h-3.5" /> Call kitni der me aaye?
            </label>
            <div className="flex flex-wrap gap-2 mt-2">
              {DELAYS.map((d) => (
                <button
                  key={d.seconds}
                  onClick={() => setDelay(d.seconds)}
                  className="px-4 py-2 rounded-full text-sm font-semibold transition-colors"
                  style={delay === d.seconds
                    ? { background: 'var(--brand)', color: '#fff' }
                    : { background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
          <button
            onClick={schedule}
            className="w-full py-3.5 rounded-xl font-bold text-white text-sm flex items-center justify-center gap-2"
            style={{ background: 'linear-gradient(135deg, #d946ef, #7c3aed)' }}
          >
            <Phone className="w-4 h-4" /> Call Schedule Karo
          </button>
        </div>
      )}

      {phase === 'waiting' && (
        <div className="rounded-3xl p-8 mt-8 text-center" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            <strong style={{ color: 'var(--text-primary)' }}>{callerName || 'Mummy'}</strong> ki call aane wali hai
          </p>
          <p className="text-5xl font-extrabold mt-3 tabular-nums" style={{ color: 'var(--text-primary)' }}>{waitLeft}s</p>
          <p className="text-xs mt-3" style={{ color: 'var(--text-muted)' }}>Phone ko haath me rakho aur screen band mat karo.</p>
          <button onClick={cancelWait} className="mt-5 px-5 py-2.5 rounded-xl text-xs font-bold text-red-400" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)' }}>
            Cancel karo
          </button>
        </div>
      )}

      {(phase === 'ringing' || phase === 'incall') && (
        <div className="fixed inset-0 z-[2000] flex flex-col items-center justify-between py-14 px-6" style={{ background: 'linear-gradient(180deg, #17102b 0%, #0b0714 100%)' }}>
          <div className="text-center mt-6">
            <div className="w-24 h-24 rounded-full mx-auto flex items-center justify-center text-4xl font-extrabold text-white" style={{ background: 'linear-gradient(135deg, #d946ef, #7c3aed)' }}>
              {initial}
            </div>
            <h2 className="text-3xl font-bold text-white mt-5">{callerName || 'Mummy'}</h2>
            <p className="text-sm mt-1.5" style={{ color: 'rgba(255,255,255,0.65)' }}>
              {phase === 'ringing' ? 'mobile se call aa rahi hai…' : formatCallTime(callSeconds)}
            </p>
          </div>

          {phase === 'incall' && (
            <div className="flex items-center gap-6">
              <button onClick={() => setMuted((v) => !v)} className="flex flex-col items-center gap-1.5 text-white/80" aria-label="Mute">
                <span className="w-14 h-14 rounded-full flex items-center justify-center" style={{ background: muted ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.14)', color: muted ? '#17102b' : '#fff' }}>
                  {muted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
                </span>
                <span className="text-[10px]">Mute</span>
              </button>
              <button onClick={() => setSpeaker((v) => !v)} className="flex flex-col items-center gap-1.5 text-white/80" aria-label="Speaker">
                <span className="w-14 h-14 rounded-full flex items-center justify-center" style={{ background: speaker ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.14)', color: speaker ? '#17102b' : '#fff' }}>
                  <Volume2 className="w-6 h-6" />
                </span>
                <span className="text-[10px]">Speaker</span>
              </button>
              <span className="flex flex-col items-center gap-1.5 text-white/80">
                <span className="w-14 h-14 rounded-full flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.14)' }}>
                  <Grid3X3 className="w-6 h-6 text-white" />
                </span>
                <span className="text-[10px]">Keypad</span>
              </span>
            </div>
          )}

          <div className="w-full max-w-xs">
            {phase === 'ringing' ? (
              <div className="flex items-center justify-between px-4">
                <div className="flex flex-col items-center gap-1.5">
                  <button onClick={endCall} className="w-16 h-16 rounded-full flex items-center justify-center" style={{ background: '#ef4444' }} aria-label="Decline">
                    <PhoneOff className="w-7 h-7 text-white" />
                  </button>
                  <span className="text-[11px] text-white/70">Decline</span>
                </div>
                <div className="flex flex-col items-center gap-1.5">
                  <button onClick={accept} className="w-16 h-16 rounded-full flex items-center justify-center animate-pulse" style={{ background: '#22c55e', boxShadow: '0 0 0 10px rgba(34,197,94,0.18)' }} aria-label="Accept">
                    <Phone className="w-7 h-7 text-white" />
                  </button>
                  <span className="text-[11px] text-white/70">Accept</span>
                </div>
              </div>
            ) : (
              <div className="flex justify-center">
                <button onClick={endCall} className="w-16 h-16 rounded-full flex items-center justify-center" style={{ background: '#ef4444' }} aria-label="End call">
                  <PhoneOff className="w-7 h-7 text-white" />
                </button>
              </div>
            )}
            <p className="text-center text-[10px] mt-6 flex items-center justify-center gap-1" style={{ color: 'rgba(255,255,255,0.35)' }}>
              <X className="w-3 h-3" /> SafeHer Fake Call — ye nakli call hai
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
