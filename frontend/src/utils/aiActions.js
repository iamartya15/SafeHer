import * as guardianService from '../services/guardianService';
import * as journeyService from '../services/journeyService';
import * as sosService from '../services/sosService';
import * as mapService from '../services/mapService';

/**
 * In-app actions the AI agent can perform for a signed-in user
 * (owner request, 1 Dec 2026: "Gemini se keh ke karwa sakta hai";
 * upgraded 2 Dec 2026 to a voice agent that acts right away).
 * The backend only PROPOSES an action; this module runs it through
 * the same services the pages use, with the user's own login. The
 * chat executes proposals immediately — an SOS gets a short cancel
 * window in the UI before executeAction is called for it.
 */

const NAV_ROUTES = {
  home: '/',
  map: '/map',
  nearby: '/nearby',
  sos: '/sos',
  'guest-sos': '/guest-sos',
  journey: '/journey',
  'fake-call': '/fake-call',
  guardian: '/guardian',
  dashboard: '/dashboard',
  reports: '/reports',
  'report-incident': '/report-incident',
  missing: '/missing-women',
  awareness: '/awareness',
  'schemes-rights': '/schemes-rights',
  ai: '/ai',
  profile: '/profile',
  settings: '/settings',
  about: '/about'
};

/** The active-journey endpoints have returned both { data } and
 * { journey } shapes; read all of them defensively. */
function activeJourneyOf(active) {
  const j = active?.data || active?.journey || active;
  if (!j || typeof j !== 'object') return null;
  const id = j._id || j.id;
  return id ? { ...j, id } : null;
}

export function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Geolocation is not supported on this device.'));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => reject(new Error('Location is unavailable. Please allow location access and try again.')),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  });
}

function haversineKm(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

/** One-line description of a proposed action, for the confirm card. */
export function describeAction(proposal, t) {
  const p = proposal.params || {};
  switch (proposal.action) {
    case 'add_guardian':
      return t('aiActAddGuardian').replace('{email}', p.email || '').replace('{relationship}', p.relationship || 'Family');
    case 'list_guardians':
      return t('aiActListGuardians');
    case 'start_journey':
      return t('aiActStartJourney').replace('{minutes}', String(p.minutes || 30)).replace('{destination}', p.destination || t('aiActNoDestination'));
    case 'journey_arrived':
      return t('aiActArrived');
    case 'journey_cancel':
      return t('aiActCancelJourney');
    case 'send_sos':
      return t('aiActSOS');
    case 'find_places':
      return t('aiActPlaces').replace('{category}', t(`aiCat_${p.category || 'all'}`));
    case 'navigate':
      return t('aiActNavigate').replace('{page}', String(p.page || '').replace(/-/g, ' '));
    case 'journey_extend':
      return t('aiActExtend').replace('{minutes}', String(p.minutes || 15));
    case 'journey_status':
      return t('aiActStatus');
    case 'fake_call':
      return t('aiActFakeCall').replace('{seconds}', String(p.delaySeconds || 10));
    case 'set_theme':
      return t('aiActTheme').replace('{theme}', p.theme || 'dark');
    case 'set_language':
      return t('aiActLanguage').replace('{language}', p.language === 'hi' ? 'Hindi' : 'English');
    default:
      return proposal.action;
  }
}

/** Execute an action right away. ctx carries the app-level powers
 * only a component can provide: { navigate, setTheme, setLanguage }.
 * Returns { ok, message }. */
export async function executeAction(proposal, ctx = {}) {
  const p = proposal.params || {};
  try {
    switch (proposal.action) {
      case 'add_guardian': {
        const res = await guardianService.addGuardian({ email: p.email, relationship: p.relationship || 'Family' });
        return { ok: true, message: res.message || `Guardian request sent to ${p.email}. They will appear in your guardian list once they accept.` };
      }
      case 'list_guardians': {
        const res = await guardianService.getGuardians();
        const list = res.data || [];
        if (!list.length) return { ok: true, message: 'You have no guardians yet. Ask me to add one by giving me their email address.' };
        const lines = list.map((g) => {
          const name = g.guardianId?.name || g.guardianEmail || 'Guardian';
          return `• ${name} (${g.relationship || 'Guardian'}) — ${g.status === 'approved' ? 'active' : g.status}`;
        });
        return { ok: true, message: `Your guardians:\n${lines.join('\n')}` };
      }
      case 'start_journey': {
        const pos = await getPosition();
        const res = await journeyService.startJourney({
          destinationText: p.destination || '',
          checkInMinutes: p.minutes || 30,
          startLat: pos.latitude,
          startLng: pos.longitude
        });
        const link = res.data?.shareToken ? `${window.location.origin}/track/${res.data.shareToken}` : '';
        return { ok: true, message: `Journey started. Check-in in ${p.minutes || 30} minutes.${link ? `\nShare this live link with family: ${link}` : ''}` };
      }
      case 'journey_arrived': {
        const journey = activeJourneyOf(await journeyService.getMyActiveJourney());
        if (!journey) return { ok: false, message: 'You have no active journey right now.' };
        await journeyService.confirmArrived(journey.id);
        return { ok: true, message: 'Done. Your guardians have been told that you arrived safely.' };
      }
      case 'journey_cancel': {
        const journey = activeJourneyOf(await journeyService.getMyActiveJourney());
        if (!journey) return { ok: false, message: 'You have no active journey right now.' };
        await journeyService.cancelJourney(journey.id);
        return { ok: true, message: 'Journey cancelled. No alert was sent.' };
      }
      case 'journey_extend': {
        const journey = activeJourneyOf(await journeyService.getMyActiveJourney());
        if (!journey) return { ok: false, message: 'You have no active journey right now.' };
        await journeyService.extendJourney(journey.id, p.minutes || 15);
        return { ok: true, message: `Journey extended by ${p.minutes || 15} minutes. Your guardians were not alerted.` };
      }
      case 'journey_status': {
        const journey = activeJourneyOf(await journeyService.getMyActiveJourney());
        if (!journey) return { ok: false, message: 'You have no active journey right now.' };
        const leftMs = new Date(journey.expectedArrivalAt).getTime() - Date.now();
        const leftMin = Math.max(0, Math.round(leftMs / 60000));
        const byTime = new Date(journey.expectedArrivalAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
        const dest = journey.destinationLabel || journey.destinationText || 'your destination';
        return { ok: true, message: `Your journey to ${dest} is active. About ${leftMin} minutes left — please check in by ${byTime}, or your guardians will be alerted.` };
      }
      case 'navigate': {
        const route = NAV_ROUTES[p.page];
        if (!route) return { ok: false, message: 'That page is not available.' };
        if (!ctx.navigate) return { ok: false, message: 'That is not available here.' };
        ctx.navigate(route);
        return { ok: true, message: `Opening ${String(p.page).replace(/-/g, ' ')}…` };
      }
      case 'fake_call': {
        if (!ctx.navigate) return { ok: false, message: 'That is not available here.' };
        const delaySeconds = p.delaySeconds || 10;
        try {
          localStorage.setItem('sh-fakecall-intent', JSON.stringify({ delaySeconds, at: Date.now() }));
        } catch { /* storage unavailable — the page still opens */ }
        ctx.navigate('/fake-call');
        return { ok: true, message: `Fake call set. Keep the Fake Call page open — it will ring in about ${delaySeconds} seconds.` };
      }
      case 'set_theme': {
        if (!ctx.setTheme) return { ok: false, message: 'That is not available here.' };
        ctx.setTheme(p.theme);
        return { ok: true, message: `Switched to ${p.theme} mode.` };
      }
      case 'set_language': {
        if (!ctx.setLanguage) return { ok: false, message: 'That is not available here.' };
        ctx.setLanguage(p.language);
        return { ok: true, message: p.language === 'hi' ? 'Language switched to Hindi.' : 'Language switched to English.' };
      }
      case 'send_sos': {
        const pos = await getPosition();
        await sosService.triggerSOS({ latitude: pos.latitude, longitude: pos.longitude, alertType: p.alertType || 'unsafe' });
        return { ok: true, message: 'SOS sent. Your guardians have been alerted with your live location. If you are in immediate danger, also call 112.' };
      }
      case 'find_places': {
        const pos = await getPosition();
        const d = 0.06;
        const bbox = `${pos.longitude - d},${pos.latitude - d},${pos.longitude + d},${pos.latitude + d}`;
        const res = await mapService.getSafePlaces(bbox);
        const places = (res.data?.places || [])
          .filter((pl) => (p.category || 'all') === 'all' || pl.category === p.category)
          .map((pl) => ({ ...pl, km: haversineKm({ lat: pos.latitude, lon: pos.longitude }, { lat: pl.lat, lon: pl.lon }) }))
          .sort((a, b) => a.km - b.km)
          .slice(0, 5);
        if (!places.length) return { ok: true, message: 'No safe places were found near your current location. Open the Safe Places page for the full map.' };
        const lines = places.map((pl) => `• ${pl.name} (${pl.category}) — about ${pl.km.toFixed(1)} km away`);
        return { ok: true, message: `Nearest safe places:\n${lines.join('\n')}\nOpen the Safe Places page for directions.` };
      }
      default:
        return { ok: false, message: 'That action is not supported.' };
    }
  } catch (error) {
    return { ok: false, message: error.response?.data?.message || error.message || 'The action could not be completed.' };
  }
}
