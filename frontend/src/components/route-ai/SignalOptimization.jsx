import { ShieldAlert, Lightbulb } from "lucide-react";
import { useState } from "react";
import { cn } from "../../lib/utils";
import { api } from "../../lib/api";

const DEFAULT_LOCATION = "DND Flyway";
const DEFAULT_FLOWS = [520, 310, 190, 140];

const FALLBACK_DATA = [
  { name: "DND Flyway",         delta: "+13s", mode: "AI adjusted",   type: "success" },
  { name: "Connaught Place",    delta: "-6s",  mode: "Surge predicted", type: "error"   },
  { name: "Karol Bagh",         delta: "Dynamic", mode: "Adaptive mode", type: "info"  },
];

export default function SignalOptimization() {
  const [loading, setLoading]   = useState(false);
  const [items, setItems]       = useState(FALLBACK_DATA);
  const [cycleInfo, setCycleInfo] = useState(null);

  const handleOptimize = async () => {
    setLoading(true);
    try {
      const res = await api.signalOptimize(DEFAULT_LOCATION, DEFAULT_FLOWS);
      const d = res.data;
      if (d) {
        // actual response: { after: { cycle_length_s, phases: [{direction, flow, green_s}] }, queue_reduction_pct }
        const cycle = d.after?.cycle_length_s ?? d.optimal_cycle ?? '—';
        setCycleInfo(`${DEFAULT_LOCATION}: optimal cycle ${cycle}s · queue −${d.queue_reduction_pct}%`);
        const phases = d.after?.phases ?? [];
        if (phases.length) {
          setItems(phases.slice(0, 3).map((p, i) => ({
            name:  `${DEFAULT_LOCATION} — ${p.direction ?? `Phase ${i + 1}`}`,
            delta: `${p.green_s != null ? p.green_s.toFixed(0) : '—'}s`,
            mode:  "Webster optimal",
            type:  i === 0 ? "success" : i === 1 ? "info" : "success",
          })));
        }
      }
    } catch {
      // backend unreachable — keep fallback
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[var(--bg-card)] border border-[var(--bg-border)] rounded-lg p-5 flex flex-col h-full">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2 text-white font-medium">
          <ShieldAlert size={18} className="text-blue-500" />
          <h2 className="uppercase tracking-wider text-sm font-mono">Signal Optimization</h2>
        </div>
        <button
          onClick={handleOptimize}
          disabled={loading}
          className="text-xs bg-[var(--bg-border)] hover:bg-gray-700 text-white px-3 py-1 rounded transition-colors disabled:opacity-50"
        >
          {loading ? "Optimizing…" : "Optimize Now"}
        </button>
      </div>

      <div className="flex flex-col gap-3 flex-1">
        {items.map((item, i) => (
          <div key={i} className="flex items-center justify-between bg-[var(--bg-base)] p-3 rounded border border-[var(--bg-border)]">
            <span className="font-bold text-sm text-white">{item.name}</span>
            <div className={cn(
              "text-xs font-medium px-2 py-1 rounded-full border flex items-center gap-1.5",
              item.type === 'success' && "bg-green-900/30 text-green-400 border-green-800/50",
              item.type === 'error'   && "bg-red-900/30 text-red-400 border-red-800/50",
              item.type === 'info'    && "bg-blue-900/30 text-blue-400 border-blue-800/50"
            )}>
              <span className="font-mono">{item.delta}</span>
              <span>{item.mode}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 pt-4 border-t border-[var(--bg-border)] flex items-start gap-3 text-xs text-blue-200/70">
        <Lightbulb size={16} className="text-amber-400 shrink-0 mt-0.5" />
        <p>{cycleInfo || "Dynamic signal timing reduced avg wait by 18% today across Delhi NCR intersections."}</p>
      </div>
    </div>
  );
}
