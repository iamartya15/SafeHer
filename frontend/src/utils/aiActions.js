import * as guardianService from '../services/guardianService';
import * as journeyService from '../services/journeyService';
import * as sosService from '../services/sosService';
import * as mapService from '../services/mapService';

/**
 * In-app actions the AI assistant can perform for a signed-in user
 * (owner request, 1 Dec 2026: "Gemini se keh ke karwa sakta hai").
 * The backend only PROPOSES an action; this module runs it after the
 * user taps Confirm in the chat, through the same services the pages
 * use, with the user's own login. Nothing here runs on its own.
 */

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
    default:
      return proposal.action;
  }
}

/** Execute a confirmed action. Returns { ok, message }. */
export async function executeAction(proposal) {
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
        const active = await journeyService.getMyActiveJourney();
        const journey = active.data;
        if (!journey) return { ok: false, message: 'You have no active journey right now.' };
        await journeyService.confirmArrived(journey._id);
        return { ok: true, message: 'Done. Your guardians have been told that you arrived safely.' };
      }
      case 'journey_cancel': {
        const active = await journeyService.getMyActiveJourney();
        const journey = active.data;
        if (!journey) return { ok: false, message: 'You have no active journey right now.' };
        await journeyService.cancelJourney(journey._id);
        return { ok: true, message: 'Journey cancelled. No alert was sent.' };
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
