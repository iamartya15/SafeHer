import { useState, useEffect, useRef, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import {
  Navigation, MapPin, Clock, Share2, Copy, CheckCheck,
  Plus, X, ShieldAlert, TimerReset, Flag
} from 'lucide-react';
import * as journeyService from '../services/journeyService';

const MINUTE_CHIPS = [15, 30, 45, 60, 90];

const cardStyle = {
  background: 'var(--bg-surface)',
  border: '1px solid var(--border-color)'
};

function formatLeft(ms) {
  if (ms <= 0) return '00:00';
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export default function JourneyPage() {
  const [journey, setJourney] = useState(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [destination, setDestination] = useState('');
  const [minutes, setMinutes] = useState(30);
  const [customMinutes, setCustomMinutes] = useState('');
  const [note, setNote] = useState('');
  const [now, setNow] = useState(Date.now());
  const [copied, setCopied] = useState(false);
  const watchRef = useRef(null);
  const lastPingRef = useRef(0);

  const load = useCallback(async () => {
    try {
      const data = await journeyService.getMyActiveJourney();
      setJourney(data.journey || null);
    } catch {
      // silent — page shows the start form
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // 1s ticker for the countdown
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Live location pings while a journey is live (throttled to 20s)
  useEffect(() => {
    if (!journey || !['active', 'alerted'].includes(journey.status)) return undefined;
    if (!('geolocation' in navigator)) return undefined;
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const t = Date.now();
        if (t - lastPingRef.current < 20000) return;
        lastPingRef.current = t;
        journeyService
          .updateJourneyLocation(journey.id, pos.coords.latitude, pos.coords.longitude)
          .catch(() => {});
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 15000 }
    );
    watchRef.current = id;
    return () => navigator.geolocation.clearWatch(id);
  }, [journey?.id, journey?.status]);

  // When the countdown runs out, poll for the watcher's alert state
  const msLeft = journey ? new Date(journey.expectedArrivalAt).getTime() - now : 0;
  useEffect(() => {
    if (!journey || journey.status !== 'active' || msLeft > 0) return undefined;
    const t = setInterval(load, 15000);
    const first = setTimeout(load, 4000);
    return () => { clearInterval(t); clearTimeout(first); };
  }, [journey?.status, msLeft > 0, load]);

  const handleStart = async () => {
    const mins = customMinutes ? Number(customMinutes) : minutes;
    if (!Number.isFinite(mins) || mins < 5 || mins > 480) {
      toast.error('Samay 5 se 480 minute ke beech rakho');
      return;
    }
    if (!('geolocation' in navigator)) {
      toast.error('Is device par location uplabdh nahi hai');
      return;
    }
    setStarting(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const data = await journeyService.startJourney({
            destinationLabel: destination.trim(),
            note: note.trim(),
            minutes: mins,
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude
          });
          setJourney(data.journey);
          toast.success('Journey shuru ho gayi. Link apno ko bhej do.');
        } catch (err) {
          toast.error(err?.response?.data?.message || 'Journey shuru nahi ho payi');
        } finally {
          setStarting(false);
        }
      },
      () => {
        setStarting(false);
        toast.error('Location nahi mili. Location on karke phir koshish karo.');
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  const handleArrived = async () => {
    setBusy(true);
    try {
      const data = await journeyService.confirmArrived(journey.id);
      setJourney(null);
      toast.success('Bahut badhiya! Pahuchna confirm ho gaya.');
      setDestination(''); setNote(''); setCustomMinutes('');
      return data;
    } catch {
      toast.error('Confirm nahi ho paya, phir koshish karo');
    } finally {
      setBusy(false);
    }
  };

  const handleExtend = async () => {
    setBusy(true);
    try {
      const data = await journeyService.extendJourney(journey.id, 10);
      setJourney(data.journey);
      toast.success('10 minute badha diye gaye');
    } catch {
      toast.error('Samay nahi badh paya');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    setBusy(true);
    try {
      await journeyService.cancelJourney(journey.id);
      setJourney(null);
      toast.success('Journey band kar di gayi');
    } catch {
      toast.error('Band nahi ho payi');
    } finally {
      setBusy(false);
    }
  };

  const shareUrl = journey ? `${window.location.origin}/track/${journey.shareToken}` : '';
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Copy nahi ho paya, link ko haath se copy karo');
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>Loading…</div>;
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto px-4 md:px-0 pb-12">
      <div>
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
          <Navigation className="w-7 h-7 text-fuchsia-500" /> Journey Share
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
          Apni yatra ka live link apno ko bhejo. Samay par pahuchna confirm na ho to tumhare trusted contacts ko apne aap alert chala jayega.
        </p>
      </div>

      {!journey && (
        <div className="rounded-3xl p-6 space-y-5" style={cardStyle}>
          <div>
            <label className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Kahan ja rahi ho? (khali chhoda to sirf check-in timer)
            </label>
            <div className="relative mt-2">
              <MapPin className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-fuchsia-400" />
              <input
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="Hostel, Metro Station, Didi ka ghar…"
                maxLength={120}
                className="w-full rounded-xl py-3 pl-10 pr-3 text-sm outline-none"
                style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
              <Clock className="w-3.5 h-3.5" /> Kitne samay me pahuchna hai?
            </label>
            <div className="flex flex-wrap gap-2 mt-2">
              {MINUTE_CHIPS.map((m) => (
                <button
                  key={m}
                  onClick={() => { setMinutes(m); setCustomMinutes(''); }}
                  className="px-4 py-2 rounded-full text-sm font-semibold transition-colors"
                  style={
                    !customMinutes && minutes === m
                      ? { background: 'var(--brand)', color: '#fff' }
                      : { background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)' }
                  }
                >
                  {m} min
                </button>
              ))}
              <input
                value={customMinutes}
                onChange={(e) => setCustomMinutes(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="Apna samay (min)"
                inputMode="numeric"
                className="w-36 rounded-full py-2 px-4 text-sm outline-none"
                style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Note (chaaho to)
            </label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Auto number, bus route, kuch bhi jo kaam ka ho"
              maxLength={300}
              className="w-full rounded-xl py-3 px-3.5 text-sm outline-none mt-2"
              style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
            />
          </div>

          <button
            onClick={handleStart}
            disabled={starting}
            className="w-full py-3.5 rounded-xl font-bold text-white text-sm flex items-center justify-center gap-2 disabled:opacity-60"
            style={{ background: 'linear-gradient(135deg, #d946ef, #7c3aed)' }}
          >
            <Navigation className="w-4 h-4" /> {starting ? 'Shuru ho rahi hai…' : 'Journey Shuru Karo'}
          </button>
          <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            Phone ki location on rakho aur ye page beech-beech me khula rakho to live jagah update hoti rahegi.
            Samay khatm hone par alert server se jayega, chahe page band bhi ho.
          </p>
        </div>
      )}

      {journey && (
        <div className="rounded-3xl p-6 space-y-5" style={cardStyle}>
          {journey.status === 'alerted' ? (
            <div className="rounded-2xl p-4 flex gap-3" style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.35)' }}>
              <ShieldAlert className="w-6 h-6 text-red-400 shrink-0" />
              <div>
                <p className="font-bold text-red-400 text-sm">Samay khatm — guardians ko alert bhej diya gaya hai</p>
                <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                  Agar tum surakshit pahuch gayi ho to neeche wala button dabao, alert band ho jayega.
                </p>
              </div>
            </div>
          ) : (
            <div className="text-center py-2">
              <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>
                {journey.destinationLabel ? `${journey.destinationLabel} pahuchne me bacha samay` : 'Check-in me bacha samay'}
              </p>
              <p className="text-5xl font-extrabold mt-2 tabular-nums" style={{ color: 'var(--text-primary)' }}>{formatLeft(msLeft)}</p>
              <p className="text-xs mt-2" style={{ color: 'var(--text-secondary)' }}>
                Samay: {new Date(journey.expectedArrivalAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })} tak
              </p>
            </div>
          )}

          <div>
            <label className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
              <Share2 className="w-3.5 h-3.5" /> Ye live link apno ko bhejo
            </label>
            <div className="flex gap-2 mt-2">
              <input
                readOnly
                value={shareUrl}
                onFocus={(e) => e.target.select()}
                className="flex-1 rounded-xl py-2.5 px-3 text-xs outline-none"
                style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}
              />
              <button onClick={handleCopy} className="px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5" style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}>
                {copied ? <CheckCheck className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />} {copied ? 'Ho gaya' : 'Copy'}
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`Main SafeHer par apni live journey share kar rahi hu. Yahan dekho main kahan hu: ${shareUrl}`)}`}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 rounded-xl text-xs font-bold flex items-center"
                style={{ background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.4)', color: '#4ade80' }}
              >
                WhatsApp
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              onClick={handleArrived}
              disabled={busy}
              className="py-3 rounded-xl font-bold text-white text-sm flex items-center justify-center gap-2 disabled:opacity-60"
              style={{ background: 'linear-gradient(135deg, #059669, #047857)' }}
            >
              <Flag className="w-4 h-4" /> Main Pahuch Gayi
            </button>
            <button
              onClick={handleExtend}
              disabled={busy || journey.status !== 'active'}
              className="py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
              style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
            >
              <TimerReset className="w-4 h-4" /> +10 Minute
            </button>
            <button
              onClick={handleCancel}
              disabled={busy}
              className="py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 text-red-400 disabled:opacity-60"
              style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)' }}
            >
              <X className="w-4 h-4" /> Band Karo
            </button>
          </div>
          <p className="text-[11px] flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
            <Plus className="w-3 h-3" /> Tumhari live jagah har kuch second me update ho rahi hai jab tak ye page khula hai.
          </p>
        </div>
      )}
    </div>
  );
}
