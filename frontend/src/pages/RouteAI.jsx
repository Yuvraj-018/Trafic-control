import RouteComparison from "../components/route-ai/RouteComparison";
import SignalOptimization from "../components/route-ai/SignalOptimization";
import ChatAssistant from "../components/route-ai/ChatAssistant";

export default function RouteAI() {
  return (
    <div className="flex flex-col gap-6 h-[calc(100vh-var(--topbar-h)-48px)] max-w-7xl mx-auto">
      {/* Top Section - Route Comparison */}
      <RouteComparison />

      {/* Bottom Split Layout */}
      <div className="flex gap-6 flex-1 min-h-0">
        <div className="w-1/2 min-h-0">
          <SignalOptimization />
        </div>
        <div className="w-1/2 min-h-0">
          <ChatAssistant />
        </div>
      </div>
    </div>
  );
}
