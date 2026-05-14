import { levelToColor } from "../../lib/utils";

export default function TrafficBar({ level }) {
  const getWidth = () => {
    switch (level) {
      case 'Low': return '25%';
      case 'Medium': return '50%';
      case 'High': return '75%';
      case 'Very High': return '100%';
      default: return '0%';
    }
  };

  const color = levelToColor(level);

  return (
    <div className="w-full mt-4">
      <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
        <div
          className="h-full transition-all duration-500 rounded-full"
          style={{ width: getWidth(), backgroundColor: color }}
        />
      </div>
      <div
        className="mt-1 text-[10px] tracking-wider uppercase font-bold"
        style={{ color }}
      >
        TRAFFIC: {level}
      </div>
    </div>
  );
}
