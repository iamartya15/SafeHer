/**
 * SafePlaces provider abstraction (SafeHer 2.1.1).
 *
 * One job: return nearby police / hospital / pharmacy / fire-station /
 * fuel places for a bbox as OSM-shaped elements
 *   { id, lat, lon, tags: { amenity, name, ... } }
 * so the API contract of GET /api/map/safe-places never changes,
 * whichever provider answers.
 *
 * bbox contract (matches the frontend and the controller doc):
 *   "west,south,east,north"  (minLon,minLat,maxLon,maxLat)
 *
 * Provider order:
 *   1. Geoapify Places API — used when GEOAPIFY_API_KEY is set in the
 *      backend environment (server-side only; the key is never sent to
 *      the frontend, never logged and never returned in a response).
 *      Data is OpenStreetMap-based. Free tier at integration time:
 *      3,000 credits/day, results are cached by the controller and
 *      empty results are never cached.
 *   2. Public Overpass mirrors — free but unreliable (measured 46 s
 *      responses, whitelist 403s, empty results from datacenter IPs).
 *      Best-effort fallback only.
 *
 * Failure handling is classified, not lumped together: auth (401/403),
 * quota (429), timeout, network, http and invalid_response are logged
 * with their kind and reported in the result meta when the Overpass
 * fallback answers. A genuine empty result is a valid answer and is
 * returned as empty. Nothing is ever fabricated here.
 */
const axios = require('axios');

const GEOAPIFY_CATEGORIES = [
  'service.police',
  'healthcare.hospital',
  'healthcare.pharmacy',
  'service.fire_station',
  'service.vehicle.fuel',
];

const geoapifyBaseUrl = () => process.env.GEOAPIFY_BASE_URL || 'https://api.geoapify.com/v2/places';
const geoapifyTimeout = () => {
  const t = parseInt(process.env.GEOAPIFY_TIMEOUT_MS, 10);
  return Number.isFinite(t) && t > 0 ? t : 10000;
};

/** Parse and validate "west,south,east,north". Throws code INVALID_BBOX. */
const parseBbox = (bbox) => {
  const parts = String(bbox || '').split(',').map(Number);
  const bad = parts.length !== 4 || parts.some((v) => !Number.isFinite(v));
  if (bad) {
    const err = new Error('bbox must be four numbers: west,south,east,north');
    err.code = 'INVALID_BBOX';
    throw err;
  }
  const [w, s, e, n] = parts;
  const outOfRange = w < -180 || e > 180 || s < -90 || n > 90 || w >= e || s >= n;
  if (outOfRange) {
    const err = new Error('bbox values out of range or inverted');
    err.code = 'INVALID_BBOX';
    throw err;
  }
  return { w, s, e, n };
};

const classifyGeoapifyError = (err) => {
  if (err && err.kind) return err.kind;
  const status = err && err.response && err.response.status;
  if (status === 401 || status === 403) return 'auth';
  if (status === 429) return 'quota';
  if (status) return 'http';
  if (err && (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT' || /timeout/i.test(err.message || ''))) return 'timeout';
  if (err && err.request) return 'network';
  return 'unknown';
};

const amenityFromCategories = (cats = []) => {
  const tokens = cats.flatMap((c) => String(c).split('.'));
  if (tokens.includes('police')) return 'police';
  if (tokens.includes('fire_station')) return 'fire_station';
  if (tokens.includes('pharmacy')) return 'pharmacy';
  if (tokens.includes('hospital')) return 'hospital';
  if (tokens.includes('fuel')) return 'fuel';
  return null; // unsupported category: the caller drops the feature
};

const fetchGeoapify = async (bbox) => {
  const { w, s, e, n } = parseBbox(bbox);
  // One call per category, in parallel. A single combined call is capped
  // at 100 results and hospitals crowd out police stations and
  // pharmacies in dense areas (measured in Lucknow); per-category calls
  // keep every supported category represented.
  const fetchCategory = async (category) => {
    let r;
    try {
      r = await axios({
        url: geoapifyBaseUrl(),
        method: 'GET',
        timeout: geoapifyTimeout(),
        params: {
          categories: category,
          filter: `rect:${w},${s},${e},${n}`,
          limit: 100,
          apiKey: process.env.GEOAPIFY_API_KEY,
        },
      });
    } catch (err) {
      err.kind = classifyGeoapifyError(err);
      throw err;
    }
    if (!r.data || !Array.isArray(r.data.features)) {
      const err = new Error('Invalid Geoapify response: features array missing');
      err.kind = 'invalid_response';
      throw err;
    }
    return r.data.features;
  };
  const featureLists = await Promise.all(GEOAPIFY_CATEGORIES.map(fetchCategory));
  const seen = new Set();
  const features = [];
  featureLists.flat().forEach((f) => {
    const id = (f && f.properties && f.properties.place_id) || null;
    if (id) {
      if (seen.has(id)) return;
      seen.add(id);
    }
    features.push(f);
  });
  const eps = 1e-6;
  const elements = [];
  features.forEach((f, i) => {
    const coords = f && f.geometry && f.geometry.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) return;
    const lon = Number(coords[0]);
    const lat = Number(coords[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    if (lat < s - eps || lat > n + eps || lon < w - eps || lon > e + eps) return;
    const props = f.properties || {};
    const amenity = amenityFromCategories(props.categories || []);
    if (!amenity) return;
    const streetLine = [props.housenumber, props.street].filter(Boolean).join(' ');
    const fullAddress = props.formatted
      || [streetLine, props.city, props.postcode].filter(Boolean).join(', ');
    elements.push({
      id: props.place_id || `geoapify-${i}`,
      lat,
      lon,
      tags: {
        amenity,
        name: props.name || '',
        'addr:full': fullAddress || '',
        'addr:street': streetLine || props.street || '',
        'addr:city': props.city || '',
        phone: props.phone || '',
        website: props.website || '',
        opening_hours: props.opening_hours || '',
      },
    });
  });
  return { elements };
};

const fetchOverpass = async (bbox) => {
  const { w, s, e, n } = parseBbox(bbox);
  const overpassQuery = `
    [out:json][timeout:25];
    (
      node["amenity"="police"](${s},${w},${n},${e});
      node["amenity"="hospital"](${s},${w},${n},${e});
      node["amenity"="pharmacy"](${s},${w},${n},${e});
      node["amenity"="fire_station"](${s},${w},${n},${e});
      node["amenity"="fuel"](${s},${w},${n},${e});
    );
    out body;
  `;
  const encodedQuery = encodeURIComponent(overpassQuery);
  const endpoints = [
    'https://overpass.openstreetmap.fr/api/interpreter',
    'https://overpass.osm.ch/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ];
  const fetchOne = (endpoint) => axios({
    url: `${endpoint}?data=${encodedQuery}`,
    method: 'GET',
    timeout: 25000,
    headers: { 'User-Agent': 'SafeHerAI/1.0 (amartyakushwaha30@gmail.com)' },
  }).then((r) => {
    if (!r.data || !Array.isArray(r.data.elements)) throw new Error(`Invalid Overpass response from ${endpoint}`);
    return r.data;
  });
  // Regional mirrors answer instantly with zero elements outside their
  // extract, so an empty result must not win the race: first NON-empty
  // answer wins; empty only if every mirror answers empty.
  const raceNonEmpty = (eps) => new Promise((resolve, reject) => {
    let settled = 0;
    let emptyData = null;
    const errs = [];
    eps.forEach((ep) => {
      fetchOne(ep).then((d) => {
        if (d.elements.length > 0) return resolve(d);
        emptyData = d;
        if (++settled === eps.length) resolve(emptyData);
      }).catch((err) => {
        errs.push(err);
        if (++settled === eps.length) {
          if (emptyData) resolve(emptyData);
          else reject(new Error(errs.map((x) => x.message).join(' | ')));
        }
      });
    });
  });
  try {
    return await raceNonEmpty(endpoints);
  } catch (raceErr) {
    let data = null;
    let lastErr = raceErr;
    for (let attempt = 0; attempt < 2 && !data; attempt++) {
      try {
        data = await fetchOne('https://overpass-api.de/api/interpreter');
      } catch (err) {
        lastErr = err;
        if (attempt < 1) await new Promise((res) => setTimeout(res, 2000));
      }
    }
    if (!data) throw lastErr;
    return data;
  }
};

/**
 * @param {string} bbox "west,south,east,north"
 * @returns {Promise<{data: {elements: Array}, provider: string, fallback?: object}>}
 * Throws when the bbox is invalid or every available provider fails.
 */
exports.getSafePlaces = async (bbox) => {
  parseBbox(bbox);
  if (process.env.GEOAPIFY_API_KEY) {
    try {
      const data = await fetchGeoapify(bbox);
      return { data, provider: 'geoapify' };
    } catch (err) {
      const kind = classifyGeoapifyError(err);
      // Only the failure kind is logged, never the request or its key.
      console.error(`Geoapify ${kind} error; falling back to Overpass`);
      const data = await fetchOverpass(bbox);
      return { data, provider: 'overpass', fallback: { from: 'geoapify', reason: kind } };
    }
  }
  const data = await fetchOverpass(bbox);
  return { data, provider: 'overpass' };
};

exports.providersConfigured = () => ({
  geoapify: Boolean(process.env.GEOAPIFY_API_KEY),
  overpass: true,
});

exports.parseBbox = parseBbox;
// Exposed for controlled tests only; not used by the HTTP layer.
exports._internal = { fetchGeoapify, fetchOverpass, classifyGeoapifyError };
