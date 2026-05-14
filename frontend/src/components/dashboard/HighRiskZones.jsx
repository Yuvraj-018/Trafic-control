import { useContext } from "react";
import { Info } from "lucide-react";
import { TrafficContext, CityContext } from "../layout/PageShell";
import { getMockTrafficForCity } from "../../lib/mockData";
import LevelBadge from "../shared/LevelBadge";

export default function HighRiskZones() {
  const { trafficData, connected } = useContext(TrafficContext);
  const { city } = useContext(CityContext);
  const data = (connected && Object.keys(trafficData).length > 0) ? trafficData : getMockTrafficForCity(city);

  // Get top 4 by congestion index desc
  const zones = Object.values(data)
    .sort((a, b) => b.congestion_index - a.congestion_index)
    .slice(0, 4);

  return (
    <div className="bg-[var(--bg-card)] border border-[var(--bg-border)] rounded-lg p-5">
      <div className="flex items-center gap-2 text-white font-medium mb-4">
        <Info size={18} className="text-amber-500" />
        <h2 className="uppercase tracking-wider text-sm">High-Risk Zones</h2>
      </div>

      <div className="flex flex-col gap-4">
        {zones.map((zone, i) => (
          <div key={i} className="flex items-center justify-between group">
            <div className="flex flex-col">
              <span className="font-bold text-white group-hover:text-blue-400 transition-colors">
                {zone.location}
              </span>
              <span className="text-xs text-[var(--text-secondary)]">
                Vehicle density: {Math.round(zone.congestion_index * 100)}%
              </span>
            </div>
            <LevelBadge level={zone.level} />
          </div>
        ))}
      </div>
    </div>
  );
}
