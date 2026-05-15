import { useState, useContext } from "react";
import { Ambulance, RadioTower, Map } from "lucide-react";
import { TrafficContext } from "../layout/PageShell";

export default function DemoPanel() {
  const { setEmergencyRoute } = useContext(TrafficContext);
  const [emergencyActive, setEmergencyActive] = useState(false);
  const [simAlert, setSimAlert]               = useState(false);

  const handleEmergency = async () => {
    if (emergencyActive) return;
    setEmergencyActive(true);

    try {
      const res = await fetch('/api/emergency-route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ origin: 'IGI Airport T3', destination: 'Connaught Place' }),
      });
      const data = await res.json();
      // API returns preempt_signals[] — derive preempt_count for the map overlay
      setEmergencyRoute({
        ...data,
        preempt_count: (data.preempt_signals ?? []).length,
      });

      setTimeout(() => {
        setEmergencyRoute(null);
        setEmergencyActive(false);
      }, 10000);
    } catch {
      // backend unreachable — show a stub route so the map still has a polyline
      setEmergencyRoute({
        path: ['IGI Airport T3', 'Dwarka Sector 21', 'Karol Bagh', 'Connaught Place'],
        path_coords: [[28.5562, 77.0999], [28.5523, 77.0588], [28.6517, 77.1888], [28.6315, 77.2167]],
        eta_min: 22.3,
        distance_km: 22.3,
        preempt_count: 2,
      });
      setTimeout(() => {
        setEmergencyRoute(null);
        setEmergencyActive(false);
      }, 10000);
    }
  };

  const handleSimAlert = () => {
    setSimAlert(true);
    setTimeout(() => setSimAlert(false), 3000);
  };

  const handleDemoRoute = () => {
    window.location.href = '/route-ai?from=IGI+Airport+T3&to=Connaught+Place';
  };

  return (
    <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-2 items-end">
      {simAlert && (
        <div className="bg-red-900/90 border border-red-500 text-red-200 text-xs px-3 py-2 rounded shadow-lg animate-pulse">
          CRITICAL: Simulated gridlock at Connaught Place
        </div>
      )}
      {emergencyActive && (
        <div className="bg-red-600/90 border border-red-400 text-white text-xs px-3 py-2 rounded shadow-lg animate-pulse">
          🚑 Emergency route IGI → CP active — clears in 10s
        </div>
      )}

      <div className="bg-[var(--bg-card)] border border-[var(--bg-border)] rounded-xl shadow-2xl p-3 flex flex-col gap-2 w-48">
        <div className="text-[10px] font-mono text-[var(--text-muted)] text-center uppercase tracking-widest mb-1">
          Demo Controls
        </div>

        <button
          onClick={handleEmergency}
          disabled={emergencyActive}
          className="flex items-center gap-2 text-xs font-medium bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white px-3 py-2 rounded transition-colors"
        >
          <Ambulance size={14} /> Auto Emergency
        </button>

        <button
          onClick={handleSimAlert}
          disabled={simAlert}
          className="flex items-center gap-2 text-xs font-medium bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white px-3 py-2 rounded transition-colors"
        >
          <RadioTower size={14} /> Simulate Alert
        </button>

        <button
          onClick={handleDemoRoute}
          className="flex items-center gap-2 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded transition-colors"
        >
          <Map size={14} /> Show Demo Route
        </button>
      </div>
    </div>
  );
}
