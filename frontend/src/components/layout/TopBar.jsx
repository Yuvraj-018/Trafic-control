import { useLocation } from "react-router-dom";
import { useClock } from "../../hooks/useClock";
import LiveDot from "../shared/LiveDot";
import { MapPin, Bell, Settings, MoreVertical, ChevronDown } from "lucide-react";
import { useContext, useEffect, useState } from "react";
import { CityContext } from "./PageShell";
import { CITIES } from "../../lib/mockData";

function useHealthCheck() {
  const [modelReady, setModelReady] = useState(null); // null = unknown

  useEffect(() => {
    const check = async () => {
      try {
        const res = await fetch('/health');
        const data = await res.json();
        setModelReady(data.model_ready ?? false);
      } catch {
        setModelReady(false);
      }
    };
    check();
    const id = setInterval(check, 30000);
    return () => clearInterval(id);
  }, []);

  return modelReady;
}

export default function TopBar({ connected, alertCount }) {
  const location = useLocation();
  const isDashboard = location.pathname === '/dashboard';
  const time = useClock();
  const { city, setCity } = useContext(CityContext);
  const modelReady = useHealthCheck();

  return (
    <div
      className="fixed top-0 right-0 h-[var(--topbar-h)] bg-[var(--bg-base)] border-b border-[var(--bg-border)] flex items-center justify-between px-6 z-40"
      style={{ width: 'calc(100% - var(--sidebar-w))' }}
    >
      {/* Left Area */}
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-3">
          <LiveDot />
          <h1 className="font-bold text-white tracking-wide">SmartTraffic Delhi NCR</h1>
        </div>

        {isDashboard && (
          <div className="relative flex items-center gap-2 text-sm text-[var(--text-secondary)] bg-[var(--bg-card)] px-3 py-1 rounded-full border border-[var(--bg-border)] hover:border-gray-500 transition-colors">
            <MapPin size={14} />
            <select
              className="bg-transparent text-[var(--text-secondary)] outline-none cursor-pointer appearance-none pr-4"
              value={city.id}
              onChange={(e) => {
                const newCity = CITIES.find(c => c.id === e.target.value);
                if (newCity) setCity(newCity);
              }}
            >
              {CITIES.map(c => (
                <option key={c.id} value={c.id} className="bg-[var(--bg-base)]">
                  {c.name}, {c.state}
                </option>
              ))}
            </select>
            <ChevronDown size={12} className="absolute right-3 pointer-events-none" />
          </div>
        )}
      </div>

      {/* Right Area */}
      <div className="flex items-center gap-5">
        <div className="text-xs font-medium text-[var(--text-secondary)] tracking-wide">{time}</div>

        {isDashboard && connected && (
          <div className={`px-2 py-0.5 rounded-full border text-xs font-medium tracking-wide ${
            modelReady === true
              ? "bg-green-900/30 text-green-400 border-green-800/50"
              : modelReady === false
                ? "bg-amber-900/30 text-amber-400 border-amber-800/50"
                : "bg-gray-900/30 text-gray-400 border-gray-800/50"
          }`}>
            {modelReady === true ? "AI Active" : modelReady === false ? "Mock Mode" : "Checking…"}
          </div>
        )}

        <div className="w-px h-5 bg-[var(--bg-border)] mx-1"></div>

        <div className="flex items-center gap-4 text-[var(--text-secondary)]">
          <button className="relative hover:text-white transition-colors">
            <Bell size={18} />
            {alertCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-[9px] text-white flex items-center justify-center font-bold">
                {alertCount}
              </span>
            )}
          </button>
          <button className="hover:text-white transition-colors"><Settings size={18} /></button>
          <button className="hover:text-white transition-colors"><MoreVertical size={18} /></button>
        </div>
      </div>
    </div>
  );
}
