import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { api, currency, today } from '../lib/api.js';

const blank = { type: 'expense', amount: '', deductions: '', category: '', description: '', date: today(), account_id: '', tags: '' };

export default function Transactions() {
  const [items, setItems] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [filter, setFilter] = useState('');
  const [acctFilter, setAcctFilter] = useState('');
  const [form, setForm] = useState(blank);
  const [error, setError] = useState('');

  const load = () => {
    const params = {};
    if (filter) params.type = filter;
    if (acctFilter) params.account_id = acctFilter;
    api.get('/transactions', { params }).then(r => setItems(r.data));
  };
  useEffect(() => { api.get('/accounts').then(r => setAccounts(r.data)); }, []);
  useEffect(() => { load(); }, [filter, acctFilter]);

  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/transactions', form);
      setForm({ ...blank, account_id: form.account_id });
      load();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to add transaction');
    }
  }

  async function remove(id) { await api.delete(`/transactions/${id}`); load(); }

  return (
    <>
      <PageHeader title="Transactions" subtitle="Track income and expenses across accounts. Add tags and descriptions for every entry." />
      <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
        <form onSubmit={submit} className="panel space-y-4 h-max">
          {error && <div className="rounded-lg bg-rose-50 p-3 text-sm font-semibold text-rose-700 dark:bg-rose-900/30 dark:text-rose-400">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label>Type</label>
              <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
                <option value="income">Income</option>
                <option value="expense">Expense</option>
              </select>
            </div>
            <div>
              <label>Account</label>
              <select value={form.account_id} onChange={e => setForm({ ...form, account_id: e.target.value })}>
                <option value="">— None —</option>
                {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label>Gross Amount</label>
              <input type="number" min="0" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} required />
            </div>
            <div>
              <label>Taxes / Deductions</label>
              <input type="number" min="0" step="0.01" value={form.deductions} onChange={e => setForm({ ...form, deductions: e.target.value })} placeholder="0" />
            </div>
          </div>
          <div>
            <label>Category</label>
            <input value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} placeholder={form.type === 'income' ? 'Salary, Freelance' : 'Rent, Food'} required />
          </div>
          <div>
            <label>Description <span className="text-rose-500">*</span></label>
            <textarea rows="2" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Where did this money come from / go?" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label>Date</label>
              <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} required />
            </div>
            <div>
              <label>Tags</label>
              <input value={form.tags} onChange={e => setForm({ ...form, tags: e.target.value })} placeholder="#goa-trip, #diwali" />
            </div>
          </div>
          <button className="btn-primary w-full" type="submit"><Plus size={18} /> Add Transaction</button>
        </form>

        <section>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <h2 className="font-bold mr-auto">Entries</h2>
            <select className="max-w-36" value={filter} onChange={e => setFilter(e.target.value)}>
              <option value="">All types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
            <select className="max-w-44" value={acctFilter} onChange={e => setAcctFilter(e.target.value)}>
              <option value="">All accounts</option>
              {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          {items.length ? (
            <>
              {/* Desktop table */}
              <div className="table-wrap hidden md:block">
                <table className="table">
                  <thead><tr><th>Date</th><th>Type</th><th>Account</th><th>Category</th><th>Description</th><th>Gross</th><th>Ded.</th><th>Net</th><th>Tags</th><th></th></tr></thead>
                  <tbody>
                    {items.map(item => (
                      <tr key={item.id}>
                        <td className="whitespace-nowrap">{item.date}</td>
                        <td><span className={item.type === 'income' ? 'font-semibold text-teal' : 'font-semibold text-amber'}>{item.type}</span></td>
                        <td className="text-xs" style={{ color: 'var(--text-muted)' }}>{item.account_name || '—'}</td>
                        <td className="font-semibold">{item.category}</td>
                        <td className="max-w-48 truncate" style={{ color: 'var(--text-muted)' }}>{item.description}</td>
                        <td>{currency(item.amount)}</td>
                        <td className="text-rose-600">{item.deductions > 0 ? `-${currency(item.deductions)}` : '—'}</td>
                        <td className="font-bold">{currency(item.amount - (item.deductions || 0))}</td>
                        <td className="text-xs text-blue">{item.tags}</td>
                        <td className="text-right"><button className="btn-danger min-w-10 px-2" onClick={() => remove(item.id)}><Trash2 size={17} /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* Mobile cards */}
              <div className="space-y-3 md:hidden">
                {items.map(item => (
                  <div key={item.id} className="panel">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold">{item.category}</p>
                        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{item.date} · {item.account_name || 'No account'}</p>
                      </div>
                      <span className={item.type === 'income' ? 'font-bold text-teal' : 'font-bold text-amber'}>{item.type === 'income' ? '+' : '-'}{currency(item.amount - (item.deductions || 0))}</span>
                    </div>
                    {item.description && <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>{item.description}</p>}
                    {item.tags && <p className="mt-1 text-xs text-blue">{item.tags}</p>}
                    <div className="mt-2 flex justify-end"><button className="btn-danger min-w-10 px-2" onClick={() => remove(item.id)}><Trash2 size={15} /></button></div>
                  </div>
                ))}
              </div>
            </>
          ) : <EmptyState title="No transactions found." />}
        </section>
      </div>
    </>
  );
}
