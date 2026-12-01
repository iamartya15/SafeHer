import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import * as sosService from '../services/sosService';
import * as incidentService from '../services/incidentService';
import * as guardianService from '../services/guardianService';
import {
  ShieldAlert,
  AlertTriangle,
  Compass,
  ArrowUpRight,
  Activity,
  Battery,
  Loader2
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { getAvatarSrc } from '../utils/avatar';
import { formatDate, formatTime } from '../utils/dateFormatter';
import { useNotifications } from '../context/NotificationContext';

// 2.3: the Dashboard is a light overview only. The full hold-for-help
// SOS panel lives solely on /sos (SosAlerts); here there is just an
// entry card, or a compact banner while an SOS is active.
const formatElapsed = (ms) => {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
};

export const Dashboard = () => {
  const { user } = useAuth();
  const { fetchNotifications } = useNotifications();

  const [guardiansCount, setGuardiansCount] = useState(null);
  const [sosHistory, setSosHistory] = useState([]);
  const [activeSos, setActiveSos] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [elapsed, setElapsed] = useState(0);

  const mountedRef = useRef(true);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Live elapsed timer while an SOS is active (same pattern as the
  // /sos panel; display only, no API calls).
  useEffect(() => {
    if (!activeSos) { setElapsed(0); return; }
    const from = activeSos.createdAt ? new Date(activeSos.createdAt).getTime() : Date.now();
    const update = () => setElapsed(Date.now() - from);
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [activeSos]);

  const loadData = async () => {
    try {
      const sosData = await sosService.getSOSHistory();
      if (sosData.success && mountedRef.current) {
        const historyList = sosData.history || sosData.data || [];
        setSosHistory(historyList.slice(0, 5));
      }

      const activeSosData = await sosService.getActiveSOS();
      if (activeSosData.success && activeSosData.hasActiveSos && mountedRef.current) {
        setActiveSos(activeSosData.sos);
      } else if (mountedRef.current) {
        setActiveSos(null);
      }

      try {
        const guardData = await guardianService.getGuardians();
        if (guardData.success && mountedRef.current) {
          const list = guardData.data || guardData.guardians || [];
          setGuardiansCount(list.filter((g) => g.status === 'approved').length);
        }
      } catch (e) { /* guardian count is optional UI info */ }

      const incidentData = await incidentService.getIncidents();
      if (incidentData.success && mountedRef.current) {
        const reportsList = incidentData.reports || incidentData.data || [];
        setIncidents(reportsList.slice(0, 5));
      }
    } catch (err) {
      if (mountedRef.current) console.error('Failed to load dashboard statistics:', err);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleResolveSOS = async () => {
    if (!activeSos) return;
    const loadToast = toast.loading('Resolving SOS Alert...');
    try {
      const res = await sosService.resolveSOS(activeSos._id);
      if (res.success) {
        toast.success('Emergency resolved successfully.', { id: loadToast });
        setActiveSos(null);
        loadData();
        fetchNotifications();
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to resolve SOS.', { id: loadToast });
    }
  };

  return (
    <div className="space-y-6">

      {/* 1. Header / Welcome */}
      <div>
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white">
          {(() => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; })()}, <span className="bg-gradient-to-r from-fuchsia-400 to-purple-400 bg-clip-text text-transparent">{user?.name}</span>
        </h1>
        <p className="text-slate-400 text-xs mt-1">Your SOS, contacts and recent reports.</p>
      </div>

      {/* 2. SOS: compact entry card, or the active-alert banner.
            The full hold-for-help panel lives only on /sos. */}
      {activeSos ? (
        <div className="reveal rounded-2xl bg-red-500/10 border border-red-500/30 px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <span className="relative flex w-3 h-3 shrink-0">
              <span className="absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-60 animate-ping" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-red-300">SOS active</p>
              <p className="text-xs text-slate-400">
                Elapsed <span className="font-mono font-bold text-white">{formatElapsed(elapsed)}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link to="/sos" className="btn-secondary text-xs py-2.5 px-4">
              View SOS
            </Link>
            <button
              onClick={handleResolveSOS}
              className="py-2.5 px-4 rounded-xl border-2 border-emerald-500/70 text-emerald-300 font-extrabold text-xs hover:bg-emerald-500/10 active:scale-[0.98] transition-all"
            >
              ✓ I&apos;m Safe
            </button>
          </div>
        </div>
      ) : (
        <div className="reveal glass-card rounded-2xl p-6 border border-red-500/20 flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-8 h-8 text-red-400" />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold text-white">Emergency SOS</h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Press and hold on the SOS page to alert your trusted contacts with your location.
            </p>
          </div>
          <Link
            to="/sos"
            className="sos-pulse w-full sm:w-auto text-center bg-red-600 hover:bg-red-500 text-white font-extrabold text-sm py-3.5 px-8 rounded-xl shadow-lg shadow-red-950/40 transition-colors"
          >
            Open Emergency SOS
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* 3. Left column: contacts summary + recent reports */}
        <div className="lg:col-span-2 space-y-6">

          {/* Trusted Contacts Summary */}
          <div className="reveal glass-card rounded-2xl p-6 border border-white/5">
            <span className="text-[10px] font-bold text-purple-400 uppercase tracking-wider">Trusted Contacts</span>
            <h3 className="text-lg font-bold text-white mt-1">Who gets your SOS</h3>

            <div className="mt-4 p-4 rounded-xl bg-purple-500/5 border border-purple-500/10 flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-purple-500/10 flex items-center justify-center text-purple-400 shrink-0">
                <Activity className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-white">Your safety setup</h4>
                <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">
                  {guardiansCount > 0
                    ? `${guardiansCount} trusted contact${guardiansCount === 1 ? '' : 's'} will get your SOS alert.`
                    : 'No trusted contacts yet. Add one so someone gets your SOS.'}
                </p>
              </div>
            </div>
          </div>

          {/* Recent Reports */}
          <div className="reveal glass-card rounded-2xl p-6 border border-white/5 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold text-white">Recent Reports</h3>
              <Link to="/map" className="text-xs text-purple-400 hover:underline flex items-center gap-1">
                <span>View Full Map</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="space-y-3">
              {loading ? (
                <div className="flex items-center justify-center py-8 text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin mr-1.5" /> Loading incident reports...
                </div>
              ) : incidents.length === 0 ? (
                <div className="empty-state">
                  <div className="p-3 bg-slate-800 rounded-full"><AlertTriangle className="w-6 h-6 text-slate-500" /></div>
                  <div>
                    <p className="text-sm font-bold text-white">No community reports yet</p>
                    <p className="text-xs text-slate-500 mt-1">Be the first to report a safety concern in your area.</p>
                  </div>
                  <Link to="/report-incident" className="btn-primary text-xs py-2 px-4">Report an Incident</Link>
                </div>
              ) : (
                incidents.map((rep) => (
                  <div
                    key={rep._id}
                    className="p-3 bg-slate-900/40 border border-white/5 rounded-xl flex items-center justify-between hover:bg-slate-900/80 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 text-xs font-bold shrink-0">
                        ⚠️
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white">{rep.category}</h4>
                        <p className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">{rep.description}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-300 font-mono block">📍 {rep.address}</span>
                      <span className="text-[9px] text-slate-500 block mt-0.5">
                        {formatDate(rep.createdAt)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>

        {/* 4. Right column: profile + SOS history */}
        <div className="space-y-6">

          {/* Profile Summary Widget */}
          <div className="reveal glass-card rounded-2xl p-6 border border-white/5 text-center space-y-4">
            <div className="relative w-20 h-20 mx-auto">
              <img
                src={getAvatarSrc(user?.avatar, user?.name)}
                alt={user?.name}
                className="w-20 h-20 rounded-full object-cover border-2 border-purple-500"
                onError={(e) => {
                  e.target.src = getAvatarSrc('', user?.name);
                }}
              />
              <div className="absolute bottom-0 right-0 p-1.5 bg-purple-600 rounded-full text-white border-2 border-slate-900">
                <Compass className="w-3.5 h-3.5" />
              </div>
            </div>

            <div>
              <h3 className="text-base font-bold text-white">{user?.name}</h3>
              <p className="text-xs text-slate-400 mt-0.5">{user?.email}</p>
              <div className="mt-3 inline-flex px-2.5 py-1 rounded bg-purple-500/10 border border-purple-500/20 text-[10px] font-bold text-purple-400 uppercase tracking-wider">
                {user?.role === 'user' ? 'Ward / Monitored User' : user?.role === 'guardian' ? 'Active Guardian' : 'Admin'}
              </div>
            </div>

            <div className="pt-2 flex justify-between items-center text-xs border-t border-white/5">
              <span className="text-slate-500">Phone Status</span>
              <span className="text-white font-mono">{user?.phone || 'Not configured'}</span>
            </div>
            <Link to="/profile" className="w-full btn-secondary text-xs py-2 block">
              Edit profile
            </Link>
          </div>

          {/* SOS Log History */}
          <div className="reveal glass-card rounded-2xl p-6 border border-white/5 space-y-4">
            <h3 className="text-base font-bold text-white">Your SOS History</h3>

            <div className="space-y-3">
              {loading ? (
                <div className="flex items-center justify-center py-6 text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> Loading history...
                </div>
              ) : sosHistory.length === 0 ? (
                <div className="empty-state">
                  <div className="p-3 bg-slate-800 rounded-full"><ShieldAlert className="w-5 h-5 text-slate-500" /></div>
                  <div>
                    <p className="text-sm font-bold text-white">No SOS history</p>
                    <p className="text-xs text-slate-500 mt-1">You haven&apos;t triggered any emergency alerts.</p>
                  </div>
                </div>
              ) : (
                sosHistory.map((log) => (
                  <div
                    key={log._id}
                    className="p-3 bg-slate-950/40 border border-white/5 rounded-xl flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-red-500/10 text-red-400 flex items-center justify-center shrink-0">
                        <ShieldAlert className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-white block">SOS Alert Triggered</span>
                        {typeof log.batteryLevel === 'number' && (
                          <div className="flex items-center gap-1 text-[9px] text-slate-400 mt-0.5">
                            <Battery className="w-3 h-3 text-emerald-400" />
                            <span>{log.batteryLevel}% battery</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                        log.status === 'active' ? 'bg-red-500/20 text-red-400' : 'bg-slate-700/30 text-slate-400'
                      }`}>
                        {log.status}
                      </span>
                      <span className="text-[9px] text-slate-500 block mt-1">
                        {formatTime(log.createdAt)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
export default Dashboard;
