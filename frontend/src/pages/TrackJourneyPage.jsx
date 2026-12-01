import { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Shield, MapPin, Clock, Flag, ShieldAlert, XCircle, Navigation } from 'lucide-react';
import * as journeyService from '../services/journeyService';
import { useTranslation } from '../context/i18nContext';

const STATUS_VIEW = {
  active: { labelKey: 'tkActive', color: '#4ade80', bg: 'rgba(34,197,94,0.12)', border: 'rgba(34,197,94,0.4)', Icon: Navigation },
  alerted: { labelKey: 'tkAlerted', color: '#f87171', bg: 'rgba(239,68,68,0.12)', border: 'rgba(239,68,68,0.45)', Icon: ShieldAlert },
  arrived: { labelKey: 'tkArrived', color: '#4ade80', bg: 'rgba(34,197,94,0.12)', border: 'rgba(34,197,94,0.4)', Icon: Flag },
  cancelled: { labelKey: 'tkCancelled', color: '#94a3b8', bg: 'rgba(148,163,184,0.12)', border: 'rgba(148,163,184,0.4)', Icon: XCircle }
};

function minutesAgo(iso, t) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return t('tkJustNow');
  if (m === 1) return t('tkMinAgo');
  return t('tkMinsAgo').replace('{m}', m);
}

export default function TrackJourneyPage() {
  const { t } = useTranslation();
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const mapRef = useRef(null);
  const mapObjRef = useRef(null);
  const markerRef = useRef(null);
  const lineRef = useRef(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await journeyService.trackJourney(token);
        if (alive) setData(res.journey);
      } catch {
        if (alive) setError(t('tkInvalid'));
      }
    };
    load();
    const timer = setInterval(load, 20000);
    return () => { alive = false; clearInterval(timer); };
  }, [token]);

  // Build/update the Leaflet map whenever fresh data lands
  useEffect(() => {
    if (!data?.lastLocation || !mapRef.current) return;
    const [lng, lat] = data.lastLocation.coordinates;
    if (!mapObjRef.current) {
      const map = L.map(mapRef.current, { zoomControl: true }).setView([lat, lng], 15);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19
      }).addTo(map);
      mapObjRef.current = map;
    }
    const map = mapObjRef.current;
    const icon = L.divIcon({
      className: '',
      html: '<div style="width:18px;height:18px;border-radius:50%;background:#d946ef;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.45)"></div>',
      iconSize: [18, 18],
      iconAnchor: [9, 9]
    });
    if (!markerRef.current) {
      markerRef.current = L.marker([lat, lng], { icon }).addTo(map);
    } else {
      markerRef.current.setLatLng([lat, lng]);
    }
    const trail = (data.trail || [])
      .filter((p) => Array.isArray(p.coordinates) && p.coordinates.length === 2)
      .map((p) => [p.coordinates[1], p.coordinates[0]]);
    if (trail.length > 1) {
      if (!lineRef.current) {
        lineRef.current = L.polyline(trail, { color: '#d946ef', weight: 4, opacity: 0.75 }).addTo(map);
      } else {
        lineRef.current.setLatLngs(trail);
      }
    }
    map.setView([lat, lng], Math.max(map.getZoom(), 14), { animate: true });
  }, [data]);

  useEffect(() => () => {
    if (mapObjRef.current) { mapObjRef.current.remove(); mapObjRef.current = null; }
  }, []);

  if (error) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <Shield className="w-12 h-12 text-fuchsia-500 mx-auto" />
        <h1 className="text-xl font-bold mt-4" style={{ color: 'var(--text-primary)' }}>{t('tkInvalidTitle')}</h1>
        <p className="text-sm mt-2" style={{ color: 'var(--text-secondary)' }}>{error}</p>
        <Link to="/" className="inline-block mt-6 px-5 py-2.5 rounded-xl text-sm font-bold text-white" style={{ background: 'linear-gradient(135deg, #d946ef, #7c3aed)' }}>
          {t('tkGoHome')}
        </Link>
      </div>
    );
  }

  if (!data) {
    return <div className="p-16 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>{t('tkLoading')}</div>;
  }

  const view = STATUS_VIEW[data.status] || STATUS_VIEW.active;
  const StatusIcon = view.Icon;
  const [lng, lat] = data.lastLocation?.coordinates || [0, 0];

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 pb-14 space-y-5">
      <div className="text-center">
        <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>SafeHer Live Journey</p>
        <h1 className="text-2xl font-extrabold mt-1.5" style={{ color: 'var(--text-primary)' }}>
          {t('tkJourneyOf').replace('{n}', data.travellerFirstName)}
        </h1>
        {data.destinationLabel && (
          <p className="text-sm mt-1 flex items-center justify-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
            <MapPin className="w-4 h-4 text-fuchsia-400" /> {t('tkDestination')}: {data.destinationLabel}
          </p>
        )}
      </div>

      <div className="rounded-2xl px-4 py-3.5 flex items-center gap-3" style={{ background: view.bg, border: `1px solid ${view.border}` }}>
        <StatusIcon className="w-6 h-6 shrink-0" style={{ color: view.color }} />
        <div>
          <p className="font-bold text-sm" style={{ color: view.color }}>{t(view.labelKey)}</p>
          <p className="text-[11px] mt-0.5 flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
            <Clock className="w-3 h-3" />
            {data.status === 'active' && <>{t('tkReachBy')}: {new Date(data.expectedArrivalAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })} · </>}
            {t('tkLastUpdate')}: {minutesAgo(data.updatedAt, t)}
          </p>
        </div>
      </div>

      <div className="rounded-3xl overflow-hidden" style={{ border: '1px solid var(--border-color)' }}>
        <div ref={mapRef} style={{ height: 380, width: '100%', background: '#0b0714' }} />
      </div>

      <div className="flex flex-wrap gap-2.5 justify-center">
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`}
          target="_blank"
          rel="noreferrer"
          className="px-4 py-2.5 rounded-xl text-xs font-bold"
          style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
        >
          {t('tkOpenMaps')}
        </a>
        <a href="tel:112" className="px-4 py-2.5 rounded-xl text-xs font-bold text-white" style={{ background: '#dc2626' }}>
          {t('tkCall112')}
        </a>
      </div>

      <p className="text-center text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        {t('tkNote')}
      </p>
    </div>
  );
}
