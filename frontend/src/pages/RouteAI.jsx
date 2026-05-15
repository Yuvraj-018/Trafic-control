import { useState, useEffect, useRef } from "react";
import RouteComparison    from "../components/route-ai/RouteComparison";
import RouteMap           from "../components/route-ai/RouteMap";
import SignalOptimization from "../components/route-ai/SignalOptimization";
import { MOCK_ROUTES }    from "../lib/mockData";
import { api }            from "../lib/api";

const qs = new URLSearchParams(window.location.search);

const LABEL_MAP = {
  Fastest:          "Fastest Route",
  Economical:       "Economical Route",
  "AI Recommended": "AI Recommended",
};

const normalizeRoute = (r) => ({
  ...r,
  label:       LABEL_MAP[r.label] ?? r.label,
  route_name:  r.route_name ?? r.description ?? r.label,
  fuel_litres: r.fuel_litres ?? null,
  co2_kg:      r.co2_kg     ?? null,
  why_ai:      r.why_ai     ?? r.description ?? null,
});

export default function RouteAI() {
  const [origin,      setOrigin]      = useState(qs.get("from") || "IGI Airport T3");
  const [destination, setDestination] = useState(qs.get("to")   || "Connaught Place");
  const [routes,      setRoutes]      = useState(MOCK_ROUTES);
  const [loading,     setLoading]     = useState(false);
  const [syncedAt,    setSyncedAt]    = useState(null);
  const mounted = useRef(false);

  const handleCompare = async (orig = origin, dest = destination) => {
    setLoading(true);
    try {
      const res = await api.getRoutes(orig, dest);
      if (res.data?.options?.length) {
        setRoutes(res.data.options.map(normalizeRoute));
        setSyncedAt(new Date());
      }
    } catch {
      // backend unreachable — keep current routes
    } finally {
      setLoading(false);
    }
  };

  // Auto-compare when query params set (demo mode)
  useEffect(() => {
    if (qs.get("from") && qs.get("to")) handleCompare();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-compare when origin or destination changes (after first mount)
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return; }
    handleCompare(origin, destination);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [origin, destination]);

  return (
    <div className="flex flex-col gap-5 max-w-[1400px] mx-auto pb-8">

      {/* ── Route Comparison (full width) ── */}
      <RouteComparison
        origin={origin}
        destination={destination}
        routes={routes}
        loading={loading}
        syncedAt={syncedAt}
        onOriginChange={setOrigin}
        onDestinationChange={setDestination}
        onCompare={() => handleCompare(origin, destination)}
      />

      {/* ── Bottom: Signal Optimization (left) + Route Map (right) ── */}
      <div className="flex gap-5" style={{ height: 340 }}>
        <div className="flex-1 min-h-0">
          <SignalOptimization />
        </div>
        <div className="flex-1 min-h-0">
          <RouteMap
            routes={routes}
            origin={origin}
            destination={destination}
          />
        </div>
      </div>

    </div>
  );
}
