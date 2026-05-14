import { cn } from "../../lib/utils";

export default function LevelBadge({ level, className }) {
  const getStyles = () => {
    switch (level) {
      case 'Low':
        return 'bg-green-900/50 text-green-400 border-green-700/50';
      case 'Medium':
        return 'bg-amber-900/50 text-amber-400 border-amber-700/50';
      case 'High':
        return 'bg-orange-900/50 text-orange-400 border-orange-700/50';
      case 'Very High':
        return 'bg-red-900/50 text-red-400 border-red-700/50';
      default:
        return 'bg-gray-800 text-gray-400 border-gray-700';
    }
  };

  return (
    <span
      className={cn(
        "px-2.5 py-0.5 rounded-full text-xs font-medium border",
        getStyles(),
        className
      )}
    >
      {level}
    </span>
  );
}
