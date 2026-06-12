export default function ProgressBar({ value, danger = false }) {
  const width = Math.min(100, Math.max(0, Number(value || 0)));
  return (
    <div className="h-3 overflow-hidden rounded-full bg-slate-100">
      <div
        className={`h-full rounded-full transition-all ${danger ? 'bg-rose-600' : 'bg-blue'}`}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}
