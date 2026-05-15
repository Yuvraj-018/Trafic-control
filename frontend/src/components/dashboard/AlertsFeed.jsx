import { useContext } from "react";
import { Bell, TriangleAlert } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { TrafficContext } from "../layout/PageShell";

const MOCK_ALERTS = [
  { id: '1', type: 'critical', location: 'DND Flyway',       message: 'Very High congestion detected. Rerouting traffic.', confidence: 0.95, ts: new Date().toISOString() },
  { id: '2', type: 'warning',  location: 'Connaught Place',  message: 'Traffic building up. Expect delays of 15m.',        confidence: 0.88, ts: new Date(Date.now() - 300000).toISOString() },
];

function timeAgo(tsStr) {
  const diff = Math.floor((Date.now() - new Date(tsStr).getTime()) / 1000);
  if (diff < 60)  return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

const BORDER_COLOR = { critical: "#ef4444", warning: "#f97316", info: "#3b82f6" };
const BG_CLASS     = { critical: "bg-red-900/10",  warning: "bg-amber-900/10",  info: "bg-blue-900/10"  };
const TEXT_CLASS   = { critical: "text-red-400",   warning: "text-amber-400",   info: "text-blue-400"   };

export default function AlertsFeed() {
  const { alerts, connected } = useContext(TrafficContext);

  // Backend sends { type, location, message, ts }; normalize id for key
  const raw = (connected && alerts.length > 0) ? alerts.slice(0, 5) : MOCK_ALERTS;
  const displayAlerts = raw.map((a, i) => ({
    ...a,
    id: a.id ?? `${i}-${a.ts ?? i}`,
    ts: a.ts ?? a.created_at ?? new Date().toISOString(),
  }));

  return (
    <div className="bg-[var(--bg-card)] border border-[var(--bg-border)] rounded-lg p-5 flex-1 flex flex-col min-h-[300px]">
      <div className="flex items-center gap-2 text-white font-medium mb-4">
        <Bell size={18} className="text-red-500" />
        <h2 className="uppercase tracking-wider text-sm">Live Alerts</h2>
      </div>

      <div className="flex flex-col gap-3 overflow-hidden">
        <AnimatePresence>
          {displayAlerts.map((alert) => (
            <motion.div
              key={alert.id}
              initial={{ x: 30, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`p-3 rounded border-l-4 flex gap-3 ${BG_CLASS[alert.type] ?? 'bg-gray-900/10'}`}
              style={{ borderLeftColor: BORDER_COLOR[alert.type] ?? '#94a3b8' }}
            >
              <TriangleAlert size={16} className={`mt-0.5 shrink-0 ${TEXT_CLASS[alert.type] ?? 'text-gray-400'}`} />
              <div className="flex flex-col gap-1 min-w-0">
                <span className="font-bold text-white text-sm leading-tight">
                  {alert.location}
                </span>
                <span className={`text-xs leading-snug ${TEXT_CLASS[alert.type] ?? 'text-gray-300'}`}>
                  {alert.message}
                </span>
                <div className="flex items-center gap-2 text-[10px] text-[var(--text-secondary)] font-mono mt-0.5">
                  <span>{timeAgo(alert.ts)}</span>
                  {alert.confidence && (
                    <>
                      <span>·</span>
                      <span>AI CONF: {Math.round(alert.confidence * 100)}%</span>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
