import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { formatShortDateTime } from '../utils/dateFormatter';

// Esri's keyless gray canvas basemaps: the *_Base layer is almost
// label-free by design; place names, road names and boundaries live
// in the matching *_Reference overlay. Both layers must be paired,
// per theme, or the map shows a blank gray canvas with no names.
const ESRI_TILES = {
  dark: {
    base: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    labels: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}'
  },
  light: {
    base: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    labels: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}'
  }
};
const ESRI_ATTRIBUTION = 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ; Data &copy; OpenStreetMap contributors';

// OpenStreetMap's own tiles carry the most local names in India
// (mohallas, chowks, small roads) because local contributors map
// them. Offered as the default base layer since the owner's repeated
// complaint was missing place names on the clean Esri canvas; the
// Esri pair stays one tap away in the layers control for the calmer,
// theme-matched look.
const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const MAP_STYLE_KEY = 'safeher-map-style';
const LAYER_NAME_OSM = 'OSM — Zyada Naam';
const LAYER_NAME_ESRI = 'Esri — Saaf Map';

// Track the app's resolved theme. data-theme is always resolved to
// dark|light by the pre-paint script / ThemeContext (even when the
// stored preference is 'system'), so observing the attribute keeps
// the map in sync with whatever the user actually sees.
const useResolvedTheme = () => {
  const [resolved, setResolved] = useState(
    () => document.documentElement.getAttribute('data-theme') || 'dark'
  );
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setResolved(root.getAttribute('data-theme') || 'dark');
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);
  return resolved === 'light' ? 'light' : 'dark';
};

const createPulseIcon = () => L.divIcon({
  className: 'custom-map-marker',
  html: `<div class="relative flex items-center justify-center w-6 h-6">
           <div class="absolute w-6 h-6 rounded-full bg-blue-500/30 animate-ping"></div>
           <div class="w-3.5 h-3.5 rounded-full bg-blue-600 border border-white shadow-md"></div>
         </div>`,
  iconSize: [24, 24],
  iconAnchor: [12, 12]
});

const createClickIcon = () => L.divIcon({
  className: 'custom-map-marker',
  html: `<div class="relative flex items-center justify-center w-6 h-6">
           <div class="w-4 h-4 rounded-full bg-fuchsia-600 border border-white shadow-lg"></div>
         </div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8]
});

const createMapIcon = (type, category) => {
  let color = 'bg-slate-500';
  let border = 'border-slate-300';
  let iconText = '📍';
  let animate = false;

  switch (type) {
    case 'incident':
      color = 'bg-red-500'; border = 'border-red-300'; iconText = '⚠️'; animate = true;
      if (['Poor Lighting', 'Road Issue'].includes(category)) {
        color = 'bg-orange-500'; border = 'border-orange-300';
      } else if (category === 'Unsafe Area') {
        color = 'bg-yellow-500'; border = 'border-yellow-300';
      }
      break;
    case 'sos':
      color = 'bg-red-600'; border = 'border-red-400'; iconText = '🆘'; animate = true;
      break;
    case 'community_pin':
      color = 'bg-violet-500'; border = 'border-violet-300'; iconText = '👥';
      break;
    case 'guardian':
      color = 'bg-green-500'; border = 'border-green-300'; iconText = '🛡️';
      break;
    case 'gdacs':
      color = 'bg-rose-600'; border = 'border-rose-400'; iconText = '🌍'; animate = true;
      break;
    case 'usgs':
      color = 'bg-amber-600'; border = 'border-amber-400'; iconText = '🫨';
      break;
    case 'firms':
      color = 'bg-orange-600'; border = 'border-orange-400'; iconText = '🔥'; animate = true;
      break;
    case 'weather':
      color = 'bg-sky-500'; border = 'border-sky-300'; iconText = '⛈️';
      break;
    case 'safe_place':
      if (category === 'police') { color = 'bg-blue-600'; border = 'border-blue-400'; iconText = '🚓'; }
      else if (['hospital', 'clinic', 'doctors'].includes(category)) { color = 'bg-teal-500'; border = 'border-teal-300'; iconText = '🏥'; }
      else if (['pharmacy'].includes(category)) { color = 'bg-emerald-500'; border = 'border-emerald-300'; iconText = '💊'; }
      else if (category === 'fire_station') { color = 'bg-red-500'; border = 'border-red-300'; iconText = '🚒'; }
      else if (category === 'fuel') { color = 'bg-slate-700'; border = 'border-slate-500'; iconText = '⛽'; }
      break;
    default:
      break;
  }

  return L.divIcon({
    className: 'custom-map-marker',
    html: `<div class="relative flex items-center justify-center w-8 h-8">
             ${animate ? `<div class="absolute w-8 h-8 rounded-full ${color}/30 animate-ping" style="animation-duration: 2s;"></div>` : ''}
             <div class="w-6 h-6 rounded-full ${color} border-2 ${border} shadow-lg flex items-center justify-center text-[12px] text-white font-bold">
               ${iconText}
             </div>
           </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16]
  });
};

export const InteractiveMap = ({
  center = [20.5937, 78.9629],
  zoom = 5,
  mapData = [],
  userLocation = null,
  recenterTo = null,
  onMapClick = null,
  onMarkerClick = null,
  selectedItem = null,
  selectedLocation = null,
  onBoundsChange = null
}) => {
  const resolvedTheme = useResolvedTheme();
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const baseLayerRef = useRef(null);
  const labelsLayerRef = useRef(null);
  const osmLayerRef = useRef(null);
  const esriGroupRef = useRef(null);
  const userMarkerRef = useRef(null);
  const userCircleRef = useRef(null);
  const clickMarkerRef = useRef(null);
  const markerClusterGroupRef = useRef(null);
  const lastRecenterNonceRef = useRef(0);

  // 1. Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    const map = L.map(mapContainerRef.current, {
      center: center,
      zoom: zoom,
      zoomControl: true,
      maxZoom: 18
    });

    // CARTO's free basemap CDN now stamps an "API KEY REQUIRED" watermark,
    // so use Esri's keyless gray canvas tiles instead: the *_Base layer
    // for land/water/roads plus the *_Reference overlay for place names.
    // The overlay sits in its own pane above the base tiles (tilePane
    // zIndex 200) but below overlays, markers and popups (400/600/700).
    const initialTheme =
      document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    const tiles = ESRI_TILES[initialTheme];

    if (!map.getPane('labels')) {
      const labelsPane = map.createPane('labels');
      labelsPane.style.zIndex = 350;
      labelsPane.style.pointerEvents = 'none';
    }

    baseLayerRef.current = L.tileLayer(tiles.base, {
      attribution: ESRI_ATTRIBUTION
    });
    labelsLayerRef.current = L.tileLayer(tiles.labels, {
      pane: 'labels'
    });
    esriGroupRef.current = L.layerGroup([baseLayerRef.current, labelsLayerRef.current]);
    osmLayerRef.current = L.tileLayer(OSM_TILES, {
      attribution: OSM_ATTRIBUTION,
      maxZoom: 19
    });

    // Default to OSM (most local names); restore the user's last
    // choice when they used the layers control before.
    let savedStyle = null;
    try { savedStyle = localStorage.getItem(MAP_STYLE_KEY); } catch { savedStyle = null; }
    if (savedStyle === 'esri') esriGroupRef.current.addTo(map);
    else osmLayerRef.current.addTo(map);

    const layersControl = L.control.layers(
      {
        [LAYER_NAME_OSM]: osmLayerRef.current,
        [LAYER_NAME_ESRI]: esriGroupRef.current
      },
      null,
      { position: 'topright', collapsed: true }
    ).addTo(map);
    map.on('baselayerchange', (e) => {
      try { localStorage.setItem(MAP_STYLE_KEY, e.name === LAYER_NAME_ESRI ? 'esri' : 'osm'); } catch { /* private mode */ }
    });

    mapInstanceRef.current = map;

    if (onMapClick) {
      map.on('click', (e) => {
        onMapClick({ latitude: e.latlng.lat, longitude: e.latlng.lng });
      });
    }

    if (onBoundsChange) {
      map.on('moveend', () => {
        const bounds = map.getBounds();
        onBoundsChange(`${bounds.getSouth()},${bounds.getWest()},${bounds.getNorth()},${bounds.getEast()}`);
      });
      // trigger initial bounds
      setTimeout(() => {
        const bounds = map.getBounds();
        onBoundsChange(`${bounds.getSouth()},${bounds.getWest()},${bounds.getNorth()},${bounds.getEast()}`);
      }, 500);
    }

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      // Layers die with their map instance. Resetting the refs here is
      // what lets the sync effects below re-create them on the new
      // map — previously the stale refs made the user marker silently
      // vanish after the first map re-init (2.3 fix).
      userMarkerRef.current = null;
      userCircleRef.current = null;
      clickMarkerRef.current = null;
      markerClusterGroupRef.current = null;
      baseLayerRef.current = null;
      labelsLayerRef.current = null;
      osmLayerRef.current = null;
      esriGroupRef.current = null;
    };
  }, [center, onBoundsChange, onMapClick, zoom]);

  // 1b. Swap basemap + label overlay when the app theme changes
  useEffect(() => {
    const tiles = ESRI_TILES[resolvedTheme];
    if (baseLayerRef.current) baseLayerRef.current.setUrl(tiles.base);
    if (labelsLayerRef.current) labelsLayerRef.current.setUrl(tiles.labels);
  }, [resolvedTheme]);

  // 2. Sync User Location Marker + accuracy circle
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (userLocation && userLocation.latitude && userLocation.longitude) {
      const latlng = [userLocation.latitude, userLocation.longitude];
      if (userMarkerRef.current) userMarkerRef.current.setLatLng(latlng);
      else userMarkerRef.current = L.marker(latlng, { icon: createPulseIcon(), zIndexOffset: 1000 }).addTo(map).bindPopup('You are here');
      if (userLocation.accuracy) {
        if (userCircleRef.current) {
          userCircleRef.current.setLatLng(latlng);
          userCircleRef.current.setRadius(userLocation.accuracy);
        } else {
          userCircleRef.current = L.circle(latlng, {
            radius: userLocation.accuracy,
            color: '#3b82f6',
            weight: 1,
            fillColor: '#3b82f6',
            fillOpacity: 0.12
          }).addTo(map);
        }
      } else if (userCircleRef.current) {
        userCircleRef.current.remove();
        userCircleRef.current = null;
      }
    } else {
      if (userMarkerRef.current) { userMarkerRef.current.remove(); userMarkerRef.current = null; }
      if (userCircleRef.current) { userCircleRef.current.remove(); userCircleRef.current = null; }
    }
  }, [userLocation]);

  // 2b. Re-center on the user when the parent asks (nonce changes)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !recenterTo || !recenterTo.latitude || !recenterTo.longitude) return;
    if (recenterTo.nonce === lastRecenterNonceRef.current) return;
    lastRecenterNonceRef.current = recenterTo.nonce;
    map.flyTo([recenterTo.latitude, recenterTo.longitude], Math.max(map.getZoom(), 13), { duration: 0.8 });
  }, [recenterTo]);

  // 3. Sync Click/Selected Location Marker
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (selectedLocation && selectedLocation.latitude && selectedLocation.longitude) {
      const latlng = [selectedLocation.latitude, selectedLocation.longitude];
      if (clickMarkerRef.current) clickMarkerRef.current.setLatLng(latlng);
      else clickMarkerRef.current = L.marker(latlng, { icon: createClickIcon() }).addTo(map).bindPopup('Selected Location');
      clickMarkerRef.current.openPopup();
      map.panTo(latlng);
    } else {
      if (clickMarkerRef.current) {
        clickMarkerRef.current.remove();
        clickMarkerRef.current = null;
      }
    }
  }, [selectedLocation]);

  // 4. Handle Selected Item Panning
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !selectedItem || !selectedItem.lat || !selectedItem.lng) return;
    map.flyTo([selectedItem.lat, selectedItem.lng], Math.max(map.getZoom(), 14), {
      duration: 1.2
    });
  }, [selectedItem]);

  // 5. Sync Map Data (Incidents, GDACS, USGS, SafePlaces, etc)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (markerClusterGroupRef.current) map.removeLayer(markerClusterGroupRef.current);

    markerClusterGroupRef.current = L.markerClusterGroup({
      chunkedLoading: true,
      maxClusterRadius: 45,
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      iconCreateFunction: function (cluster) {
        const count = cluster.getChildCount();
        let sizeClass = 'w-8 h-8';
        if (count > 10) sizeClass = 'w-10 h-10';
        if (count > 50) sizeClass = 'w-12 h-12';
        return L.divIcon({
          html: `<div class="${sizeClass} rounded-full bg-purple-600/90 border-2 border-purple-300 shadow-lg flex items-center justify-center text-white font-bold text-xs ring-4 ring-purple-500/30 backdrop-blur-sm transition-all hover:scale-110">${count}</div>`,
          className: 'custom-cluster-icon',
          iconSize: L.point(40, 40, true),
        });
      }
    });

    mapData.forEach((item) => {
      if (item.lat && item.lng) {
        const title = item.title || item.category || item.type;
        const safeId = `btn-view-${item.id || String(item.lat).replace('.', '_')}`;

        const popupContent = `
          <div style="color: #f8fafc; padding: 6px; width: 220px; font-family: system-ui, sans-serif;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 6px;">
              <span style="font-size:10px; font-weight:700; background:#9333ea25; color:#c084fc; padding: 2px 6px; border-radius:4px; text-transform:uppercase; border: 1px solid #9333ea40;">
                ${item.category || item.type || 'Incident'}
              </span>
            </div>
            <h4 style="margin: 0 0 4px 0; font-size: 13px; font-weight: 700; color: #ffffff;">
              ${title}
            </h4>
            ${item.address ? `<p style="margin: 0 0 6px 0; font-size: 11px; color: #94a3b8; line-height: 1.3;">📍 ${item.address}</p>` : ''}
            ${item.description ? `<p style="margin: 0 0 8px 0; font-size: 11px; color: #cbd5e1; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">${item.description}</p>` : ''}
            <button id="${safeId}" style="width:100%; background:#9333ea; color:white; border:none; padding:7px 12px; border-radius:8px; font-size:11px; font-weight:700; cursor:pointer; transition: background 0.2s; box-shadow: 0 4px 12px rgba(147,51,234,0.4);">
              🔍 View Full Report
            </button>
          </div>
        `;

        const marker = L.marker([item.lat, item.lng], { icon: createMapIcon(item.type, item.category) })
          .bindPopup(popupContent);

        marker.on('click', () => {
          if (onMarkerClick) {
            onMarkerClick(item);
          }
        });

        marker.on('popupopen', () => {
          setTimeout(() => {
            const btn = document.getElementById(safeId);
            if (btn && onMarkerClick) {
              btn.onclick = (e) => {
                e.stopPropagation();
                onMarkerClick(item);
              };
            }
          }, 50);
        });

        markerClusterGroupRef.current.addLayer(marker);
      }
    });

    map.addLayer(markerClusterGroupRef.current);
  }, [mapData, onMarkerClick]);

  return (
    <div className="relative w-full h-full min-h-[400px] rounded-xl overflow-hidden shadow-inner border border-white/5 bg-slate-900">
      <div ref={mapContainerRef} className="w-full h-full min-h-[400px]" style={{ zIndex: 1 }} />
      {onMapClick && (
        <div className="absolute bottom-4 left-4 bg-slate-950/80 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/10 text-[10px] text-slate-300 pointer-events-none z-[1000] font-medium">
          Click anywhere on the map to pin location
        </div>
      )}
    </div>
  );
};
export default InteractiveMap;
