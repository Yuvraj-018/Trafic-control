import { useContext } from "react";
import { Clock, Activity, AlertTriangle, Route } from "lucide-react";
import KPICard from "../components/dashboard/KPICard";
import MapPanel from "../components/dashboard/MapPanel";
import ForecastTabs from "../components/dashboard/ForecastTabs";
import HighRiskZones from "../components/dashboard/HighRiskZones";
import AlertsFeed from "../components/dashboard/AlertsFeed";
import { TrafficContext } from "../components/layout/PageShell";
import { getMockTrafficForCity } from "../lib/mockData";
import { CITIES } from "../lib/mockData";

export default function Dashboard() {
  const { trafficData, connected } = useContext(TrafficContext);
  const data = (connected && Object.keys(trafficData).length > 0)
    ? trafficData
    : getMockTrafficForCity(CITIES[0]);

  const locations = Object.values(data);
  const criticalCount = locations.filter(l => l.level === "Very High").length;
  const avgSpeed = locations.length
    ? Math.round(locations.reduce((s, l) => s + l.speed_kmh, 0) / locations.length)
    : 0;
  const avgCI = locations.length
    ? locations.reduce((s, l) => s + l.congestion_index, 0) / locations.length
    : 0;

  // Top-2 high-risk zone names for subtitle
  const topZones = locations
    .sort((a, b) => b.congestion_index - a.congestion_index)
    .slice(0, 2)
    .map(l => l.location);
  const highRiskSubtitle = topZones.length >= 2
    ? `${topZones[0]}, ${topZones[1]}`
    : topZones[0] || "—";

  return (
    <div className="flex flex-col gap-6 min-h-[calc(100vh-var(--topbar-h)-48px)]">
      {/* KPI Row */}
      <div className="grid grid-cols-4 gap-6">
        <KPICard
          icon={Clock}
          title="Prediction Window"
          value="33 min"
          subtitle="LSTM+XGBoost forecast"
          accentColor="var(--color-low)"
        />
        <KPICard
          icon={Activity}
          title="Congestion Risk"
          value={`${Math.round(avgCI * 100)}%`}
          subtitle={connected ? "Live — next 33 mins" : "Offline estimate"}
          accentColor="var(--color-vhigh)"
          trend="up"
        />
        <KPICard
          icon={AlertTriangle}
          title="High-Risk Zones"
          value={String(criticalCount)}
          subtitle={highRiskSubtitle}
          accentColor="var(--color-medium)"
        />
        <KPICard
          icon={Route}
          title="Avg Network Speed"
          value={`${avgSpeed} km/h`}
          subtitle="Across 16 Delhi NCR nodes"
        />
      </div>

      {/* Main Content Area */}
      <div className="flex gap-6 flex-1">
        {/* Left Column - 2/3 width */}
        <div className="w-2/3 flex flex-col gap-6">
          <div className="flex-1 rounded-lg overflow-hidden relative min-h-[500px]">
            <MapPanel />
          </div>
          <ForecastTabs />
        </div>

        {/* Right Column - 1/3 width */}
        <div className="w-1/3 flex flex-col gap-6">
          <HighRiskZones />
          <AlertsFeed />
        </div>
      </div>
    </div>
  );
}
