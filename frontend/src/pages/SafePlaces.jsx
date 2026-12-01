import { useState, useEffect, useCallback } from 'react';
import { useGeolocation } from '../hooks/useGeolocation';
import { MapPin, Compass, Shield, HeartPulse, Pill, Fuel, Flame, Navigation, Phone, Globe, Clock, Loader2, CheckCircle2, Star, AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { getSafePlaces } from '../services/mapService';

// Distance calculation using Haversine formula
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const d = R * c; // Distance in km
  return d;
};

const getCategoryDetails = (amenity) => {
  switch (amenity) {
    case 'police':
      return { label: 'Police Station', icon: Shield, color: 'text-blue-400 bg-blue-500/10 border-blue-500/20', tips: ["Call 112 in an emergency", "Ask staff to help you contact family"] };
    case 'hospital':
      return { label: 'Hospital/Clinic', icon: HeartPulse, color: 'text-red-400 bg-red-500/10 border-red-500/20', tips: ["Call 112 for an ambulance", "Emergency care cannot be refused"] };
    case 'pharmacy':
      return { label: 'Pharmacy', icon: Pill, color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20', tips: ["Call ahead to confirm it is open"] };
    case 'fire_station':
      return { label: 'Fire Station', icon: Flame, color: 'text-orange-400 bg-orange-500/10 border-orange-500/20', tips: ["Call 112 for fire emergencies", "A staffed public place to wait"] };
    case 'fuel':
      return { label: 'Petrol Pump', icon: Fuel, color: 'text-amber-400 bg-amber-500/10 border-amber-500/20', tips: ["A staffed public place to wait", "Call ahead to confirm it is open"] };
    default:
      return { label: 'Safe Place', icon: MapPin, color: 'text-purple-400 bg-purple-500/10 border-purple-500/20', tips: ["Call ahead to confirm it is open"] };
  }
};

const PlaceCard = ({ place, latitude, longitude, dataProvider }) => {
  const [expanded, setExpanded] = useState(false);
  const details = getCategoryDetails(place.amenity);
  const Icon = details.icon;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&origin=${latitude},${longitude}&destination=${place.lat},${place.lng}&travelmode=walking`;

  // 2.1.1: no photos. The old cards hot-linked generic Unsplash stock
  // photos that (a) failed to load and left a large blank area and
  // (b) were not photos of the actual place. A category icon is honest
  // and keeps the card compact and information-focused.
  return (
    <div className="card-lift glass-card rounded-2xl border border-white/5 hover:border-fuchsia-500/30 transition-all duration-300 shadow-xl overflow-hidden flex flex-col h-full">
      <div className="p-5 flex-1 flex flex-col">
         <div className="flex items-start gap-3 mb-2">
            <span className={`shrink-0 rounded-xl p-2.5 border ${details.color}`}>
              <Icon className="w-5 h-5" />
            </span>
            <div className="min-w-0">
               <h4 className="text-base font-bold text-white leading-tight mb-1">{place.name}</h4>
               <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
                 {details.label}
               </span>
            </div>
         </div>

         <p className="text-[11px] text-slate-400 mt-2 line-clamp-2 leading-relaxed flex items-center gap-1">
           <MapPin className="w-3.5 h-3.5 shrink-0" /> {place.address}
         </p>

         <div className="mt-4 grid grid-cols-1 gap-2 text-[10px] text-slate-400">
            <div className="flex items-center gap-1.5">
               <Compass className="w-3.5 h-3.5 text-slate-500" />
               <span className="font-semibold text-white">{place.distance.toFixed(2)} km away</span>
            </div>
            <p className="text-[10px] text-slate-500">{dataProvider === 'geoapify' ? 'Source: Geoapify · OpenStreetMap. Not verified by SafeHer.' : 'Source: OpenStreetMap. Not verified by SafeHer.'}</p>
         </div>

         <button onClick={() => setExpanded(!expanded)} className="mt-4 text-[10px] font-bold uppercase tracking-widest text-fuchsia-400 hover:text-fuchsia-300 flex items-center justify-center gap-1 py-2.5 bg-white/5 rounded-lg">
            {expanded ? <>Less <ChevronUp className="w-3.5 h-3.5" /></> : <>Details <ChevronDown className="w-3.5 h-3.5" /></>}
         </button>

         {expanded && (
           <div className="mt-4 pt-4 border-t border-white/5 space-y-4 animate-in fade-in slide-in-from-top-2">
              <div className="space-y-2">
                 <h5 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Contact</h5>
                 <div className="grid grid-cols-1 gap-2 text-[11px] text-slate-300">
                   {place.phone && <div className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-slate-500" /> <a href={`tel:${place.phone}`} className="text-blue-400">{place.phone}</a></div>}
                   {place.website && <div className="flex items-center gap-2"><Globe className="w-3.5 h-3.5 text-slate-500" /> <a href={place.website} target="_blank" rel="noreferrer" className="text-blue-400 truncate">{place.website}</a></div>}
                   <div className="flex items-center gap-2"><Clock className="w-3.5 h-3.5 text-slate-500" /> {place.openingHours || 'Hours not listed'}</div>
                   <div className="flex items-center gap-2"><MapPin className="w-3.5 h-3.5 text-slate-500" /> Lat: {place.lat.toFixed(4)}, Lng: {place.lng.toFixed(4)}</div>
                 </div>
              </div>

              <div className="space-y-2">
                 <h5 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Safety Tips</h5>
                 <div className="flex flex-wrap gap-2">
                   {details.tips.map((tip, i) => (
                     <span key={i} className="text-[10px] px-2 py-1 bg-slate-800 rounded-md text-slate-300">{tip}</span>
                   ))}
                 </div>
              </div>

           </div>
         )}

         <div className="mt-5 pt-4 border-t border-white/5 flex gap-2">
            <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className="flex-1 btn-secondary py-2.5 flex items-center justify-center gap-1.5 text-xs hover:bg-fuchsia-600 hover:text-white hover:border-fuchsia-500/20 transition-all font-semibold">
              <Navigation className="w-5 h-5" />
              <span>Navigate</span>
            </a>
            {place.phone && (
              <a href={`tel:${place.phone}`} className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg flex items-center justify-center transition-colors border border-slate-700">
                <Phone className="w-5 h-5" />
              </a>
            )}
         </div>
      </div>
    </div>
  );
}

export const SafePlaces = () => {
  const { latitude, longitude, loading: geoLoading, isFallback, locationSource, refresh: refreshGeo } = useGeolocation();

  const [places, setPlaces] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeFilter, setActiveFilter] = useState('all'); // all, police, hospital, pharmacy, fuel, fire_station
  const [searchRadius, setSearchRadius] = useState(15); // Default 15 km search radius
  const [fetchFailed, setFetchFailed] = useState(false);
  const [dataProvider, setDataProvider] = useState(null); // 'geoapify' | 'overpass'

  // 2.1 reliability fix: this page used to query the public Overpass API
  // directly from the browser. It now uses the backend endpoint
  // GET /api/map/safe-places, which answers from the configured provider
  // (Geoapify when its key is set, otherwise the Overpass mirrors) and
  // caches non-empty results for 30 minutes.
  const fetchNearbyPlaces = useCallback(async (lat, lng, radiusKm = 15) => {
    setLoading(true);
    setFetchFailed(false);
    try {
      const latDelta = radiusKm / 111;
      const lngDelta = radiusKm / (111 * Math.cos((lat * Math.PI) / 180) || 1);
      const bbox = `${lng - lngDelta},${lat - latDelta},${lng + lngDelta},${lat + latDelta}`;
      const res = await getSafePlaces(bbox);
      setDataProvider(res?.provider || null);
      const elements = res?.data?.elements || [];
      const formatted = elements
        .map((item) => {
          const itemLat = item.lat || item.center?.lat;
          const itemLng = item.lon || item.center?.lon;
          if (!itemLat || !itemLng) return null;

          const distance = calculateDistance(lat, lng, itemLat, itemLng);
          if (distance > radiusKm) return null;

          let rawAmenity = item.tags?.amenity || item.tags?.healthcare || 'police';
          if (['clinic', 'doctors'].includes(rawAmenity)) rawAmenity = 'hospital';

          // Never label a place "Verified": OpenStreetMap listings are
          // community data, not SafeHer-verified locations.
          const name = item.tags?.name || getCategoryDetails(rawAmenity).label;
          const address = item.tags?.['addr:full'] || item.tags?.['addr:street'] || item.tags?.['addr:city'] || 'Address not listed';

          return {
            id: item.id,
            name,
            address,
            amenity: rawAmenity,
            phone: item.tags?.phone || item.tags?.['contact:phone'] || null,
            website: item.tags?.website || item.tags?.['contact:website'] || null,
            openingHours: item.tags?.opening_hours || null,
            operator: item.tags?.operator || null,
            lat: itemLat,
            lng: itemLng,
            distance
          };
        })
        .filter(Boolean);

      formatted.sort((a, b) => a.distance - b.distance);
      setPlaces(formatted);
      if (elements.length === 0) {
        // The service answered but the area genuinely has no listed
        // facilities; that is different from a fetch failure.
        setFetchFailed(false);
      }
    } catch (err) {
      // No fake places: a safety app must never present invented police
      // stations / hospitals as real. Show an honest error state instead.
      setPlaces([]);
      setFetchFailed(true);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (latitude && longitude) {
      fetchNearbyPlaces(latitude, longitude, searchRadius);
    }
  }, [latitude, longitude, searchRadius, fetchNearbyPlaces]);

  const filteredPlaces = activeFilter === 'all'
    ? places
    : places.filter((p) => p.amenity === activeFilter);

  const filters = [
    { id: 'all', label: `All Places (≤ ${searchRadius}km)` },
    { id: 'police', label: 'Police Stations' },
    { id: 'hospital', label: 'Hospitals & Clinics' },
    { id: 'pharmacy', label: 'Pharmacies' },
    { id: 'fuel', label: 'Petrol Pumps' },
    { id: 'fire_station', label: 'Fire Stations' }
  ];

  return (
    <div className="min-h-screen pt-24 px-4 md:px-8 pb-20 max-w-7xl mx-auto space-y-10">
      
      {/* Header */}
      <div className="reveal space-y-4 max-w-3xl">
        <div className="inline-flex items-center gap-2 text-fuchsia-400 font-bold uppercase tracking-wider text-sm">
          <MapPin className="w-4 h-4" /> Community Map Data
        </div>
        <h1 className="text-4xl md:text-5xl font-extrabold text-white tracking-tight">
          Safe Places Near You
        </h1>
        <p className="text-slate-400 text-lg leading-relaxed">
          Police, hospitals, pharmacies and petrol pumps near you. Listings are not verified by SafeHer.
        </p>
      </div>

      {/* Geolocation Status check */}
      {geoLoading && !latitude ? (
        <div className="glass-card rounded-2xl p-16 border border-white/5 flex flex-col items-center justify-center gap-4 text-slate-400">
          <Loader2 className="w-10 h-10 animate-spin text-fuchsia-500" />
          <span className="font-semibold text-lg text-white">Finding your location...</span>
        </div>
      ) : (
        <div className="space-y-8">

          {/* Approximate Location Notice */}
          {isFallback && (
            <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl text-amber-300 flex items-center justify-between gap-4 text-sm">
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                <span>
                  Approximate location ({locationSource === 'ip' ? 'IP' : 'default area'}). Turn on GPS for exact location.
                </span>
              </div>
              <button
                onClick={refreshGeo}
                className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/30 rounded-lg text-xs font-semibold shrink-0 transition-colors"
              >
                Retry GPS
              </button>
            </div>
          )}
          {/* Distance Radius Selector */}
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-slate-900/60 border border-white/5 rounded-2xl">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Compass className="w-5 h-5 text-fuchsia-400" />
              <span>Distance:</span>
            </div>
            <div className="flex items-center gap-2">
              {[5, 10, 15, 25, 50].map((r) => (
                <button
                  key={r}
                  onClick={() => setSearchRadius(r)}
                  className={`px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all ${
                    searchRadius === r
                      ? 'bg-fuchsia-600 border-fuchsia-500 text-white shadow-lg shadow-fuchsia-900/50'
                      : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {r} km
                </button>
              ))}
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap gap-3">
            {filters.map((f) => (
              <button
                key={f.id}
                onClick={() => setActiveFilter(f.id)}
                className={`px-5 py-2.5 text-sm font-bold rounded-xl border transition-all ${
                  activeFilter === f.id
                    ? 'bg-fuchsia-600 border-fuchsia-500 text-white shadow-lg shadow-fuchsia-900/50'
                    : 'bg-slate-900/50 border-slate-700/50 text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Places grid layout */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
               {[1, 2, 3, 4, 5, 6].map(i => (
                 <div key={i} className="animate-pulse glass-card rounded-2xl h-[400px] border border-white/5" />
               ))}
            </div>
          ) : filteredPlaces.length === 0 ? (
            <div className="glass-card rounded-3xl p-16 flex flex-col items-center justify-center text-center border border-white/5">
              <div className="w-20 h-20 bg-slate-900 rounded-full flex items-center justify-center mb-6 border border-slate-800">
                 <MapPin className="w-10 h-10 text-slate-600" />
              </div>
              <h3 className="text-2xl font-bold text-white mb-2">{fetchFailed ? 'Live Data Unavailable' : 'No Places Found Nearby'}</h3>
              {fetchFailed ? (
                <>
                  <p className="text-slate-400 max-w-md">The places service did not respond. We never show invented locations. In an emergency, call <a href="tel:112" className="text-red-400 font-bold">112</a> or <a href="tel:1091" className="text-red-400 font-bold">1091</a>.</p>
                  <button
                    onClick={() => latitude && longitude && fetchNearbyPlaces(latitude, longitude, searchRadius)}
                    className="mt-6 px-5 py-2.5 bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-sm font-bold rounded-xl transition-colors"
                  >
                    Retry
                  </button>
                </>
              ) : (
                <p className="text-slate-400 max-w-md">No {activeFilter !== 'all' ? activeFilter.replace('_', ' ') : 'places'} found within {searchRadius} km.</p>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredPlaces.map((place) => (
                 <PlaceCard key={place.id} place={place} latitude={latitude} longitude={longitude} dataProvider={dataProvider} />
              ))}
            </div>
          )}

        </div>
      )}
    </div>
  );
};
export default SafePlaces;
