import { useContext, useEffect, useState } from "react";
import { Bell, TriangleAlert } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { TrafficContext } from "../layout/PageShell";

const MOCK_ALERTS = [
  { id: '1', type: 'critical', location: 'GT Road', message: 'Severe gridlock detected. Rerouting traffic.', confidence: 0.95, created_at: new Date().toISOString() },
  { id: '2', type: 'warning', location: 'MG Road', message: 'Traffic building up. Expect delays of 15m.', confidence: 0.88, created_at: new Date(Date.now() - 300000).toISOString() },
];

export default function AlertsFeed() {
  const { alerts, connected } = useContext(TrafficContext);
  const displayAlerts = (connected && alerts.length > 0) ? alerts.slice(0, 3) : MOCK_ALERTS;

  const getTypeColor = (type) => {
    switch (type) {
      case 'critical': return 'border-red-500 text-red-500';
      case 'warning': return 'border-amber-500 text-amber-500';
      case 'info': return 'border-blue-500 text-blue-500';
      default: return 'border-gray-500 text-gray-500';
    }
  };

  const getBgColor = (type) => {
    switch (type) {
      case 'critical': return 'bg-red-900/10 border-red-500/20';
      case 'warning': return 'bg-amber-900/10 border-amber-500/20';
      case 'info': return 'bg-blue-900/10 border-blue-500/20';
      default: return 'bg-gray-900/10 border-gray-500/20';
    }
  };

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
              className={`p-3 rounded border-l-4 border flex gap-3 ${getBgColor(alert.type)} ${getTypeColor(alert.type).split(' ')[0]}`}
            >
              <TriangleAlert size={16} className={`mt-0.5 shrink-0 ${getTypeColor(alert.type).split(' ')[1]}`} />
              <div className="flex flex-col gap-1">
                <span className="font-bold text-white text-sm leading-tight">
                  {alert.location}: {alert.message}
                </span>
                <div className="flex items-center gap-2 text-[10px] text-[var(--text-secondary)] font-mono">
                  <span>{new Date(alert.created_at).toLocaleTimeString()}</span>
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
