import { useMemo } from "react";
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { DELHI_LOCATIONS } from "../../lib/mockData";

const LOC_MAP = Object.fromEntries(DELHI_LOCATIONS.map(l => [l.name, [l.lat, l.lng]]));

const ROUTE_STYLE = {
  "Fastest Route":    { color: "#3b82f6", weight: 3, dashArray: null      },
  "Fastest":          { color: "#3b82f6", weight: 3, dashArray: null      },
  "Economical Route": { color: "#22c55e", weight: 3, dashArray: "7 5"     },
  "Economical":       { color: "#22c55e", weight: 3, dashArray: "7 5"     },
  "AI Recommended":   { color: "#a855f7", weight: 4, dashArray: null      },
};

const makeIcon = (color) =>
  L.divIcon({
    html: `<div style="width:13px;height:13px;border-radius:50%;background:${color};border:2.5px solid #fff;box-shadow:0 0 4px rgba(0,0,0,.5)"></div>`,
    className: "",
    iconSize:   [13, 13],
    iconAnchor: [6, 6],
  });

const originIcon = makeIcon("#22c55e");
const destIcon   = makeIcon("#ef4444");

function AutoFit({ coords }) {
  const map = useMap();
  useMemo(() => {
    if (coords.length >= 2) {
      map.fitBounds(L.latLngBounds(coords), { padding: [32, 32], maxZoom: 13 });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coords.map(c => c.join(",")).join("|")]);
  return null;
}

export default function RouteMap({ routes = [], origin, destination }) {
  const originCoords = LOC_MAP[origin];
  const destCoords   = LOC_MAP[destination];

  const fitCoords = useMemo(() => {
    const pts = [];
    routes.forEach(r => {
      const path = r.path_coords ?? r.coords ?? [];
      pts.push(...path);
    });
    if (originCoords) pts.push(originCoords);
    if (destCoords)   pts.push(destCoords);
    return pts;
  }, [routes, originCoords, destCoords]);

  return (
    <div className="bg-[var(--bg-card)] border border-[var(--bg-border)] rounded-lg overflow-hidden flex flex-col h-full">
      {/* Header */}
      <div className="px-4 py-2.5 flex items-center justify-between border-b border-[var(--bg-border)] shrink-0">
        <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-widest">Route Map</span>
        <div className="flex items-center gap-4">
          {routes.map((r, i) => {
            const s = ROUTE_STYLE[r.label] ?? { color: "#6b7280" };
            return (
              <span key={i} className="flex items-center gap-1.5 text-[10px] text-[var(--text-secondary)]">
                <svg width="18" height="6">
                  <line
                    x1="0" y1="3" x2="18" y2="3"
                    stroke={s.color}
                    strokeWidth={s.weight ?? 3}
                    strokeDasharray={s.dashArray ?? ""}
                  />
                </svg>
                {r.label}
              </span>
            );
          })}
        </div>
      </div>

      {/* Map */}
      <div className="flex-1" style={{ minHeight: 260 }}>
        <MapContainer
          center={[28.5921, 77.229]}
          zoom={11}
          style={{ height: "100%", width: "100%" }}
          zoomControl
          scrollWheelZoom
        >
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>'
          />

          {routes.map((r, i) => {
            const coords = r.path_coords ?? r.coords;
            if (!coords || coords.length < 2) return null;
            const s = ROUTE_STYLE[r.label] ?? { color: "#6b7280", weight: 3 };
            return (
              <Polyline
                key={i}
                positions={coords}
                pathOptions={{
                  color:     s.color,
                  weight:    s.weight ?? 3,
                  dashArray: s.dashArray ?? undefined,
                  opacity:   0.85,
                }}
              />
            );
          })}

          {originCoords && (
            <Marker position={originCoords} icon={originIcon}>
              <Popup>
                <div className="text-sm font-semibold">{origin}</div>
                <div className="text-xs text-green-600">Origin</div>
              </Popup>
            </Marker>
          )}

          {destCoords && (
            <Marker position={destCoords} icon={destIcon}>
              <Popup>
                <div className="text-sm font-semibold">{destination}</div>
                <div className="text-xs text-red-600">Destination</div>
              </Popup>
            </Marker>
          )}

          {fitCoords.length >= 2 && <AutoFit coords={fitCoords} />}
        </MapContainer>
      </div>
    </div>
  );
}
