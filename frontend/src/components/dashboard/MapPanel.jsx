import { useContext, useEffect } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { TrafficContext, CityContext } from "../layout/PageShell";
import LevelBadge from "../shared/LevelBadge";
import { getMockTrafficForCity } from "../../lib/mockData";
import { levelToColor } from "../../lib/utils";

// Component to handle injecting the heatmap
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

    return () => {
      map.removeLayer(heatLayer);
    };
  }, [map, data]);

  return null;
}

// Component to update map center dynamically
function MapUpdater({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [center, zoom, map]);
  return null;
}

export default function MapPanel() {
  const { trafficData, connected } = useContext(TrafficContext);
  const { city } = useContext(CityContext);
  
  const data = (connected && Object.keys(trafficData).length > 0) ? trafficData : getMockTrafficForCity(city);

  useEffect(() => {
    if (!document.getElementById('leaflet-heat')) {
      const script = document.createElement('script');
      script.id = 'leaflet-heat';
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet.heat/0.2.0/leaflet-heat.js';
      script.async = true;
      document.body.appendChild(script);
    }
  }, []);

  const getRadius = (level) => {
    switch(level) {
      case 'Low': return 8;
      case 'Medium': return 10;
      case 'High': return 12;
      case 'Very High': return 14;
      default: return 8;
    }
  };

  return (
    <div className="relative h-full w-full rounded-lg overflow-hidden border border-[var(--bg-border)] bg-[#0d1117]">
      <div className="absolute top-4 left-4 z-[400] bg-[var(--bg-card)]/90 backdrop-blur border border-[var(--bg-border)] px-4 py-2 rounded shadow-lg pointer-events-none">
        <h3 className="font-bold text-white text-sm uppercase tracking-wider">Live Congestion Heatmap — {city.name}</h3>
      </div>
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
            radius={getRadius(point.level)}
            pathOptions={{
              fillColor: levelToColor(point.level),
              fillOpacity: 0.8,
              color: 'transparent',
              weight: 0
            }}
            className={point.level === 'Very High' ? 'animate-[ripple_2s_infinite]' : ''}
          >
            <Popup className="dark-popup">
              <div className="p-1">
                <div className="font-bold text-sm mb-2 text-gray-800">{point.location}</div>
                <div className="flex justify-between text-xs mb-1"><span>Speed:</span> <b>{point.speed_kmh} km/h</b></div>
                <div className="flex justify-between text-xs mb-2"><span>Index:</span> <b>{point.congestion_index}</b></div>
                <LevelBadge level={point.level} />
              </div>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>

      {/* Legend */}
      <div className="absolute bottom-4 left-4 z-[400] bg-[var(--bg-card)]/90 backdrop-blur border border-[var(--bg-border)] px-4 py-2 rounded-full flex gap-4 shadow-lg pointer-events-none">
        <div className="flex items-center gap-1.5 text-xs text-white font-medium">
          <span className="w-2.5 h-2.5 rounded-full bg-[#00E676]"></span> Clear
        </div>
        <div className="flex items-center gap-1.5 text-xs text-white font-medium">
          <span className="w-2.5 h-2.5 rounded-full bg-[#FFC107]"></span> Moderate
        </div>
        <div className="flex items-center gap-1.5 text-xs text-white font-medium">
          <span className="w-2.5 h-2.5 rounded-full bg-[#FF3D00]"></span> Heavy
        </div>
        <div className="flex items-center gap-1.5 text-xs text-white font-medium">
          <span className="w-2.5 h-2.5 rounded-full bg-[#D50000]"></span> Severe
        </div>
      </div>
    </div>
  );
}
