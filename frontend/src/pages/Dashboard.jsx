import { Clock, Activity, AlertTriangle, Route } from "lucide-react";
import KPICard from "../components/dashboard/KPICard";
import MapPanel from "../components/dashboard/MapPanel";
import ForecastTabs from "../components/dashboard/ForecastTabs";
import HighRiskZones from "../components/dashboard/HighRiskZones";
import AlertsFeed from "../components/dashboard/AlertsFeed";

export default function Dashboard() {
  return (
    <div className="flex flex-col gap-6 min-h-[calc(100vh-var(--topbar-h)-48px)]">
      {/* KPI Row */}
      <div className="grid grid-cols-4 gap-6">
        <KPICard 
          icon={Clock} 
          title="Prediction Window" 
          value="45 min" 
          subtitle="30–60 min forecast" 
          accentColor="var(--color-low)" 
        />
        <KPICard 
          icon={Activity} 
          title="Congestion Risk" 
          value="78%" 
          subtitle="High – next 45 mins" 
          accentColor="var(--color-vhigh)" 
          trend="up"
        />
        <KPICard 
          icon={AlertTriangle} 
          title="High-Risk Zones" 
          value="3" 
          subtitle="MG Road, Civil Lines +1" 
          accentColor="var(--color-medium)" 
        />
        <KPICard 
          icon={Route} 
          title="Emergency Reroutes" 
          value="2" 
          subtitle="Priority lanes active" 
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
