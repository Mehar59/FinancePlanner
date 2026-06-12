import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import PageHeader from '../components/PageHeader.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import { api, currency, currentMonth } from '../lib/api.js';

export default function Budgets() {
  const [month, setMonth] = useState(currentMonth());
  const [budgets, setBudgets] = useState([]);
  const [form, setForm] = useState({ month: currentMonth(), category: '', limit_amount: '' });

  const load = () => api.get('/budgets', { params: { month } }).then((res) => setBudgets(res.data));

  useEffect(() => {
    setForm((prev) => ({ ...prev, month }));
    load();
  }, [month]);

  async function submit(event) {
    event.preventDefault();
    await api.post('/budgets', form);
    setForm({ month, category: '', limit_amount: '' });
    load();
  }

  async function remove(id) {
    await api.delete(`/budgets/${id}`);
    load();
  }

  return (
    <>
      <PageHeader title="Budget Tracker" subtitle="Set monthly category limits and compare them against actual expense transactions." />
      <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
        <form onSubmit={submit} className="panel space-y-4">
          <div>
            <label>Budget Month</label>
            <input type="month" value={form.month} onChange={(e) => setForm({ ...form, month: e.target.value })} required />
          </div>
          <div>
            <label>Category</label>
            <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required />
          </div>
          <div>
            <label>Monthly Limit</label>
            <input type="number" min="0" step="0.01" value={form.limit_amount} onChange={(e) => setForm({ ...form, limit_amount: e.target.value })} required />
          </div>
          <button className="btn-primary w-full" type="submit"><Plus size={18} /> Save Budget</button>
        </form>

        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold">Month View</h2>
            <input className="max-w-44" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
          </div>
          {budgets.length ? (
            <div className="grid gap-4 md:grid-cols-2">
              {budgets.map((budget) => {
                const over = budget.remaining < 0;
                return (
                  <div key={budget.id} className={`panel ${over ? 'border-rose-300 bg-rose-50' : ''}`}>
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-bold">{budget.category}</h3>
                        <p className="text-sm text-slate-500">{currency(budget.spent)} spent of {currency(budget.limit_amount)}</p>
                      </div>
                      <button className="btn-danger min-w-10 px-2" onClick={() => remove(budget.id)} title="Delete budget">
                        <Trash2 size={17} />
                      </button>
                    </div>
                    <ProgressBar value={budget.percent} danger={over} />
                    <div className="mt-2 flex justify-between text-sm">
                      <span className={over ? 'font-semibold text-rose-700' : 'text-slate-500'}>{Math.round(budget.percent)}%</span>
                      <span className={over ? 'font-semibold text-rose-700' : 'text-teal'}>
                        {over ? `${currency(Math.abs(budget.remaining))} over` : `${currency(budget.remaining)} left`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : <EmptyState title="No budgets set for this month." />}
        </section>
      </div>
    </>
  );
}
