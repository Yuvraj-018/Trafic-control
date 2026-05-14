import Sidebar from "./Sidebar";
import TopBar from "./TopBar";
import { useTrafficSocket } from "../../hooks/useTrafficSocket";
import React, { useState } from "react";
import { CITIES } from "../../lib/mockData";

// Context to pass socket data down without prop drilling everything
export const TrafficContext = React.createContext({ trafficData: {}, alerts: [], connected: false });
export const CityContext = React.createContext({ city: CITIES[0], setCity: () => {} });

export default function PageShell({ children }) {
  const { trafficData, alerts, connected } = useTrafficSocket();
  const [city, setCity] = useState(CITIES[0]);

  return (
    <CityContext.Provider value={{ city, setCity }}>
      <TrafficContext.Provider value={{ trafficData, alerts, connected }}>
      <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)]">
        <Sidebar />
        <TopBar connected={connected} alertCount={alerts.length} />
        
        <main 
          className="pt-[var(--topbar-h)] pl-[var(--sidebar-w)] min-h-screen p-6"
        >
          {children}
        </main>
      </div>
    </TrafficContext.Provider>
    </CityContext.Provider>
  );
}
