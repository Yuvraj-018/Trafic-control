import { useState, useEffect, useContext } from "react";
import { TrendingUp } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { TrafficContext } from "../layout/PageShell";
import { api } from "../../lib/api";

const FOCUS_LOCATION = "Connaught Place";

function buildMockHistory(baseCI) {
  return Array.from({ length: 7 }, (_, i) => {
    const t = new Date(Date.now() - (6 - i) * 3600000 / 6);
    const noise = (Math.random() - 0.5) * 0.15;
    return {
      time: t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      value: Math.round(Math.min(1, Math.max(0, baseCI + noise)) * 100),
    };
  });
}

export default function ForecastTabs() {
  const { trafficData, connected } = useContext(TrafficContext);
  const [activeTab, setActiveTab] = useState("History");
  const [historyData, setHistoryData] = useState([]);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.getHistory(FOCUS_LOCATION, 6);
        // API returns "series"; integration prompt called it "history" — handle both
        const history = res.data?.series ?? res.data?.history ?? [];
        if (history.length > 0) {
          setHistoryData(history.map(h => ({
            // API uses "ts"; fallback to "timestamp" for forward-compat
            time: new Date(h.ts ?? h.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            value: Math.round(h.congestion_index * 100),
          })));
        } else {
          const baseCI = trafficData[FOCUS_LOCATION]?.congestion_index ?? 0.5;
          setHistoryData(buildMockHistory(baseCI));
        }
      } catch {
        const baseCI = trafficData[FOCUS_LOCATION]?.congestion_index ?? 0.5;
        setHistoryData(buildMockHistory(baseCI));
      }
    };
    load();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected]);

  // Static forecast curves (ahead of current time — always shown)
  const forecastNow = [
    { time: '-30m', value: 55 }, { time: '-15m', value: 62 },
    { time: 'Now',  value: 70 }, { time: '+15m', value: 74 }, { time: '+33m', value: 68 },
  ];
  const forecast33 = [
    { time: 'Now', value: 70 }, { time: '+11m', value: 75 },
    { time: '+22m', value: 80 }, { time: '+33m', value: 68 }, { time: '+44m', value: 55 },
  ];

  const getData = () => {
    switch (activeTab) {
      case "History": return historyData;
      case "+0 min":  return forecastNow;
      case "+33 min": return forecast33;
      default:        return historyData;
    }
  };

  return (
    <div className="bg-[var(--bg-card)] border border-[var(--bg-border)] rounded-lg p-5 mt-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 text-white font-medium">
          <TrendingUp size={18} className="text-blue-500" />
          <h2 className="uppercase tracking-wider text-sm">Congestion Forecast — {FOCUS_LOCATION}</h2>
        </div>

        <div className="flex p-1 bg-[var(--bg-base)] rounded-full border border-[var(--bg-border)]">
          {["History", "+0 min", "+33 min"].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-1 text-xs font-medium rounded-full transition-colors ${
                activeTab === tab
                  ? "bg-white text-black shadow-sm"
                  : "text-[var(--text-secondary)] hover:text-white"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="h-40 w-full mt-4">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={getData()} margin={{ top: 5, right: 0, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#f85149" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#f85149" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'var(--text-secondary)' }} />
            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'var(--text-secondary)' }} domain={[0, 100]} />
            <Tooltip
              contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--bg-border)', borderRadius: '8px' }}
              itemStyle={{ color: 'white' }}
              formatter={(v) => [`${v}%`, 'Congestion']}
            />
            <Area type="monotone" dataKey="value" stroke="#f85149" strokeWidth={2} fillOpacity={1} fill="url(#colorValue)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
