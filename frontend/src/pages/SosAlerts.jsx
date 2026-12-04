import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useGeolocation } from '../hooks/useGeolocation';
import * as sosService from '../services/sosService';
import * as guardianService from '../services/guardianService';
import {
  ShieldAlert,
  Battery,
  MapPin,
  Clock,
  HeartHandshake,
  AlertTriangle,
  Loader2,
  Camera,
  Video
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { getAvatarSrc } from '../utils/avatar';
import { readBatteryLevel } from '../utils/mediaCapture';
import { formatDate } from '../utils/dateFormatter';
import HoldForHelp from '../components/HoldForHelp';
import VoiceSOS from '../components/VoiceSOS';

export const SosAlerts = () => {
  const { latitude, longitude, accuracy, isFallback, locationSource, loading: geoLoading, refresh: refreshGeo } = useGeolocation();
  const [locationUpdatedAt, setLocationUpdatedAt] = useState(null);
  useEffect(() => { if (latitude && longitude) setLocationUpdatedAt(new Date()); }, [latitude, longitude]);

  const [guardians, setGuardians] = useState([]);
  const [sosHistory, setSosHistory] = useState([]);
  const [activeSos, setActiveSos] = useState(null);
  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState(false);

  const loadData = useCallback(async () => {
    try {
      // 1. Get SOS History
      const resHistory = await sosService.getSOSHistory();
      if (resHistory.success) {
        setSosHistory(resHistory.history);
      }

      // 2. Get Active SOS status
      const resActive = await sosService.getActiveSOS();
      if (resActive.success && resActive.hasActiveSos) {
        setActiveSos(resActive.sos);
      } else {
        setActiveSos(null);
      }

      // 3. Get Guardians list to display who gets alerted
      const resGuard = await guardianService.getGuardians();
      if (resGuard.success) {
        const guardiansList = resGuard.guardians || resGuard.data || [];
        setGuardians(guardiansList.filter(g => g.status === 'approved'));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleTriggerSOS = async (alertType = 'unsafe', media = {}) => {
    if (!latitude || !longitude) {
      toast.error('Location is required. Please check GPS settings.');
      return;
    }
    if (isFallback) {
      toast('GPS fix nahi mila — SOS approximate location ke saath jayega.', { icon: '⚠️', duration: 5000 });
    }

    setTriggering(true);
    const toastId = toast.loading('Initiating emergency signals...');
    try {
      // Battery only when the browser actually reports it — otherwise
      // the field is omitted entirely, never defaulted to a fake 100.
      const batteryLevel = await readBatteryLevel();

      const res = await sosService.triggerSOS({
        latitude,
        longitude,
        alertType,
        ...(batteryLevel !== null ? { batteryLevel } : {}),
        ...(media.photoData ? { photoData: media.photoData } : {}),
        ...(media.videoData ? { videoData: media.videoData } : {}),
        browserInfo: {
          userAgent: navigator.userAgent,
          platform: navigator.platform,
          screenResolution: `${window.screen.width}x${window.screen.height}`
        }
      });

      if (res.success) {
        toast.success('SOS Alert Broadcasted successfully!', { id: toastId });
        setActiveSos(res.sos);
        loadData();
      }
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to trigger SOS.', { id: toastId });
    } finally {
      setTriggering(false);
    }
  };

  const handleResolveSOS = async () => {
    if (!activeSos) return;
    const toastId = toast.loading('Declaring emergency resolved...');
    try {
      const res = await sosService.resolveSOS(activeSos._id);
      if (res.success) {
        toast.success('SOS deactivated. Guardians notified.', { id: toastId });
        setActiveSos(null);
        loadData();
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to resolve SOS status.', { id: toastId });
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div>
        <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
          SOS Emergency Station
        </h1>
        <p className="text-slate-400 text-xs mt-1">Instant, high-priority guardian notifications and safety log tracking.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Hold-for-help SOS Widget (reel-style, same as Dashboard) */}
        <div className="lg:col-span-2 space-y-4">
          {isFallback && (
            <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-amber-300 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Using approximate location ({locationSource === 'ip' ? 'IP Geolocation' : 'Default Region'}).</span>
              </div>
              <button
                onClick={refreshGeo}
                className="underline text-amber-200 hover:text-white font-semibold shrink-0"
              >
                Retry GPS
              </button>
            </div>
          )}

          <HoldForHelp
            onTrigger={handleTriggerSOS}
            activeSos={activeSos}
            onResolve={handleResolveSOS}
            accuracy={accuracy}
            locationUpdatedAt={locationUpdatedAt}
            guardiansCount={guardians.length}
          />

          <VoiceSOS onTrigger={() => handleTriggerSOS('unsafe')} />

          {/* Telemetry info — real values from useGeolocation */}
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-400 px-1">
            <span className="flex items-center gap-1">
              <MapPin className="w-4 h-4 text-purple-400" />
              {latitude && longitude ? `${latitude.toFixed(4)}, ${longitude.toFixed(4)}` : 'No GPS linked'}
            </span>
            <span className="flex items-center gap-1">
              <Battery className="w-4 h-4 text-emerald-400" />
              {accuracy ? `Location accuracy ~${accuracy >= 1000 ? `${(accuracy / 1000).toFixed(1)} km` : `${Math.round(accuracy)} m`}` : 'Location accuracy unknown'}
            </span>
          </div>
        </div>

        {/* Right Columns: Guardians to Notify & History logs */}
        <div className="space-y-6">
          
          {/* Active Contacts / Guardians Panel */}
          <div className="glass-card rounded-2xl p-6 border border-white/5 space-y-4">
            <div className="flex items-center gap-2">
              <HeartHandshake className="w-4 h-4 text-purple-400" />
              <h3 className="text-sm font-bold text-white">Guardians Being Contacted</h3>
            </div>
            
            <div className="space-y-3">
              {loading ? (
                <div className="flex items-center justify-center py-6 gap-2 text-slate-500 text-xs">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading contacts...
                </div>
              ) : guardians.length === 0 ? (
                <div className="empty-state">
                  <HeartHandshake className="w-8 h-8 text-slate-600" />
                  <div>
                    <p className="text-sm font-bold text-white">No verified guardians</p>
                    <p className="text-xs text-slate-500 mt-1">Invite trusted contacts to receive your SOS alerts.</p>
                  </div>
                  <Link to="/guardian" className="btn-primary text-xs py-2 px-4">Go to Guardian Center</Link>
                </div>
              ) : (
                guardians.map((guard) => (
                  <div key={guard._id} className="p-3 bg-slate-900/40 border border-white/5 rounded-xl flex items-center gap-3">
                    <img
                      src={getAvatarSrc(guard.guardianId?.avatar, guard.guardianId?.name)}
                      alt={guard.guardianId?.name || 'Guardian avatar'}
                      className="w-8 h-8 rounded-full object-cover border border-purple-500/20"
                      onError={(e) => { e.target.src = getAvatarSrc('', guard.guardianId?.name); }}
                    />
                    <div>
                      <h4 className="text-xs font-bold text-white">{guard.guardianId?.name || guard.guardianEmail}</h4>
                      <span className="text-[9px] text-purple-400 uppercase font-semibold">{guard.relationship}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* SOS Log History */}
          <div className="glass-card rounded-2xl p-6 border border-white/5 space-y-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-purple-400" />
              <h3 className="text-sm font-bold text-white">Emergency History Logs</h3>
            </div>

            <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
              {loading ? (
                <div className="flex items-center justify-center py-6 gap-2 text-slate-500 text-xs">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading logs...
                </div>
              ) : sosHistory.length === 0 ? (
                <div className="empty-state py-8">
                  <div className="p-3 bg-slate-800 rounded-full"><ShieldAlert className="w-5 h-5 text-slate-600" /></div>
                  <div>
                    <p className="text-sm font-bold text-white">No emergency history</p>
                    <p className="text-xs text-slate-500 mt-1">Your past SOS alerts will be listed here.</p>
                  </div>
                </div>
              ) : (
                sosHistory.map((log) => (
                  <div key={log._id} className="p-3 bg-slate-950/40 border border-white/5 rounded-xl flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-white">SOS Triggered</span>
                      <span className="text-[9px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                        {typeof log.batteryLevel === 'number' && (
                          <span className="flex items-center gap-0.5">
                            <Battery className="w-3 h-3" /> {log.batteryLevel}%
                          </span>
                        )}
                        {log.hasPhoto && <Camera className="w-3 h-3" aria-label="Photo attached" />}
                        {log.hasVideo && <Video className="w-3 h-3" aria-label="Video attached" />}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className={`badge ${log.status === 'active' ? 'badge-danger' : 'badge-neutral'}`}>
                        {log.status === 'active' ? 'Active' : 'Resolved'}
                      </span>
                      <span className="text-[9px] text-slate-500 block mt-0.5">
                        {formatDate(log.createdAt)}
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
export default SosAlerts;
