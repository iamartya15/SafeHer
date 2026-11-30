const axios = require('axios');
const placesProvider = require('../services/placesProvider');

// Simple memory cache
const cache = {
  gdacs: { data: null, timestamp: 0 },
  usgs: { data: null, timestamp: 0 },
  safePlaces: {}, // Keyed by bbox
  firms: {},      // Keyed by location/bbox
  weather: {}     // Keyed by lat_lon
};

const CACHE_DURATIONS = {
  gdacs: 5 * 60 * 1000,       // 5 mins
  usgs: 5 * 60 * 1000,        // 5 mins
  safePlaces: 30 * 60 * 1000, // 30 mins
  firms: 10 * 60 * 1000,      // 10 mins
  weather: 10 * 60 * 1000     // 10 mins
};

// Generic fetch with timeout and retries
const fetchWithRetry = async (url, options = {}, retries = 2) => {
  for (let i = 0; i <= retries; i++) {
    try {
      const response = await axios({
        url,
        timeout: 10000,
        ...options,
        headers: {
          // GDACS returns 403 for custom bot user-agents; a browser UA works.
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          ...(options.headers || {})
        }
      });
      return response.data;
    } catch (error) {
      if (i === retries) throw error;
      // Exponential backoff
      await new Promise(res => setTimeout(res, 1000 * Math.pow(2, i)));
    }
  }
};

/**
 * @route GET /api/map/gdacs
 */
exports.getGdacsData = async (req, res, next) => {
  try {
    const now = Date.now();
    if (cache.gdacs.data && now - cache.gdacs.timestamp < CACHE_DURATIONS.gdacs) {
      return res.status(200).json({ success: true, cached: true, data: cache.gdacs.data });
    }

    // The old datareport geojson URL sits behind a WAF that rejects
    // datacenter requests (403 / HTML "Request Rejected"), and caches that
    // HTML as if it were data. The gdacsapi MAP endpoint answers properly,
    // one event type per call, so fetch all types and merge the features.
    const fmt = (d) => d.toISOString().slice(0, 10);
    const toDate = new Date();
    const fromDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const eventTypes = ['EQ', 'TC', 'FL', 'VO', 'WF', 'DR', 'TS'];
    const results = await Promise.allSettled(eventTypes.map((t) =>
      fetchWithRetry(`https://www.gdacs.org/gdacsapi/api/events/geteventlist/MAP?eventtype=${t}&fromdate=${fmt(fromDate)}&todate=${fmt(toDate)}`, { timeout: 20000 }, 1)
    ));
    const features = [];
    results.forEach((r) => {
      if (r.status === 'fulfilled' && r.value && r.value.type === 'FeatureCollection' && Array.isArray(r.value.features)) {
        features.push(...r.value.features);
      }
    });
    if (features.length === 0 && results.every((r) => r.status !== 'fulfilled')) {
      throw new Error('All GDACS event-type requests failed');
    }
    const data = { type: 'FeatureCollection', features };
    cache.gdacs = { data, timestamp: now };
    
    res.status(200).json({ success: true, cached: false, data });
  } catch (error) {
    console.error('GDACS Fetch Error:', error.message);
    if (cache.gdacs.data) {
      return res.status(200).json({ success: true, cached: true, stale: true, data: cache.gdacs.data });
    }
    res.status(502).json({ success: false, message: 'Failed to fetch GDACS data' });
  }
};

/**
 * @route GET /api/map/usgs
 */
exports.getUsgsData = async (req, res, next) => {
  try {
    const now = Date.now();
    if (cache.usgs.data && now - cache.usgs.timestamp < CACHE_DURATIONS.usgs) {
      return res.status(200).json({ success: true, cached: true, data: cache.usgs.data });
    }

    const data = await fetchWithRetry('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson');
    cache.usgs = { data, timestamp: now };
    
    res.status(200).json({ success: true, cached: false, data });
  } catch (error) {
    console.error('USGS Fetch Error:', error.message);
    if (cache.usgs.data) {
      return res.status(200).json({ success: true, cached: true, stale: true, data: cache.usgs.data });
    }
    res.status(502).json({ success: false, message: 'Failed to fetch USGS data' });
  }
};

/**
 * @route GET /api/map/safe-places
 * @query bbox=minLon,minLat,maxLon,maxLat
 */
exports.getSafePlaces = async (req, res, next) => {
  const { bbox } = req.query;
  try {
    if (!bbox) return res.status(400).json({ success: false, message: 'bbox parameter required' });
    try {
      placesProvider.parseBbox(bbox);
    } catch (validationErr) {
      return res.status(400).json({ success: false, message: 'Invalid bbox: expected west,south,east,north' });
    }

    const now = Date.now();
    if (cache.safePlaces[bbox] && now - cache.safePlaces[bbox].timestamp < CACHE_DURATIONS.safePlaces) {
      const hit = cache.safePlaces[bbox];
      return res.status(200).json({ success: true, cached: true, provider: hit.provider, ...(hit.fallback ? { fallback: hit.fallback } : {}), data: hit.data });
    }

    // 2.1.1: provider abstraction (services/placesProvider.js). Geoapify
    // is used only when GEOAPIFY_API_KEY is configured; otherwise the
    // best-effort public Overpass mirrors answer. Response contract is
    // unchanged: { success, cached, data: { elements } }.
    const { data, provider, fallback } = await placesProvider.getSafePlaces(bbox);

    // Never cache an empty result: a rate-limited or whitelisted mirror
    // answering empty would otherwise poison the area for 30 minutes.
    // (Geoapify's terms permit caching; Overpass has no such grant, and
    // the same non-empty-only rule is applied to both for consistency.)
    if (data && Array.isArray(data.elements) && data.elements.length > 0) {
      cache.safePlaces[bbox] = { data, provider, fallback, timestamp: now };
    }
    res.status(200).json({ success: true, cached: false, provider, ...(fallback ? { fallback } : {}), data });
  } catch (error) {
    console.error('SafePlaces provider error:', error.message);
    if (bbox && cache.safePlaces[bbox]) {
      const staleHit = cache.safePlaces[bbox];
      return res.status(200).json({ success: true, cached: true, stale: true, provider: staleHit.provider, data: staleHit.data });
    }
    res.status(502).json({ success: false, message: 'Failed to fetch safe places' });
  }
};

/**
 * @route GET /api/map/firms
 * @query bbox=minLon,minLat,maxLon,maxLat
 */
exports.getFirmsData = async (req, res, next) => {
  try {
    const apiKey = process.env.NASA_FIRMS_KEY;
    if (!apiKey) {
      return res.status(200).json({ success: false, message: 'API key not configured.' });
    }

    const { bbox } = req.query;
    if (!bbox) return res.status(400).json({ success: false, message: 'bbox parameter required' });

    const now = Date.now();
    if (cache.firms[bbox] && now - cache.firms[bbox].timestamp < CACHE_DURATIONS.firms) {
      return res.status(200).json({ success: true, cached: true, data: cache.firms[bbox].data });
    }

    // NASA FIRMS API expects MAP_KEY, SOURCE, AREA (bbox), DAY_RANGE
    // Example: https://firms.modaps.eosdis.nasa.gov/api/area/csv/[MAP_KEY]/VIIRS_SNPP_NRT/[BBOX]/1
    const data = await fetchWithRetry(`https://firms.modaps.eosdis.nasa.gov/api/area/csv/${apiKey}/VIIRS_SNPP_NRT/${bbox}/1`);
    
    cache.firms[bbox] = { data, timestamp: now };
    res.status(200).json({ success: true, cached: false, data });
  } catch (error) {
    console.error('NASA FIRMS Fetch Error:', error.message);
    const { bbox } = req.query;
    if (cache.firms[bbox]) {
      return res.status(200).json({ success: true, cached: true, stale: true, data: cache.firms[bbox].data });
    }
    res.status(502).json({ success: false, message: 'Failed to fetch NASA FIRMS data' });
  }
};

/**
 * @route GET /api/map/weather
 * @query lat=latitude&lon=longitude
 */
exports.getWeatherData = async (req, res, next) => {
  try {
    const { lat, lon } = req.query;
    if (!lat || !lon) return res.status(400).json({ success: false, message: 'lat and lon parameters required' });

    const cacheKey = `${lat}_${lon}`;
    const now = Date.now();
    if (cache.weather[cacheKey] && now - cache.weather[cacheKey].timestamp < CACHE_DURATIONS.weather) {
      return res.status(200).json({ success: true, cached: true, data: cache.weather[cacheKey].data });
    }

    // Open-Meteo is free and needs no API key, so the weather layer works
    // without any dashboard configuration (the old OpenWeather path stayed
    // dead because OPENWEATHER_KEY was never set). The response is shaped
    // like OpenWeather's so existing consumers keep working.
    const WMO = {
      0: ['Clear', 'Clear sky'], 1: ['Clear', 'Mainly clear'], 2: ['Clouds', 'Partly cloudy'], 3: ['Clouds', 'Overcast'],
      45: ['Fog', 'Fog'], 48: ['Fog', 'Depositing rime fog'],
      51: ['Drizzle', 'Light drizzle'], 53: ['Drizzle', 'Drizzle'], 55: ['Drizzle', 'Dense drizzle'],
      56: ['Drizzle', 'Freezing drizzle'], 57: ['Drizzle', 'Freezing drizzle'],
      61: ['Rain', 'Slight rain'], 63: ['Rain', 'Moderate rain'], 65: ['Rain', 'Heavy rain'],
      66: ['Rain', 'Freezing rain'], 67: ['Rain', 'Freezing rain'],
      71: ['Snow', 'Slight snow'], 73: ['Snow', 'Moderate snow'], 75: ['Snow', 'Heavy snow'], 77: ['Snow', 'Snow grains'],
      80: ['Rain', 'Slight rain showers'], 81: ['Rain', 'Rain showers'], 82: ['Rain', 'Violent rain showers'],
      85: ['Snow', 'Snow showers'], 86: ['Snow', 'Snow showers'],
      95: ['Thunderstorm', 'Thunderstorm'], 96: ['Thunderstorm', 'Thunderstorm with hail'], 99: ['Thunderstorm', 'Thunderstorm with hail']
    };
    let data = null;
    try {
      const om = await fetchWithRetry(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,pressure_msl&timezone=auto`, { timeout: 15000 }, 1);
      if (!om || !om.current) throw new Error('Invalid Open-Meteo response');
      const c = om.current;
      const [wMain, wDesc] = WMO[c.weather_code] || ['Unknown', 'Unknown conditions'];
      data = {
        coord: { lat: om.latitude, lon: om.longitude },
        weather: [{ main: wMain, description: wDesc, code: c.weather_code }],
        main: {
          temp: c.temperature_2m,
          feels_like: c.apparent_temperature,
          humidity: c.relative_humidity_2m,
          pressure: c.pressure_msl
        },
        wind: { speed: Math.round((c.wind_speed_10m / 3.6) * 100) / 100 },
        timezone: om.timezone,
        source: 'open-meteo'
      };
    } catch (omErr) {
      // Open-Meteo's CDN rejects some datacenter egress (seen live from
      // Render), so fall back to keyless wttr.in.
      console.error('Open-Meteo failed, trying wttr.in:', omErr.message);
      const wt = await fetchWithRetry(`https://wttr.in/${lat},${lon}?format=j1`, { timeout: 20000 }, 1);
      const cc = wt && wt.current_condition && wt.current_condition[0];
      if (!cc) throw new Error('Invalid wttr.in response');
      const desc = (cc.weatherDesc && cc.weatherDesc[0] && cc.weatherDesc[0].value) || 'Unknown conditions';
      data = {
        coord: { lat: Number(lat), lon: Number(lon) },
        weather: [{ main: desc, description: desc }],
        main: {
          temp: Number(cc.temp_C),
          feels_like: Number(cc.FeelsLikeC),
          humidity: Number(cc.humidity),
          pressure: Number(cc.pressure)
        },
        wind: { speed: Math.round((Number(cc.windspeedKmph) / 3.6) * 100) / 100 },
        source: 'wttr.in'
      };
    }

    cache.weather[cacheKey] = { data, timestamp: now };
    res.status(200).json({ success: true, cached: false, data });
  } catch (error) {
    console.error('Weather Fetch Error:', error.message);
    const { lat, lon } = req.query;
    const cacheKey = `${lat}_${lon}`;
    if (cache.weather[cacheKey]) {
      return res.status(200).json({ success: true, cached: true, stale: true, data: cache.weather[cacheKey].data });
    }
    res.status(502).json({ success: false, message: 'Failed to fetch weather data' });
  }
};
