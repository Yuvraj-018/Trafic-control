import { Clock, Droplet, Sparkles, Leaf } from "lucide-react";
import { cn } from "../../lib/utils";
import TrafficBar from "../shared/TrafficBar";

export default function RouteCard({ option, isAI, delayClass = "" }) {
  return (
    <div 
      className={cn(
        "bg-[var(--bg-card)] border rounded-lg p-5 flex flex-col transition-all duration-300 opacity-0 animate-[fade-in-up_0.5s_ease-out_forwards]",
        isAI ? "border-[var(--color-ai)] shadow-[0_0_15px_rgba(88,166,255,0.15)] relative" : "border-[var(--bg-border)]",
        delayClass
      )}
    >
      {/* Label Pill */}
      <div className="flex items-center gap-2 mb-3">
        <span className={cn(
          "text-[10px] font-bold px-2 py-1 rounded uppercase tracking-wider",
          isAI ? "bg-[var(--color-ai)]/20 text-[var(--color-ai)]" : "bg-gray-800 text-gray-400"
        )}>
          {option.label}
        </span>
        {isAI && <Sparkles size={14} className="text-[var(--color-ai)]" />}
      </div>

      <h3 className="font-bold text-lg text-white mb-4">{option.route_name}</h3>

      <div className="flex flex-col gap-3 mb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[var(--text-secondary)]">
            <Clock size={16} />
            <span className="text-sm">ETA</span>
          </div>
          <span className="font-bold text-white">{option.eta_min} min</span>
        </div>
        
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[var(--text-secondary)]">
            <div className="w-4 text-center font-bold font-mono">₹</div>
            <span className="text-sm">Toll fee</span>
          </div>
          <span className={cn("font-bold", option.toll_inr === 0 ? "text-green-500" : "text-red-500")}>
            ₹{option.toll_inr}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[var(--text-secondary)]">
            <Droplet size={16} />
            <span className="text-sm">Fuel est.</span>
          </div>
          <span className="font-bold text-white">{option.fuel_litres != null ? `${option.fuel_litres} L` : '—'}</span>
        </div>
      </div>

      {isAI && option.why_ai && (
        <div className="bg-[var(--color-ai)]/10 border border-[var(--color-ai)]/20 p-3 rounded text-xs text-blue-200 mb-4 leading-relaxed">
          {option.why_ai}
        </div>
      )}

      {option.label === "Economical Route" && option.co2_kg != null && (
        <div className="flex items-center gap-1.5 text-xs text-green-400 bg-green-900/20 border border-green-800/40 rounded px-2 py-1 mb-3">
          <Leaf size={12} />
          Saves {option.co2_kg.toFixed(1)} kg CO₂ vs fastest route
        </div>
      )}

      <div className="mt-auto">
        <TrafficBar level={option.traffic_level} />
      </div>
    </div>
  );
}
