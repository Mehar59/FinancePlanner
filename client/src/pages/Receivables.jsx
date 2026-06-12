import { useEffect, useMemo, useState } from 'react';
import { Check, Plus, RotateCcw, Trash2 } from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { api, currency, today } from '../lib/api.js';

const blank = { type: 'lent', person_name: '', amount: '', date: today(), due_date: today(), note: '', settled: false };

function balanceLabel(type) {
  return type === 'lent' ? 'Receivable' : 'Payable';
}

export default function Receivables() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(blank);

  const load = () => api.get('/balances').then((res) => setItems(res.data));

  useEffect(() => {
    load();
  }, []);

  const totals = useMemo(() => items.reduce((acc, item) => {
    if (!item.settled && item.type === 'lent') acc.lent += Number(item.amount);
    if (!item.settled && item.type === 'borrowed') acc.borrowed += Number(item.amount);
    if (!item.settled && item.overdue) acc.overdue += 1;
    return acc;
  }, { lent: 0, borrowed: 0, overdue: 0 }), [items]);

  async function submit(event) {
    event.preventDefault();
    await api.post('/balances', form);
    setForm(blank);
    load();
  }

  async function settle(item) {
    await api.patch(`/balances/${item.id}/settle`, { settled: !item.settled });
    load();
  }

  async function remove(id) {
    await api.delete(`/balances/${id}`);
    load();
  }

  return (
    <>
      <PageHeader title="Receivables & Payables" subtitle="Track personal balances professionally with due dates, settlement status, and overdue visibility." />
      <div className="mb-5 grid gap-4 md:grid-cols-3">
        <div className="metric-card bg-mint">
          <p className="relative z-10 text-sm font-medium text-slate-600">Total Receivable</p>
          <p className="relative z-10 mt-2 text-2xl font-bold text-teal">{currency(totals.lent)}</p>
        </div>
        <div className="metric-card bg-amber-100">
          <p className="relative z-10 text-sm font-medium text-slate-600">Total Payable</p>
          <p className="relative z-10 mt-2 text-2xl font-bold text-amber">{currency(totals.borrowed)}</p>
        </div>
        <div className="metric-card bg-rose-50">
          <p className="relative z-10 text-sm font-medium text-slate-600">Overdue Items</p>
          <p className="relative z-10 mt-2 text-2xl font-bold text-rose-700">{totals.overdue}</p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
        <form onSubmit={submit} className="panel space-y-4">
          <div>
            <label>Balance Type</label>
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="lent">Receivable</option>
              <option value="borrowed">Payable</option>
            </select>
          </div>
          <div>
            <label>Contact Name</label>
            <input value={form.person_name} onChange={(e) => setForm({ ...form, person_name: e.target.value })} required />
          </div>
          <div>
            <label>Amount</label>
            <input type="number" min="0" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label>Recorded On</label>
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
            </div>
            <div>
              <label>Due Date</label>
              <input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} required />
            </div>
          </div>
          <div>
            <label>Note</label>
            <textarea rows="3" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Purpose, reference, or payment terms" />
          </div>
          <button className="btn-primary w-full" type="submit"><Plus size={18} /> Add Balance</button>
        </form>

        {items.length ? (
          <div className="space-y-3">
            {items.map((item) => (
              <article key={item.id} className={`panel ${item.overdue ? 'border-rose-300 bg-rose-50' : item.settled ? 'opacity-70' : ''}`}>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold">{item.person_name}</h3>
                      <span className={`status-pill ${item.type === 'lent' ? 'bg-mint text-teal' : 'bg-amber-100 text-amber'}`}>
                        {balanceLabel(item.type)}
                      </span>
                      {item.overdue ? <span className="status-pill bg-rose-600 text-white">Overdue</span> : null}
                      {item.settled ? <span className="status-pill bg-slate-200 text-slate-700">Settled</span> : null}
                    </div>
                    <p className="mt-1 text-xl font-bold">{currency(item.amount)}</p>
                    <p className="mt-1 text-sm text-slate-500">Recorded {item.date} | Due {item.due_date}</p>
                    {item.note ? <p className="mt-2 text-sm text-slate-600">{item.note}</p> : null}
                  </div>
                  <div className="flex gap-2">
                    <button className="btn-ghost min-w-10 px-2" onClick={() => settle(item)} title={item.settled ? 'Mark pending' : 'Mark settled'}>
                      {item.settled ? <RotateCcw size={17} /> : <Check size={17} />}
                    </button>
                    <button className="btn-danger min-w-10 px-2" onClick={() => remove(item.id)} title="Delete balance">
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : <EmptyState title="No balances recorded yet." />}
      </div>
    </>
  );
}
