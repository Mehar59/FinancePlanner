import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { api, currency, percent, today } from '../lib/api.js';

const blank = { type: 'Mutual Fund', name: '', invested_amount: '', current_value: '', purchase_date: today() };

export default function Investments() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(blank);

  const load = () => api.get('/investments').then((res) => setItems(res.data));

  useEffect(() => {
    load();
  }, []);

  async function submit(event) {
    event.preventDefault();
    await api.post('/investments', form);
    setForm(blank);
    load();
  }

  async function remove(id) {
    await api.delete(`/investments/${id}`);
    load();
  }

  return (
    <>
      <PageHeader title="Investment Portfolio" subtitle="Track invested amount, current value, profit or loss, and returns." />
      <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
        <form onSubmit={submit} className="panel space-y-4">
          <div>
            <label>Investment Type</label>
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option>Mutual Fund</option>
              <option>Stocks</option>
              <option>FD</option>
              <option>Gold</option>
              <option>Crypto</option>
              <option>Other</option>
            </select>
          </div>
          <div>
            <label>Name</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div>
            <label>Invested Amount</label>
            <input type="number" min="0" step="0.01" value={form.invested_amount} onChange={(e) => setForm({ ...form, invested_amount: e.target.value })} required />
          </div>
          <div>
            <label>Current Value</label>
            <input type="number" min="0" step="0.01" value={form.current_value} onChange={(e) => setForm({ ...form, current_value: e.target.value })} required />
          </div>
          <div>
            <label>Purchase Date</label>
            <input type="date" value={form.purchase_date} onChange={(e) => setForm({ ...form, purchase_date: e.target.value })} />
          </div>
          <button className="btn-primary w-full" type="submit"><Plus size={18} /> Add Investment</button>
        </form>

        {items.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Name</th><th>Type</th><th>Invested</th><th>Current</th><th>P&L</th><th>Returns</th><th></th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((item) => {
                  const gain = item.pnl >= 0;
                  return (
                    <tr key={item.id}>
                      <td className="font-semibold">{item.name}</td>
                      <td>{item.type}</td>
                      <td>{currency(item.invested_amount)}</td>
                      <td className="font-bold">{currency(item.current_value)}</td>
                      <td className={gain ? 'font-semibold text-teal' : 'font-semibold text-rose-700'}>{currency(item.pnl)}</td>
                      <td className={gain ? 'text-teal' : 'text-rose-700'}>
                        <div className="font-medium">{percent(item.returns_percent)} <span className="text-xs text-slate-500 font-normal">Abs</span></div>
                        {item.cagr_percent !== null && (
                          <div className="text-xs mt-0.5">{percent(item.cagr_percent)} <span className="text-slate-500">CAGR</span></div>
                        )}
                      </td>
                      <td className="text-right">
                        <button className="btn-danger min-w-10 px-2" onClick={() => remove(item.id)} title="Delete investment">
                          <Trash2 size={17} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <EmptyState title="No investments yet." />}
      </div>
    </>
  );
}
