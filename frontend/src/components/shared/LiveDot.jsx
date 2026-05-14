export default function LiveDot({ className }) {
  return (
    <div className={`relative flex h-3 w-3 ${className || ''}`}>
      <span className="animate-[pulse-dot_2s_ease-in-out_infinite] absolute inline-flex h-full w-full rounded-full bg-[var(--color-live)] opacity-75"></span>
      <span className="relative inline-flex rounded-full h-3 w-3 bg-[var(--color-live)]"></span>
    </div>
  );
}
