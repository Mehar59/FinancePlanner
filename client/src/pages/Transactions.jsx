import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { api, currency, today } from '../lib/api.js';

const blank = { type: 'expense', amount: '', category: '', description: '', date: today() };

export default function Transactions() {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('');
  const [form, setForm] = useState(blank);

  const load = () => api.get('/transactions', { params: filter ? { type: filter } : {} }).then((res) => setItems(res.data));

  useEffect(() => {
    load();
  }, [filter]);

  async function submit(event) {
    event.preventDefault();
    await api.post('/transactions', form);
    setForm(blank);
    load();
  }

  async function remove(id) {
    await api.delete(`/transactions/${id}`);
    load();
  }

  return (
    <>
      <PageHeader title="Transactions" subtitle="Add income and expenses, filter by type, and remove entries as needed." />
      <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
        <form onSubmit={submit} className="panel space-y-4">
          <div>
            <label>Type</label>
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </div>
          <div>
            <label>Amount</label>
            <input type="number" min="0" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
          </div>
          <div>
            <label>Category</label>
            <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Salary, Rent, Food" required />
          </div>
          <div>
            <label>Description</label>
            <textarea rows="3" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div>
            <label>Date</label>
            <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
          </div>
          <button className="btn-primary w-full" type="submit"><Plus size={18} /> Add Transaction</button>
        </form>

        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold">Entries</h2>
            <select className="max-w-44" value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="">All types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </div>
          {items.length ? (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Date</th><th>Type</th><th>Category</th><th>Description</th><th>Amount</th><th></th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.date}</td>
                      <td><span className={item.type === 'income' ? 'font-semibold text-teal' : 'font-semibold text-amber'}>{item.type}</span></td>
                      <td className="font-semibold">{item.category}</td>
                      <td className="max-w-64 truncate text-slate-500">{item.description}</td>
                      <td className="font-bold">{currency(item.amount)}</td>
                      <td className="text-right">
                        <button className="btn-danger min-w-10 px-2" onClick={() => remove(item.id)} title="Delete transaction">
                          <Trash2 size={17} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <EmptyState title="No transactions found." />}
        </section>
      </div>
    </>
  );
}
