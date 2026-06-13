import { useEffect, useState } from 'react';
import { IndianRupee, Plus, Trash2 } from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import PageHeader from '../components/PageHeader.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import { api, currency, daysRemaining, progress, today } from '../lib/api.js';

const blank = { name: '', target_amount: '', current_amount: '', target_date: today() };

export default function Goals() {
  const [goals, setGoals] = useState([]);
  const [form, setForm] = useState(blank);
  const [adds, setAdds] = useState({});

  const load = () => api.get('/goals').then((res) => setGoals(res.data));

  useEffect(() => {
    load();
  }, []);

  async function submit(event) {
    event.preventDefault();
    await api.post('/goals', form);
    setForm(blank);
    load();
  }

  async function addSaving(id) {
    if (!adds[id]) return;
    await api.post(`/goals/${id}/add-saving`, { amount: adds[id] });
    setAdds({ ...adds, [id]: '' });
    load();
  }

  async function remove(id) {
    await api.delete(`/goals/${id}`);
    load();
  }

  return (
    <>
      <PageHeader title="Savings Goals" subtitle="Create targets, add savings incrementally, and track progress against target dates." />
      <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
        <form onSubmit={submit} className="panel space-y-4">
          <div>
            <label>Goal Name</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div>
            <label>Target Amount</label>
            <input type="number" min="0" step="0.01" value={form.target_amount} onChange={(e) => setForm({ ...form, target_amount: e.target.value })} required />
          </div>
          <div>
            <label>Current Saved</label>
            <input type="number" min="0" step="0.01" value={form.current_amount} onChange={(e) => setForm({ ...form, current_amount: e.target.value })} required />
          </div>
          <div>
            <label>Target Date</label>
            <input type="date" value={form.target_date} onChange={(e) => setForm({ ...form, target_date: e.target.value })} required />
          </div>
          <button className="btn-primary w-full" type="submit"><Plus size={18} /> Create Goal</button>
        </form>

        {goals.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {goals.map((goal) => {
              const pct = progress(goal.current_amount, goal.target_amount);
              const days = daysRemaining(goal.target_date);
              return (
                <article key={goal.id} className="panel">
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold">{goal.name}</h3>
                      <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{days >= 0 ? `${days} days remaining` : `${Math.abs(days)} days overdue`}</p>
                    </div>
                    <button className="btn-danger min-w-10 px-2" onClick={() => remove(goal.id)} title="Delete goal">
                      <Trash2 size={17} />
                    </button>
                  </div>
                  <ProgressBar value={pct} />
                  <p className="mt-2 text-sm" style={{ color: 'var(--text-muted)' }}>{currency(goal.current_amount)} of {currency(goal.target_amount)} | {pct}%</p>
                  <div className="mt-4 flex gap-2">
                    <input type="number" min="0" step="0.01" placeholder="Add saving" value={adds[goal.id] || ''} onChange={(e) => setAdds({ ...adds, [goal.id]: e.target.value })} />
                    <button className="btn-primary min-w-10 px-2" onClick={() => addSaving(goal.id)} title="Add saving">
                      <IndianRupee size={17} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : <EmptyState title="No savings goals yet." />}
      </div>
    </>
  );
}
