export default function EmptyState({ title }) {
  return (
    <div className="rounded-lg border border-dashed p-10 text-center text-sm font-medium" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)', background: 'var(--surface)' }}>
      {title}
    </div>
  );
}
