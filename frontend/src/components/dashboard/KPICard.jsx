import { cn } from "../../lib/utils";

export default function KPICard({ icon: Icon, title, value, subtitle, accentColor, trend }) {
  return (
    <div className="bg-[var(--bg-card)] border border-[var(--bg-border)] rounded-lg p-5 flex flex-col gap-3">
      <div className="flex items-center gap-2 text-[var(--text-muted)]">
        <Icon size={16} />
        <span className="text-sm font-medium">{title}</span>
      </div>
      
      <div 
        className={cn("text-3xl font-bold tracking-tight", accentColor ? "" : "text-white")}
        style={accentColor ? { color: accentColor } : {}}
      >
        {value}
      </div>
      
      <div 
        className="text-sm font-medium flex items-center gap-1"
        style={{ color: accentColor || 'var(--text-secondary)' }}
      >
        {trend === 'up' && <span>↑</span>}
        {trend === 'down' && <span>↓</span>}
        {subtitle}
      </div>
    </div>
  );
}
