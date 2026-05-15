import { useContext, useMemo } from "react";
import { CreditCard, Sparkles, RefreshCcw, Car, ParkingSquare } from "lucide-react";
import RouteCard from "./RouteCard";
import { DELHI_LOCATIONS } from "../../lib/mockData";
import { TrafficContext } from "../layout/PageShell";

const LOCATION_NAMES = DELHI_LOCATIONS.map(l => l.name);

const PARKING_ALTERNATIVES = {
  "Connaught Place":  "Palika Bazaar underground (0.4 km, ₹40/hr)",
  "Karol Bagh":       "Ajmal Khan Road parking (0.3 km, ₹30/hr)",
  "India Gate":       "Rajpath parking complex (0.6 km, free)",
  "Lajpat Nagar":     "Central Market parking (0.2 km, ₹20/hr)",
  "Sector 18 Noida":  "Sector 18 multilevel (0.1 km, ₹30/hr)",
  "MG Road Gurgaon":  "Sahara Mall parking (0.3 km, ₹50/hr)",
};

function syncAgo(syncedAt) {
  if (!syncedAt) return null;
  const diff = Math.round((Date.now() - syncedAt.getTime()) / 1000);
  if (diff < 60)  return `${diff}s ago`;
  return `${Math.floor(diff / 60)} min ago`;
}

export default function RouteComparison({
  origin, destination, routes, loading, syncedAt,
  onOriginChange, onDestinationChange, onCompare,
}) {
  const { trafficData } = useContext(TrafficContext);

  const originData = trafficData[origin];
  const destData   = trafficData[destination];

  const carpoolMsg = (originData?.congestion_index ?? 0) > 0.6
    ? `Carpool available from ${origin} — 3 slots open. Saves ₹${Math.round((routes[0]?.toll_inr ?? 85) / 3)} toll per person.`
    : null;

  const parkingMsg = destData?.level === "Very High" && PARKING_ALTERNATIVES[destination]
    ? `Parking congestion near ${destination} — Divert to ${PARKING_ALTERNATIVES[destination]}`
    : null;

  // Dynamically calculate AI savings vs fastest
  const footerSavings = useMemo(() => {
    const fastest = routes.find(r => r.label === "Fastest Route" || r.label === "Fastest");
    const ai      = routes.find(r => r.label === "AI Recommended");
    if (!fastest || !ai) return "AI route saves ₹45 vs fastest, 6 min vs economical";
    const tollSaved = (fastest.toll_inr ?? 0) - (ai.toll_inr ?? 0);
    const minSaved  = Math.round((fastest.eta_min ?? 0) - (ai.eta_min ?? 0));
    const eco       = routes.find(r => r.label === "Economical Route" || r.label === "Economical");
    const ecoMin    = eco ? Math.round((ai.eta_min ?? 0) - (eco.eta_min ?? 0)) : null;
    return `AI route saves ₹${tollSaved} vs fastest${ecoMin !== null ? `, ${Math.abs(ecoMin)} min ${ecoMin > 0 ? "more than" : "less than"} economical` : ""}`;
  }, [routes]);

  return (
    <div className="bg-[var(--bg-card)] border border-[var(--bg-border)] rounded-xl p-5 flex flex-col gap-4">

      {/* ── Header row ── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <RefreshCcw size={15} className="text-[var(--text-muted)]" />
          <h2 className="font-mono text-xs tracking-widest text-[var(--text-secondary)] font-bold uppercase">
            Smart Route Comparison — NHAI Toll Intelligence
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {/* Origin */}
          <div className="flex items-center gap-1.5 text-sm bg-[var(--bg-base)] border border-[var(--bg-border)] px-3 py-1.5 rounded-lg text-white">
            <span className="text-[10px] text-[var(--text-muted)] font-mono">O</span>
            <select
              className="bg-transparent outline-none cursor-pointer text-sm"
              value={origin}
              onChange={e => onOriginChange(e.target.value)}
            >
              {LOCATION_NAMES.map(n => <option key={n} value={n} className="bg-[var(--bg-base)]">{n}</option>)}
            </select>
          </div>

          <span className="text-[var(--text-muted)] text-sm">→</span>

          {/* Destination */}
          <div className="flex items-center gap-1.5 text-sm bg-[var(--bg-base)] border border-[var(--bg-border)] px-3 py-1.5 rounded-lg text-white">
            <span className="text-[10px] text-[var(--text-muted)] font-mono">D</span>
            <select
              className="bg-transparent outline-none cursor-pointer text-sm"
              value={destination}
              onChange={e => onDestinationChange(e.target.value)}
            >
              {LOCATION_NAMES.map(n => <option key={n} value={n} className="bg-[var(--bg-base)]">{n}</option>)}
            </select>
          </div>

          {/* Vehicle */}
          <div className="text-sm bg-[var(--bg-base)] border border-[var(--bg-border)] px-3 py-1.5 rounded-lg text-white">
            <select className="bg-transparent outline-none cursor-pointer">
              <option>Car</option>
              <option>Truck</option>
            </select>
          </div>

          <button
            onClick={onCompare}
            disabled={loading}
            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium px-4 py-1.5 rounded-lg transition-colors"
          >
            {loading ? "Comparing…" : "Compare"}
          </button>
        </div>
      </div>

      {/* ── Innovation callouts ── */}
      {(carpoolMsg || parkingMsg) && (
        <div className="flex flex-col gap-2">
          {carpoolMsg && (
            <div className="flex items-center gap-2 text-xs bg-blue-900/20 border border-blue-800/40 text-blue-300 rounded-lg px-3 py-2">
              <Car size={14} className="shrink-0" /> {carpoolMsg}
            </div>
          )}
          {parkingMsg && (
            <div className="flex items-center gap-2 text-xs bg-amber-900/20 border border-amber-800/40 text-amber-300 rounded-lg px-3 py-2">
              <ParkingSquare size={14} className="shrink-0" /> {parkingMsg}
            </div>
          )}
        </div>
      )}

      {/* ── Route cards ── */}
      <div className="grid grid-cols-3 gap-4">
        {routes.map((route, i) => (
          <RouteCard
            key={`${route.label}-${i}`}
            option={route}
            isAI={route.label === "AI Recommended"}
            delayClass={i === 0 ? "" : i === 1 ? "[animation-delay:80ms]" : "[animation-delay:160ms]"}
          />
        ))}
      </div>

      {/* ── Footer ── */}
      <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] pt-1 border-t border-[var(--bg-border)]">
        <div className="flex items-center gap-1.5">
          <CreditCard size={13} /> FASTag auto-deduct enabled
        </div>
        <span>·</span>
        <div className="flex items-center gap-1.5 text-blue-400">
          <Sparkles size={13} /> {footerSavings}
        </div>
        <span>·</span>
        <div className="flex items-center gap-1.5 ml-auto">
          <RefreshCcw size={13} />
          {syncedAt ? `NHAI data last synced ${syncAgo(syncedAt)}` : "NHAI Toll Integration v1.0"}
        </div>
      </div>
    </div>
  );
}
