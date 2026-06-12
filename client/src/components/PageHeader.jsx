export default function PageHeader({ title, subtitle }) {
  return (
    <div className="mb-6 flex flex-col gap-2 border-b border-slate-200 pb-5">
      <p className="text-xs font-bold uppercase text-blue">Capital Compass</p>
      <h1 className="text-2xl font-bold text-ink sm:text-3xl">{title}</h1>
      {subtitle ? <p className="max-w-3xl text-sm leading-6 text-slate-500">{subtitle}</p> : null}
    </div>
  );
}
