import Sidebar from "./Sidebar";
import TopBar from "./TopBar";
import FloatingChatAssistant from "../shared/FloatingChatAssistant";
import { useTrafficSocket } from "../../hooks/useTrafficSocket";
import React, { useState } from "react";
import { CITIES } from "../../lib/mockData";

export const TrafficContext = React.createContext({
  trafficData: {},
  alerts: [],
  connected: false,
  emergencyRoute: null,
  setEmergencyRoute: () => {},
});
export const CityContext = React.createContext({ city: CITIES[0], setCity: () => {} });

export default function PageShell({ children }) {
  const { trafficData, alerts, connected } = useTrafficSocket();
  const [city, setCity] = useState(CITIES[0]);
  const [emergencyRoute, setEmergencyRoute] = useState(null);

  return (
    <CityContext.Provider value={{ city, setCity }}>
      <TrafficContext.Provider value={{ trafficData, alerts, connected, emergencyRoute, setEmergencyRoute }}>
        <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)]">
          <Sidebar />
          <TopBar connected={connected} alertCount={alerts.length} />

          <main className="pt-[var(--topbar-h)] pl-[var(--sidebar-w)] min-h-screen p-6">
            {children}
          </main>
          <FloatingChatAssistant />
        </div>
      </TrafficContext.Provider>
    </CityContext.Provider>
  );
}
