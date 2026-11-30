import { useRef, useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Shield, ShieldAlert, AlertTriangle, Siren, Hand, Route, UserPlus,
  PhoneCall, CheckCircle2, MapPin, Navigation, Camera, Video, X
} from 'lucide-react';
import { compressImageToDataUri, videoFileToDataUri } from '../utils/mediaCapture';

const HOLD_MS = 2000;

const MODES = [
  { id: 'unsafe', label: 'Unsafe', icon: ShieldAlert, hint: 'SOS + your location' },
  { id: 'threat', label: 'Threat', icon: AlertTriangle, hint: 'SOS + your location' },
  { id: 'police', label: 'Police', icon: Siren, hint: 'Guardians alerted. Call 112 below.' },
];

const THEMES = {
  unsafe: {
    glow: 'bg-pink-600/25', tab: 'bg-pink-600/25 border-pink-500/50 text-pink-300 shadow-pink-950/50',
    circle: 'from-pink-300 via-pink-500 to-rose-600 shadow-pink-600/50', ring: '#f472b6', tick: '#f9a8d4',
    chip: 'bg-pink-500/15 border-pink-500/30 text-pink-400',
  },
  threat: {
    glow: 'bg-amber-500/25', tab: 'bg-amber-500/20 border-amber-400/50 text-amber-300 shadow-amber-950/50',
    circle: 'from-amber-300 via-amber-500 to-orange-600 shadow-amber-600/50', ring: '#fbbf24', tick: '#fcd34d',
    chip: 'bg-amber-500/15 border-amber-400/30 text-amber-400',
  },
  police: {
    glow: 'bg-sky-500/25', tab: 'bg-sky-500/20 border-sky-400/50 text-sky-300 shadow-sky-950/50',
    circle: 'from-sky-300 via-sky-500 to-blue-700 shadow-sky-600/50', ring: '#38bdf8', tick: '#7dd3fc',
    chip: 'bg-sky-500/15 border-sky-400/30 text-sky-400',
  },
};

const formatAccuracy = (m) => {
  if (!m && m !== 0) return null;
  if (m >= 1000) return `about ${(m / 1000).toFixed(m >= 10000 ? 0 : 1)} km`;
  return `about ${Math.round(m)} m`;
};

const formatClock = (d) => {
  try { return new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }); }
  catch { return ''; }
};

const formatElapsed = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const hh = String(Math.floor(s / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
};

/**
 * Reel-style "Hold for help" SOS panel (v2).
 * Hold the circle 2 seconds to fire the real SOS (/sos/trigger via onTrigger).
 * Releasing early cancels — no accidental SOS. When an SOS is active it turns
 * into the alert screen: live timer, location accuracy, sent confirmation
 * and an "I'm Safe" resolve button.
 */
export const HoldForHelp = ({ onTrigger, activeSos, onResolve, accuracy, locationUpdatedAt, guardiansCount }) => {
  const [mode, setMode] = useState('unsafe');
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const [fired, setFired] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [confirmAlt, setConfirmAlt] = useState(false);
  // Optional one-tap media attached to the next SOS (Order 1).
  // Data URIs, size-capped client-side and re-validated server-side.
  const [photoData, setPhotoData] = useState(null);
  const [videoData, setVideoData] = useState(null);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [mediaError, setMediaError] = useState('');
  const photoInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const rafRef = useRef(null);
  const startRef = useRef(0);

  const handlePhotoPick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setMediaBusy(true);
    setMediaError('');
    const res = await compressImageToDataUri(file);
    setMediaBusy(false);
    if (res.dataUrl) setPhotoData(res.dataUrl);
    else setMediaError(res.error === 'too-large' ? 'Photo too large — try again.' : 'Photo could not be read.');
  };

  const handleVideoPick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setMediaBusy(true);
    setMediaError('');
    const res = await videoFileToDataUri(file);
    setMediaBusy(false);
    if (res.dataUrl) setVideoData(res.dataUrl);
    else setMediaError(res.error === 'too-large' ? 'Video too large (max 5 MB) — record a shorter clip.' : 'Video could not be added.');
  };

  const theme = THEMES[mode];
  const activeMode = MODES.find((m) => m.id === mode);

  const cancelHold = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    setHolding(false);
    setProgress(0);
  }, []);

  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); }, []);

  // Live timer while an SOS is active
  useEffect(() => {
    if (!activeSos) { setElapsed(0); return; }
    const from = activeSos.createdAt ? new Date(activeSos.createdAt).getTime() : Date.now();
    const update = () => setElapsed(Date.now() - from);
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [activeSos]);

  const fireSos = () => {
    setConfirmAlt(false);
    setFired(true);
    if (navigator.vibrate) navigator.vibrate(200);
    Promise.resolve(onTrigger?.(mode, { photoData, videoData })).finally(() => setTimeout(() => setFired(false), 4000));
  };

  const startHold = () => {
    if (activeSos || fired) return;
    setHolding(true);
    startRef.current = performance.now();
    const tick = (now) => {
      const p = Math.min((now - startRef.current) / HOLD_MS, 1);
      setProgress(p);
      if (p >= 1) {
        rafRef.current = null;
        setHolding(false);
        fireSos();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const R = 118;
  const CIRC = 2 * Math.PI * R;
  const litTicks = Math.floor(progress * 60);
  const ticks = Array.from({ length: 60 });
  const accuracyText = formatAccuracy(accuracy);

  return (
    <section id="hold-sos" className="hold-for-help rounded-3xl border border-white/10 bg-[#0d0714] bg-gradient-to-b from-[#1c0b28] via-[#0d0714] to-[#0d0714] p-5 md:p-6 overflow-hidden relative">
      <div className={`absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full blur-3xl pointer-events-none transition-colors duration-500 ${theme.glow}`} />

      {/* Header */}
      <div className="relative flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className={`p-2 rounded-xl border transition-colors ${theme.chip}`}>
            <Shield className="w-5 h-5" />
          </span>
          <div>
            <h3 className="text-lg font-extrabold text-white leading-tight">Women&apos;s Safety</h3>
            <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
              {typeof guardiansCount !== 'number' ? (
                <><span className="w-2 h-2 rounded-full bg-slate-500 inline-block" /> Guardian status unavailable</>
              ) : guardiansCount > 0 ? (
                <><span className="w-2 h-2 rounded-full bg-emerald-400 sos-live-dot inline-block" /> {guardiansCount} approved guardian{guardiansCount === 1 ? '' : 's'} will be alerted</>
              ) : (
                <><span className="w-2 h-2 rounded-full bg-amber-400 inline-block" /> No guardians — SOS recorded, nobody alerted</>
              )}
            </p>
          </div>
        </div>
        <Link to="/profile" aria-label="Profile" className="p-2 rounded-full bg-white/5 border border-white/10 text-slate-300 hover:text-white">
          <UserPlus className="w-4 h-4" />
        </Link>
      </div>

      {activeSos ? (
        /* ── Alert active screen ─────────────────────────────── */
        <div className="relative mt-6 space-y-4">
          <div className="flex items-center justify-between rounded-2xl bg-red-500/10 border border-red-500/30 px-4 py-3">
            <span className="flex items-center gap-2 text-sm font-extrabold text-red-300">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse inline-block" />
              Alert active
            </span>
            <span className="font-mono text-lg font-bold text-white" aria-live="off">{formatElapsed(elapsed)}</span>
          </div>

          <div className="rounded-2xl bg-black/40 border border-white/5 px-4 py-4 flex items-center gap-4">
            <span className="relative flex items-center justify-center w-14 h-14 shrink-0">
              <span className="absolute inset-0 rounded-full bg-pink-500/25 sos-ripple" />
              <span className="absolute inset-2 rounded-full bg-pink-500/20 sos-ripple" style={{ animationDelay: '0.9s' }} />
              <MapPin className="w-6 h-6 text-pink-400 relative" />
            </span>
            <div className="text-xs space-y-1">
              <p className="text-white font-bold flex items-center gap-1.5"><Navigation className="w-3.5 h-3.5 text-pink-400" /> Live location sharing on</p>
              {accuracyText && <p className="text-slate-400">Accurate to {accuracyText}</p>}
              {locationUpdatedAt && <p className="text-slate-400">Updated {formatClock(locationUpdatedAt)}</p>}
            </div>
          </div>

          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3.5 flex items-center gap-3 sos-success-pop">
            <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
            <div>
              <p className="text-sm font-extrabold text-emerald-300">Alert sent</p>
              <p className="text-[11px] text-emerald-200/70">
                {typeof guardiansCount === 'number'
                  ? guardiansCount > 0
                    ? `${guardiansCount} trusted contact${guardiansCount === 1 ? '' : 's'} notified in SafeHer, with your location.`
                    : 'Alert recorded. No guardian was notified.'
                  : 'Alert created and recorded with your location.'}
              </p>
            </div>
          </div>

          <div className="text-center space-y-2.5 pt-1">
            <p className="text-[11px] text-slate-500">Pressed by mistake, or safe now?</p>
            <button
              onClick={onResolve}
              className="w-full py-3.5 rounded-2xl border-2 border-emerald-500/70 text-emerald-300 font-extrabold text-sm hover:bg-emerald-500/10 active:scale-[0.98] transition-all"
            >
              ✓ I&apos;m Safe — end this alert
            </button>
          </div>
        </div>
      ) : (
        /* ── Idle / hold screen ──────────────────────────────── */
        <>
          <div className="relative mt-5 grid grid-cols-3 gap-1 p-1 rounded-2xl bg-black/40 border border-white/5" role="tablist" aria-label="Emergency type">
            {MODES.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                role="tab"
                aria-selected={mode === id}
                onClick={() => setMode(id)}
                className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold border transition-all duration-300 ${
                  mode === id ? `${theme.tab} shadow-lg` : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-5 h-5" /> {label}
              </button>
            ))}
          </div>

          <div className="relative mt-7 flex flex-col items-center select-none">
            <div className="relative">
              {!holding && !fired && (
                <>
                  <span className={`absolute inset-0 rounded-full sos-ripple ${theme.glow}`} />
                  <span className={`absolute inset-0 rounded-full sos-ripple ${theme.glow}`} style={{ animationDelay: '1.3s' }} />
                </>
              )}
              <button
                aria-label="Press and hold for 2 seconds to send SOS"
                onPointerDown={startHold}
                onPointerUp={cancelHold}
                onPointerLeave={cancelHold}
                onPointerCancel={cancelHold}
                onContextMenu={(e) => e.preventDefault()}
                onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !holding) startHold(); }}
                onKeyUp={cancelHold}
                className="relative w-60 h-60 rounded-full focus:outline-none focus:ring-4 focus:ring-white/25 touch-none block"
                style={{ WebkitTapHighlightColor: 'transparent' }}
              >
                <svg viewBox="0 0 260 260" className="absolute inset-0 w-full h-full -rotate-90">
                  {ticks.map((_, i) => {
                    const a = (i / 60) * Math.PI * 2;
                    const x1 = 130 + Math.cos(a) * 124, y1 = 130 + Math.sin(a) * 124;
                    const x2 = 130 + Math.cos(a) * 128, y2 = 130 + Math.sin(a) * 128;
                    return (
                      <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={theme.tick}
                        strokeOpacity={i < litTicks ? 1 : 0.3} strokeWidth={i < litTicks ? 3 : 2} />
                    );
                  })}
                  <circle cx="130" cy="130" r={R} fill="none" stroke={theme.ring} strokeOpacity="0.25" strokeWidth="5" />
                  <circle cx="130" cy="130" r={R} fill="none" stroke={theme.ring} strokeWidth="5" strokeLinecap="round"
                    strokeDasharray={CIRC} strokeDashoffset={CIRC * (1 - progress)} className="transition-[stroke] duration-300" />
                </svg>
                <span className={`absolute inset-[14px] rounded-full bg-gradient-to-b ${theme.circle} flex flex-col items-center justify-center gap-1.5 text-[#2b0716] transition-all duration-300 ${holding ? 'scale-95 brightness-110' : ''}`}>
                  {fired ? (
                    <span className="sos-success-pop flex flex-col items-center gap-1.5">
                      <CheckCircle2 className="w-11 h-11" />
                      <span className="text-xl font-extrabold">SOS sent</span>
                    </span>
                  ) : holding ? (
                    <>
                      <span className="text-5xl font-black tabular-nums">{Math.round(progress * 100)}%</span>
                      <span className="text-xs font-extrabold">Keep holding…</span>
                    </>
                  ) : (
                    <>
                      <Hand className="w-10 h-10" />
                      <span className="text-xl font-extrabold">Hold for help</span>
                      <span className="text-[11px] font-bold text-black/55 px-5 text-center leading-snug">{activeMode.hint}</span>
                    </>
                  )}
                </span>
              </button>
            </div>
            <p className="mt-4 text-xs font-semibold text-slate-300" aria-live="polite">
              {holding ? `Sending in ${Math.ceil((1 - progress) * 2)}… keep holding` : fired ? 'Alert sent' : 'Press and hold for 2 seconds'}
            </p>
            {(accuracyText || locationUpdatedAt) && !holding && (
              <p className="mt-1.5 text-[11px] text-slate-500 flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                {accuracyText ? `Accurate to ${accuracyText}` : ''}
                {accuracyText && locationUpdatedAt ? ' · ' : ''}
                {locationUpdatedAt ? `Updated ${formatClock(locationUpdatedAt)}` : ''}
              </p>
            )}
            {/* Accessible alternative to press-and-hold (motor disabilities,
                screen readers, or a hand that cannot hold steadily). */}
            {!holding && !fired && (
              confirmAlt ? (
                <div className="mt-3 flex items-center gap-2" role="group" aria-label="Confirm SOS">
                  <button
                    type="button"
                    onClick={fireSos}
                    className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-extrabold transition-colors"
                  >
                    Send SOS now
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAlt(false)}
                    className="px-4 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-slate-200 text-xs font-bold transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmAlt(true)}
                  className="mt-3 text-[11px] font-semibold text-slate-400 underline decoration-dotted underline-offset-4 hover:text-slate-200"
                >
                  Can&apos;t press and hold? Tap here instead
                </button>
              )
            )}
          </div>

          {/* Call 112 — full width, like the reel home screen */}
          <a
            href="tel:112"
            className="relative mt-6 flex items-center justify-center gap-2.5 w-full py-4 rounded-2xl bg-gradient-to-r from-pink-600 via-rose-500 to-pink-600 text-white font-extrabold text-sm shadow-lg shadow-pink-950/50 hover:brightness-110 active:scale-[0.99] transition-all"
          >
            <PhoneCall className="w-5 h-5" /> Call 112 — Police, Ambulance, Fire
          </a>

          {/* Optional media attach — goes out with the SOS (Order 1) */}
          <div className="relative mt-3">
            <input ref={photoInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePhotoPick} aria-label="Attach a photo to your SOS" />
            <input ref={videoInputRef} type="file" accept="video/*" capture="environment" className="hidden" onChange={handleVideoPick} aria-label="Attach a short video to your SOS" />
            {photoData || videoData ? (
              <div className="flex items-center gap-3 rounded-2xl bg-white/[0.04] border border-white/10 px-3 py-2.5">
                {photoData && (
                  <span className="relative shrink-0">
                    <img src={photoData} alt="Photo attached to your SOS" className="w-12 h-12 rounded-xl object-cover border border-white/15" />
                    <button type="button" onClick={() => setPhotoData(null)} aria-label="Remove photo" className="absolute -top-1.5 -right-1.5 p-0.5 rounded-full bg-black/80 border border-white/25 text-white">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
                {videoData && (
                  <span className="relative shrink-0">
                    <video src={videoData} className="w-12 h-12 rounded-xl object-cover border border-white/15" muted playsInline preload="metadata" />
                    <button type="button" onClick={() => setVideoData(null)} aria-label="Remove video" className="absolute -top-1.5 -right-1.5 p-0.5 rounded-full bg-black/80 border border-white/25 text-white">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
                <p className="text-[11px] font-semibold text-slate-300 leading-snug">
                  {[photoData ? 'Photo' : null, videoData ? 'Video' : null].filter(Boolean).join(' + ')} attached — sent with your SOS.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={mediaBusy}
                  onClick={() => photoInputRef.current?.click()}
                  className="flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-white/[0.04] border border-white/10 hover:bg-white/[0.08] text-sm font-bold text-slate-100 transition-colors disabled:opacity-50"
                >
                  <Camera className="w-5 h-5 text-pink-400" /> Photo
                </button>
                <button
                  type="button"
                  disabled={mediaBusy}
                  onClick={() => videoInputRef.current?.click()}
                  className="flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-white/[0.04] border border-white/10 hover:bg-white/[0.08] text-sm font-bold text-slate-100 transition-colors disabled:opacity-50"
                >
                  <Video className="w-5 h-5 text-pink-400" /> Video
                </button>
              </div>
            )}
            {mediaError && <p className="mt-1.5 text-[11px] font-semibold text-amber-300">{mediaError}</p>}
          </div>

          <div className="relative mt-3 grid grid-cols-2 gap-3">
            <Link to="/map" className="flex flex-col items-center justify-center gap-0.5 py-3.5 rounded-2xl bg-white/[0.04] border border-white/10 hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 transition-colors">
              <span className="flex items-center gap-2 text-sm font-bold text-slate-100"><Route className="w-4 h-4 text-pink-400" /> Safe Trip</span>
              <span className="text-[10px] text-slate-500">Live map & safe places</span>
            </Link>
            <Link to="/guardian" className="flex flex-col items-center justify-center gap-0.5 py-3.5 rounded-2xl bg-pink-600/15 border border-pink-500/35 hover:bg-pink-600/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 transition-colors">
              <span className="flex items-center gap-2 text-sm font-bold text-pink-200"><UserPlus className="w-4 h-4" /> Contacts</span>
              <span className="text-[10px] text-pink-200/80">
                {typeof guardiansCount === 'number' ? `${guardiansCount} of 5 will be alerted` : 'Guardians & family'}
              </span>
            </Link>
          </div>
        </>
      )}
    </section>
  );
};

export default HoldForHelp;
