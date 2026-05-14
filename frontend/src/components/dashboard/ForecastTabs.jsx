import { useState } from "react";
import { TrendingUp } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

const dataNow = [
  { time: '10:00', value: 40 }, { time: '10:15', value: 30 }, 
  { time: '10:30', value: 50 }, { time: '10:45', value: 65 }, { time: '11:00', value: 70 }
];
const data30 = [
  { time: '11:00', value: 70 }, { time: '11:15', value: 75 }, 
  { time: '11:30', value: 85 }, { time: '11:45', value: 80 }, { time: '12:00', value: 60 }
];
const data60 = [
  { time: '12:00', value: 60 }, { time: '12:15', value: 45 }, 
  { time: '12:30', value: 30 }, { time: '12:45', value: 35 }, { time: '13:00', value: 40 }
];

export default function ForecastTabs() {
  const [activeTab, setActiveTab] = useState("Now");

  const getData = () => {
    switch(activeTab) {
      case "Now": return dataNow;
      case "+30 min": return data30;
      case "+60 min": return data60;
      default: return dataNow;
    }
  };

  return (
    <div className="bg-[var(--bg-card)] border border-[var(--bg-border)] rounded-lg p-5 mt-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 text-white font-medium">
          <TrendingUp size={18} className="text-blue-500" />
          <h2 className="uppercase tracking-wider text-sm">Congestion Forecast</h2>
        </div>
        
        <div className="flex p-1 bg-[var(--bg-base)] rounded-full border border-[var(--bg-border)]">
          {["Now", "+30 min", "+60 min"].map((tab) => (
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
                <stop offset="5%" stopColor="#f85149" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#f85149" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'var(--text-secondary)' }} />
            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'var(--text-secondary)' }} />
            <Tooltip 
              contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--bg-border)', borderRadius: '8px' }}
              itemStyle={{ color: 'white' }}
            />
            <Area type="monotone" dataKey="value" stroke="#f85149" strokeWidth={2} fillOpacity={1} fill="url(#colorValue)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
