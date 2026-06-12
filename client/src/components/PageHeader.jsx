export default function PageHeader({ title, subtitle }) {
  return (
    <div className="mb-6 flex flex-col gap-2 pb-5" style={{ borderBottom: '1px solid var(--border)' }}>
      <p className="text-xs font-bold uppercase text-blue">Capital Compass</p>
      <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
      {subtitle ? <p className="max-w-3xl text-sm leading-6" style={{ color: 'var(--text-muted)' }}>{subtitle}</p> : null}
    </div>
  );
}
