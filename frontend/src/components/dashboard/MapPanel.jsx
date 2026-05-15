import { useContext, useEffect } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, Polyline, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { TrafficContext, CityContext } from "../layout/PageShell";
import LevelBadge from "../shared/LevelBadge";
import { getMockTrafficForCity } from "../../lib/mockData";
import { levelToColor } from "../../lib/utils";

function HeatmapLayer({ data }) {
  const map = useMap();

  useEffect(() => {
    if (!window.L || !window.L.heatLayer) return;

    const heatPoints = Object.values(data).map(d => [d.lat, d.lng, d.congestion_index]);

    const heatLayer = window.L.heatLayer(heatPoints, {
      radius: 25,
      blur: 15,
      maxZoom: 15,
      gradient: { 0.2: '#3fb950', 0.5: '#d29922', 0.75: '#f0883e', 1.0: '#f85149' }
    }).addTo(map);

    return () => { map.removeLayer(heatLayer); };
  }, [map, data]);

  return null;
}

function MapUpdater({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [center, zoom, map]);
  return null;
}

const RADIUS = { Low: 8, Medium: 10, High: 12, 'Very High': 14 };

export default function MapPanel() {
  const { trafficData, connected, emergencyRoute } = useContext(TrafficContext);
  const { city } = useContext(CityContext);

  const data = (connected && Object.keys(trafficData).length > 0)
    ? trafficData
    : getMockTrafficForCity(city);

  useEffect(() => {
    if (!document.getElementById('leaflet-heat')) {
      const script = document.createElement('script');
      script.id = 'leaflet-heat';
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet.heat/0.2.0/leaflet-heat.js';
      script.async = true;
      document.body.appendChild(script);
    }
  }, []);

  return (
    <div className="relative h-full w-full rounded-lg overflow-hidden border border-[var(--bg-border)] bg-[#0d1117]">
      <div className="absolute top-4 left-4 z-[400] bg-[var(--bg-card)]/90 backdrop-blur border border-[var(--bg-border)] px-4 py-2 rounded shadow-lg pointer-events-none">
        <h3 className="font-bold text-white text-sm uppercase tracking-wider">
          Live Congestion Heatmap — {city.name}
        </h3>
      </div>

      {emergencyRoute && (
        <div className="absolute top-4 right-4 z-[400] bg-red-900/90 border border-red-500 text-red-200 text-xs px-3 py-2 rounded shadow-lg">
          🚑 Emergency route active · ETA {emergencyRoute.eta_min?.toFixed(1)} min · {emergencyRoute.distance_km?.toFixed(1)} km · {emergencyRoute.preempt_count} signals preempted
        </div>
      )}

      <MapContainer
        center={city.center}
        zoom={city.zoom}
        style={{ height: '100%', width: '100%', background: '#0d1117' }}
        zoomControl={false}
      >
        <MapUpdater center={city.center} zoom={city.zoom} />
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          attribution="&copy; OpenStreetMap contributors &copy; CARTO"
        />

        <HeatmapLayer data={data} />

        {Object.values(data).map((point, idx) => (
          <CircleMarker
            key={idx}
            center={[point.lat, point.lng]}
            radius={RADIUS[point.level] ?? 8}
            pathOptions={{
              fillColor: levelToColor(point.level),
              fillOpacity: 0.8,
              color: 'transparent',
              weight: 0,
            }}
            className={point.level === 'Very High' ? 'animate-[ripple_2s_infinite]' : ''}
          >
            <Popup className="dark-popup">
              <div className="p-1">
                <div className="font-bold text-sm mb-2 text-gray-800">{point.location}</div>
                <div className="flex justify-between text-xs mb-1"><span>Speed:</span> <b>{point.speed_kmh} km/h</b></div>
                <div className="flex justify-between text-xs mb-1"><span>Index:</span> <b>{typeof point.congestion_index === 'number' ? point.congestion_index.toFixed(2) : point.congestion_index}</b></div>
                <div className="flex justify-between text-xs mb-2"><span>Confidence:</span> <b>{point.confidence ? `${Math.round(point.confidence * 100)}%` : '—'}</b></div>
                <div className="text-[10px] text-gray-500 mb-2">Predicted: 33 min ahead</div>
                <LevelBadge level={point.level} />
              </div>
            </Popup>
          </CircleMarker>
        ))}

        {/* Emergency route polyline */}
        {emergencyRoute?.path_coords?.length > 1 && (
          <Polyline
            positions={emergencyRoute.path_coords}
            pathOptions={{
              color: '#ef4444',
              weight: 5,
              opacity: 0.9,
              dashArray: '10, 6',
            }}
          />
        )}
      </MapContainer>

      {/* Legend */}
      <div className="absolute bottom-4 left-4 z-[400] bg-[var(--bg-card)]/90 backdrop-blur border border-[var(--bg-border)] px-4 py-2 rounded-full flex gap-4 shadow-lg pointer-events-none">
        <div className="flex items-center gap-1.5 text-xs text-white font-medium">
          <span className="w-2.5 h-2.5 rounded-full bg-[#22c55e]"></span> Low
        </div>
        <div className="flex items-center gap-1.5 text-xs text-white font-medium">
          <span className="w-2.5 h-2.5 rounded-full bg-[#f59e0b]"></span> Medium
        </div>
        <div className="flex items-center gap-1.5 text-xs text-white font-medium">
          <span className="w-2.5 h-2.5 rounded-full bg-[#f97316]"></span> High
        </div>
        <div className="flex items-center gap-1.5 text-xs text-white font-medium">
          <span className="w-2.5 h-2.5 rounded-full bg-[#ef4444]"></span> Very High
        </div>
      </div>
    </div>
  );
}
