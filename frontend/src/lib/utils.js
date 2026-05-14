import { clsx } from "clsx";

export function cn(...inputs) {
  return clsx(inputs);
}

export function levelToColor(level) {
  switch (level) {
    case 'Low': return 'var(--color-low)';
    case 'Medium': return 'var(--color-medium)';
    case 'High': return 'var(--color-high)';
    case 'Very High': return 'var(--color-vhigh)';
    default: return 'var(--text-muted)';
  }
}
