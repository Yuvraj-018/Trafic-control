import { CreditCard, Sparkles, RefreshCcw } from "lucide-react";
import RouteCard from "./RouteCard";
import { MOCK_ROUTES, CITIES } from "../../lib/mockData";
import { useContext } from "react";
import { CityContext } from "../layout/PageShell";

export default function RouteComparison() {
  const { city } = useContext(CityContext);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between border-b border-[var(--bg-border)] pb-4">
        <h2 className="font-mono text-sm tracking-widest text-[var(--text-secondary)] font-bold">
          SMART ROUTE COMPARISON — NHAI TOLL INTELLIGENCE
        </h2>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-sm bg-[var(--bg-card)] border border-[var(--bg-border)] px-3 py-1.5 rounded text-white">
            <span className="text-[var(--text-muted)]">O</span>
            <select className="bg-transparent outline-none cursor-pointer">
              <option>{city.name}</option>
              {CITIES.filter(c => c.id !== city.id).map(c => (
                <option key={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <span className="text-[var(--text-muted)]">→</span>
          <div className="flex items-center gap-2 text-sm bg-[var(--bg-card)] border border-[var(--bg-border)] px-3 py-1.5 rounded text-white">
            <span className="text-[var(--text-muted)]">D</span>
            <select className="bg-transparent outline-none cursor-pointer">
              <option>Mathura</option>
              <option>Agra</option>
              <option>Meerut</option>
            </select>
          </div>
          <div className="flex items-center gap-2 text-sm bg-[var(--bg-card)] border border-[var(--bg-border)] px-3 py-1.5 rounded text-white">
            <select className="bg-transparent outline-none cursor-pointer">
              <option>Car</option>
              <option>Truck</option>
            </select>
          </div>
          <button className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-1.5 rounded transition-colors">
            Compare
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {MOCK_ROUTES.map((route, i) => (
          <RouteCard 
            key={i} 
            option={route} 
            isAI={route.label === "AI Recommended"} 
            delayClass={i === 0 ? "delay-0" : i === 1 ? "delay-[80ms]" : "delay-[160ms]"}
          />
        ))}
      </div>

      <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] justify-center py-4">
        <div className="flex items-center gap-1.5">
          <CreditCard size={14} /> FASTag auto-deduct enabled
        </div>
        <span>·</span>
        <div className="flex items-center gap-1.5 text-blue-400">
          <Sparkles size={14} /> AI route saves ₹75 vs fastest, 10 min vs economical
        </div>
        <span>·</span>
        <div className="flex items-center gap-1.5">
          <RefreshCcw size={14} /> NHAI data last synced 3 min ago
        </div>
      </div>
    </div>
  );
}
