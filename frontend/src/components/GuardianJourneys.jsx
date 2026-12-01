import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Navigation, ShieldAlert, ExternalLink } from 'lucide-react';
import * as journeyService from '../services/journeyService';
import { useTranslation } from '../context/i18nContext';

/**
 * Live journeys of the people this guardian protects. Polls every 30s.
 * Renders nothing when nobody is travelling — no empty noise on the
 * guardian dashboard.
 */
export default function GuardianJourneys() {
  const { t } = useTranslation();
  const [journeys, setJourneys] = useState([]);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const data = await journeyService.getGuardianJourneys();
        if (alive) setJourneys(data.journeys || []);
      } catch {
        // silent — strip simply stays hidden
      }
    };
    load();
    const t = setInterval(load, 30000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  if (journeys.length === 0) return null;

  return (
    <div className="space-y-3">
      {journeys.map((j) => {
        const alerted = j.status === 'alerted';
        const minsLeft = Math.max(0, Math.round((new Date(j.expectedArrivalAt).getTime() - Date.now()) / 60000));
        return (
          <div
            key={j.id}
            className="rounded-2xl px-4 py-3.5 flex flex-wrap items-center gap-3"
            style={{
              background: alerted ? 'rgba(239,68,68,0.1)' : 'var(--bg-surface)',
              border: `1px solid ${alerted ? 'rgba(239,68,68,0.45)' : 'var(--border-color)'}`
            }}
          >
            {alerted
              ? <ShieldAlert className="w-6 h-6 text-red-400 shrink-0" />
              : <Navigation className="w-6 h-6 text-fuchsia-400 shrink-0" />}
            <div className="flex-1 min-w-[180px]">
              <p className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>
                {j.travellerName}{j.destinationLabel ? ` → ${j.destinationLabel}` : ` — ${t('gjTimerSuffix')}`}
              </p>
              <p className="text-[11px] mt-0.5" style={{ color: alerted ? '#f87171' : 'var(--text-secondary)' }}>
                {alerted
                  ? t('gjAlerted')
                  : t('gjRunning').replace('{m}', minsLeft)}
              </p>
            </div>
            <Link
              to={`/track/${j.shareToken}`}
              className="px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 text-white"
              style={{ background: alerted ? '#dc2626' : 'linear-gradient(135deg, #d946ef, #7c3aed)' }}
            >
              {t('gjWatch')} <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        );
      })}
    </div>
  );
}
