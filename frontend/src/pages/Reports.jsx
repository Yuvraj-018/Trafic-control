import { useContext, useEffect, useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie, Legend,
} from "recharts";
import {
  FileText, Activity, AlertTriangle, MapPin, TrendingUp, Database, Clock,
  Brain, Target, BarChart2,
} from "lucide-react";
import { TrafficContext } from "../components/layout/PageShell";
import { api } from "../lib/api";

const LEVEL_COLOR = {
  Low:         "#22c55e",
  Medium:      "#f59e0b",
  High:        "#f97316",
  "Very High": "#ef4444",
};

function StatCard({ label, value, icon: Icon, colorClass }) {
  return (
    <div className="bg-[var(--bg-card)] border border-[var(--bg-border)] rounded-lg p-4 flex items-center gap-4">
      <div className={`p-2.5 rounded-lg border ${colorClass}`}>
        <Icon size={18} />
      </div>
      <div>
        <div className="text-2xl font-bold text-white font-mono leading-none">{value}</div>
        <div className="text-xs text-[var(--text-muted)] mt-1">{label}</div>
      </div>
    </div>
  );
}

function timeAgo(ts) {
  if (!ts) return "";
  const diff = (Date.now() - new Date(ts).getTime()) / 1000;
  if (diff < 60)  return `${Math.floor(diff)}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

export default function Reports() {
  const { trafficData, alerts } = useContext(TrafficContext);
  const [dbStats,      setDbStats]      = useState(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [mlMetrics,    setMlMetrics]    = useState(null);

  useEffect(() => {
    api.getStats()
      .then(r => setDbStats(r.data))
      .catch(() => setDbStats(null))
      .finally(() => setLoadingStats(false));

    api.getMLMetrics()
      .then(r => setMlMetrics(r.data))
      .catch(() => setMlMetrics(null));
  }, []);

  const locations = Object.values(trafficData);
  const total     = locations.length;
  const avgCI     = total ? locations.reduce((s, l) => s + l.congestion_index, 0) / total : 0;
  const critical  = locations.filter(l => (l.level_int ?? 0) >= 2).length;
  const avgSpeed  = total ? Math.round(locations.reduce((s, l) => s + (l.speed_kmh ?? 0), 0) / total) : 0;

  // Use WebSocket alerts if available; otherwise derive Very High zones from live trafficData
  const activeAlerts = alerts.length > 0
    ? alerts
    : locations
        .filter(l => (l.level_int ?? 0) >= 3)
        .map(l => ({
          location: l.location,
          level:    l.level,
          message:  `Very High congestion at ${l.location} — CI ${(l.congestion_index * 100).toFixed(0)}%, avg speed ${l.speed_kmh} km/h.`,
          ts:       l.ts,
        }));

  const barData = [...locations]
    .sort((a, b) => b.congestion_index - a.congestion_index)
    .map(l => ({
      name:  l.location.replace(" Route", "").replace(" Gurgaon", "").replace(" Noida", ""),
      ci:    +(l.congestion_index * 100).toFixed(1),
      color: l.color ?? "#6b7280",
    }));

  const levelCounts = { Low: 0, Medium: 0, High: 0, "Very High": 0 };
  locations.forEach(l => { if (l.level in levelCounts) levelCounts[l.level]++; });
  const pieData = Object.entries(levelCounts)
    .filter(([, v]) => v > 0)
    .map(([name, value]) => ({ name, value, color: LEVEL_COLOR[name] }));

  return (
    <div className="flex flex-col gap-6 max-w-[1400px] mx-auto pb-8">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-[var(--bg-border)] pb-4">
        <FileText size={18} className="text-blue-400" />
        <h1 className="font-mono text-sm tracking-widest text-white font-bold uppercase">
          Traffic Analytics — Delhi NCR
        </h1>
        <span className="ml-auto text-xs font-mono text-[var(--text-muted)] flex items-center gap-1.5">
          <Clock size={12} />
          Live · updates every 30s
        </span>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="Monitored Locations"
          value={total || "—"}
          icon={MapPin}
          colorClass="text-blue-400 bg-blue-900/20 border-blue-800/40"
        />
        <StatCard
          label="Avg Congestion Index"
          value={total ? `${(avgCI * 100).toFixed(1)}%` : "—"}
          icon={Activity}
          colorClass={
            avgCI > 0.7
              ? "text-red-400 bg-red-900/20 border-red-800/40"
              : avgCI > 0.5
              ? "text-orange-400 bg-orange-900/20 border-orange-800/40"
              : "text-green-400 bg-green-900/20 border-green-800/40"
          }
        />
        <StatCard
          label="Critical Zones (High+)"
          value={total ? critical : "—"}
          icon={AlertTriangle}
          colorClass={
            critical > 5
              ? "text-red-400 bg-red-900/20 border-red-800/40"
              : "text-orange-400 bg-orange-900/20 border-orange-800/40"
          }
        />
        <StatCard
          label="Avg Speed"
          value={total ? `${avgSpeed} km/h` : "—"}
          icon={TrendingUp}
          colorClass="text-blue-400 bg-blue-900/20 border-blue-800/40"
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-3 gap-5">
        {/* Bar — congestion by location */}
        <div className="col-span-2 bg-[var(--bg-card)] border border-[var(--bg-border)] rounded-lg p-5">
          <div className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-widest mb-4">
            Congestion Index by Location (live)
          </div>
          {barData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={barData} margin={{ top: 0, right: 0, left: -24, bottom: 64 }}>
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#6b7280", fontSize: 9 }}
                  angle={-45}
                  textAnchor="end"
                  interval={0}
                />
                <YAxis tick={{ fill: "#6b7280", fontSize: 9 }} domain={[0, 100]} unit="%" />
                <Tooltip
                  contentStyle={{ background: "#1a1d23", border: "1px solid #2d3748", borderRadius: 6, fontSize: 12 }}
                  labelStyle={{ color: "#e2e8f0" }}
                  formatter={(v) => [`${v}%`, "Congestion"]}
                />
                <Bar dataKey="ci" radius={[3, 3, 0, 0]}>
                  {barData.map((d, i) => <Cell key={i} fill={d.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center text-sm text-[var(--text-muted)]">
              Waiting for first broadcast cycle…
            </div>
          )}
        </div>

        {/* Pie — level distribution */}
        <div className="bg-[var(--bg-card)] border border-[var(--bg-border)] rounded-lg p-5">
          <div className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-widest mb-4">
            Level Distribution
          </div>
          {pieData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%" cy="50%"
                    outerRadius={65}
                    dataKey="value"
                    labelLine={false}
                  >
                    {pieData.map((d, i) => <Cell key={i} fill={d.color} />)}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: "#1a1d23", border: "1px solid #2d3748", borderRadius: 6, fontSize: 12 }}
                    formatter={(v, name) => [v, name]}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="mt-3 flex flex-col gap-1.5">
                {Object.entries(levelCounts).map(([name, count]) => (
                  <div key={name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                      <span className="w-2.5 h-2.5 rounded-sm" style={{ background: LEVEL_COLOR[name] }} />
                      {name}
                    </span>
                    <span className="font-mono text-white">{count}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="h-[160px] flex items-center justify-center text-sm text-[var(--text-muted)]">
              No data yet
            </div>
          )}
        </div>
      </div>

      {/* DB Stats + Alerts row */}
      <div className="grid grid-cols-2 gap-5">
        {/* DB historical stats */}
        <div className="bg-[var(--bg-card)] border border-[var(--bg-border)] rounded-lg p-5">
          <div className="flex items-center gap-2 mb-4">
            <Database size={15} className="text-blue-400" />
            <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-widest">
              Historical Database Stats
            </span>
          </div>

          {loadingStats ? (
            <div className="text-sm text-[var(--text-muted)] animate-pulse">Loading…</div>
          ) : dbStats?.total_predictions > 0 ? (
            <div className="flex flex-col gap-3">
              <div className="flex justify-between text-sm border-b border-[var(--bg-border)] pb-2">
                <span className="text-[var(--text-secondary)]">Total predictions stored</span>
                <span className="font-mono text-white">{dbStats.total_predictions.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[var(--text-secondary)]">Very High congestion rate</span>
                <span className="font-mono text-red-400">{dbStats.very_high_pct}%</span>
              </div>
              {dbStats.worst_locations?.length > 0 && (
                <div className="mt-1">
                  <div className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-2">
                    Worst locations (historical avg)
                  </div>
                  {dbStats.worst_locations.map((loc, i) => (
                    <div key={i} className="flex justify-between text-xs py-1 border-b border-[var(--bg-border)]/50 last:border-0">
                      <span className="text-[var(--text-secondary)]">{loc.location}</span>
                      <span className="font-mono text-orange-400">{(loc.avg_ci * 100).toFixed(1)}%</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2 text-sm text-amber-400">
                <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                Collecting data…
              </div>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                The system stores one prediction per location every 30 seconds.
                Historical stats will appear here after the first few broadcast cycles complete.
              </p>
              <div className="mt-1 bg-[var(--bg-base)] border border-[var(--bg-border)] rounded p-3 text-xs text-[var(--text-secondary)]">
                <div className="font-medium text-white mb-1">Live snapshot (not yet in DB)</div>
                {locations.slice(0, 5).map((l, i) => (
                  <div key={i} className="flex justify-between py-0.5">
                    <span>{l.location}</span>
                    <span style={{ color: l.color }}>{l.level}</span>
                  </div>
                ))}
                {locations.length > 5 && (
                  <div className="text-[var(--text-muted)] mt-1">+{locations.length - 5} more</div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Recent alerts */}
        <div className="bg-[var(--bg-card)] border border-[var(--bg-border)] rounded-lg p-5">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle size={15} className="text-red-400" />
            <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-widest">
              Recent Traffic Alerts
            </span>
            {activeAlerts.length > 0 && (
              <span className="ml-auto text-[10px] bg-red-900/30 text-red-400 border border-red-800/40 rounded-full px-2 py-0.5">
                {activeAlerts.length} active
              </span>
            )}
          </div>

          {activeAlerts.length === 0 ? (
            <div className="flex items-center gap-2 text-sm text-green-400">
              <div className="w-2 h-2 rounded-full bg-green-500" />
              No active alerts — all zones normal
            </div>
          ) : (
            <div className="flex flex-col gap-2 overflow-y-auto" style={{ maxHeight: 260 }}>
              {activeAlerts.slice(0, 10).map((a, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 text-xs pl-3 py-2 rounded border-l-2"
                  style={{ borderColor: LEVEL_COLOR[a.level] ?? "#ef4444" }}
                >
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-white truncate">{a.location}</div>
                    <div className="text-[var(--text-muted)] mt-0.5 truncate">
                      {a.message ?? `${a.level} congestion detected`}
                    </div>
                  </div>
                  <div className="text-[var(--text-muted)] shrink-0 font-mono">
                    {timeAgo(a.ts ?? a.created_at)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── ML Model Performance ── */}
      <div className="bg-[var(--bg-card)] border border-[var(--bg-border)] rounded-lg p-5">
        <div className="flex items-center gap-2 mb-5">
          <Brain size={15} className="text-purple-400" />
          <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-widest">
            ML Model Performance — LSTM + XGBoost Hybrid (33-min Ahead)
          </span>
          {mlMetrics && (
            <span className="ml-auto text-[10px] bg-green-900/30 text-green-400 border border-green-800/40 rounded-full px-2 py-0.5">
              eval_metrics_33min.json
            </span>
          )}
        </div>

        {mlMetrics ? (
          <div className="flex flex-col gap-6">
            <div className="grid grid-cols-4 gap-4">
              {[
                { label: "Accuracy",     value: `${(mlMetrics.accuracy * 100).toFixed(2)}%`,           icon: Target,    color: "text-green-400 bg-green-900/20 border-green-800/40"    },
                { label: "F1 Macro",     value: mlMetrics.f1_macro?.toFixed(4)    ?? "—",              icon: BarChart2, color: "text-blue-400 bg-blue-900/20 border-blue-800/40"      },
                { label: "AUC-ROC",      value: mlMetrics.auc_roc?.toFixed(4)     ?? "—",              icon: Activity,  color: "text-purple-400 bg-purple-900/20 border-purple-800/40" },
                { label: "Test Samples", value: `${mlMetrics.test_set_size?.toLocaleString() ?? "—"}`, icon: Database,  color: "text-amber-400 bg-amber-900/20 border-amber-800/40"    },
              ].map(({ label, value, icon: Icon, color }) => (
                <div key={label} className="bg-[var(--bg-base)] border border-[var(--bg-border)] rounded-lg p-3 flex items-center gap-3">
                  <div className={`p-2 rounded-lg border ${color}`}><Icon size={15} /></div>
                  <div>
                    <div className="text-lg font-bold text-white font-mono leading-none">{value}</div>
                    <div className="text-[10px] text-[var(--text-muted)] mt-0.5">{label}</div>
                  </div>
                </div>
              ))}
            </div>

            {mlMetrics.per_class_f1 && (
              <div>
                <div className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-3">Per-class F1 Score</div>
                <div className="grid grid-cols-4 gap-4">
                  {Object.entries(mlMetrics.per_class_f1).map(([cls, score]) => (
                    <div key={cls} className="flex flex-col gap-1.5">
                      <div className="flex justify-between text-xs">
                        <span style={{ color: LEVEL_COLOR[cls] ?? "#6b7280" }}>{cls}</span>
                        <span className="font-mono text-white">{(score * 100).toFixed(1)}%</span>
                      </div>
                      <div className="bg-[var(--bg-base)] rounded-full h-2 overflow-hidden">
                        <div className="h-full rounded-full"
                          style={{ width: `${score * 100}%`, background: LEVEL_COLOR[cls] ?? "#6b7280" }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-5">
              {[
                { file: "feature_importance.png", label: "Feature Importance" },
                { file: "confusion_matrix.png",   label: "Confusion Matrix"   },
              ].map(({ file, label }) => (
                <div key={file}>
                  <div className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-2">{label}</div>
                  <img src={`/api/ml-artifact/${file}`} alt={label}
                    className="w-full rounded-lg border border-[var(--bg-border)] bg-white"
                    onError={e => { e.currentTarget.style.display = "none"; e.currentTarget.nextElementSibling.style.display = "flex"; }}
                  />
                  <div style={{ display:"none" }}
                    className="h-28 items-center justify-center text-xs text-[var(--text-muted)] border border-[var(--bg-border)] rounded-lg">
                    Restart backend to load image
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="text-sm text-[var(--text-muted)]">
            Start the backend to load ML metrics from <code className="text-blue-400 text-xs">eval_metrics_33min.json</code>.
          </div>
        )}
      </div>
    </div>
  );
}
