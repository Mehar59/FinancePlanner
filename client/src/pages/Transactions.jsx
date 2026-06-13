import { useEffect, useState } from 'react';
import { Plus, Trash2, Edit2, X } from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { api, currency, today } from '../lib/api.js';

const blank = { type: 'expense', amount: '', deductions: '', category: '', description: '', date: today(), account_id: '', tags: '' };

export default function Transactions() {
  const [items, setItems] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [filter, setFilter] = useState('');
  const [acctFilter, setAcctFilter] = useState('');
  const [form, setForm] = useState(blank);
  const [editId, setEditId] = useState(null);
  const [isAddingCat, setIsAddingCat] = useState(false);
  const [error, setError] = useState('');

  const loadCategories = () => api.get('/categories').then(r => setCategories(r.data));

  const load = () => {
    const params = {};
    if (filter) params.type = filter;
    if (acctFilter) params.account_id = acctFilter;
    api.get('/transactions', { params }).then(r => setItems(r.data));
  };
  
  useEffect(() => { 
    api.get('/accounts').then(r => setAccounts(r.data)); 
    loadCategories();
  }, []);
  useEffect(() => { load(); }, [filter, acctFilter]);

  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      if (isAddingCat && form.category.trim()) {
        const catName = form.category.trim();
        const exists = categories.find(c => c.name.toLowerCase() === catName.toLowerCase() && c.type === form.type);
        if (!exists) {
          await api.post('/categories', { name: catName, type: form.type });
          await loadCategories();
        }
      }

      if (editId) {
        await api.put(`/transactions/${editId}`, form);
        setEditId(null);
      } else {
        await api.post('/transactions', form);
      }
      setForm({ ...blank, account_id: form.account_id });
      load();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save transaction');
    }
  }

  function startEdit(item) {
    if (item.source !== 'transaction') return;
    setForm({
      type: item.type,
      amount: item.amount,
      deductions: item.deductions || '',
      category: item.category,
      description: item.description || '',
      date: item.date,
      account_id: item.account_id || '',
      tags: item.tags || ''
    });
    setEditId(item.original_id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEdit() {
    setForm({ ...blank, account_id: form.account_id });
    setEditId(null);
    setIsAddingCat(false);
    setError('');
  }

  async function remove(item) { 
    if (item.source !== 'transaction') return;
    if (!confirm('Are you sure you want to delete this transaction?')) return;
    await api.delete(`/transactions/${item.original_id}`); 
    load(); 
  }

  return (
    <>
      <PageHeader title="Transactions" subtitle="Track income and expenses across accounts. Add tags and descriptions for every entry." />
      <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
        <form onSubmit={submit} className="panel space-y-4 h-max sticky top-20">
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
            {!isAddingCat ? (
              <select value={form.category} onChange={e => {
                if (e.target.value === '___NEW___') {
                  setIsAddingCat(true);
                  setForm({ ...form, category: '' });
                } else {
                  setForm({ ...form, category: e.target.value });
                }
              }} required>
                <option value="" disabled>Select category</option>
                {categories.filter(c => c.type === form.type).map(c => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
                <option value="___NEW___">+ Create new category</option>
              </select>
            ) : (
              <div className="flex gap-2">
                <input className="flex-1" autoFocus value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} placeholder="New category name" required />
                <button type="button" className="btn-ghost px-2" onClick={() => { setIsAddingCat(false); setForm({ ...form, category: '' }); }}><X size={18} /></button>
              </div>
            )}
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
          <div className="flex gap-2">
            <button className="btn-primary flex-1" type="submit">
              {editId ? <><Edit2 size={18} /> Update</> : <><Plus size={18} /> Add</>}
            </button>
            {editId && (
              <button className="btn-ghost" type="button" onClick={cancelEdit} title="Cancel Edit">
                <X size={18} />
              </button>
            )}
          </div>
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
              {/* Desktop table - Condensing columns to prevent horizontal scroll */}
              <div className="table-wrap hidden md:block">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Details</th>
                      <th>Description</th>
                      <th>Amount</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map(item => {
                      const net = item.amount - (item.deductions || 0);
                      return (
                        <tr key={item.id} className={editId === item.original_id ? 'bg-blue/5 dark:bg-blue/10' : ''}>
                          <td className="whitespace-nowrap align-top">{item.date}</td>
                          <td className="align-top">
                            <p className="font-bold">{item.category}</p>
                            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                              <span className={item.type === 'income' ? 'font-semibold text-teal' : 'font-semibold text-amber capitalize'}>{item.type}</span> 
                              {item.account_name ? ` · ${item.account_name}` : ''}
                            </p>
                          </td>
                          <td className="align-top">
                            <div className="max-w-xs">
                              <p className="text-sm truncate" style={{ color: 'var(--text-muted)' }} title={item.description}>{item.description}</p>
                              {item.tags && <p className="text-xs text-blue mt-1 truncate">{item.tags}</p>}
                            </div>
                          </td>
                          <td className="align-top">
                            <p className="font-bold">{currency(net)}</p>
                            {item.deductions > 0 && (
                              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                                Gross: {currency(item.amount)} | <span className="text-rose-500">Ded: -{currency(item.deductions)}</span>
                              </p>
                            )}
                          </td>
                          <td className="text-right align-top">
                            {item.source === 'transaction' ? (
                              <div className="flex justify-end gap-2">
                                <button className="btn-ghost min-w-8 px-1.5" onClick={() => startEdit(item)} title="Edit transaction"><Edit2 size={16} /></button>
                                <button className="btn-danger min-w-8 px-1.5" onClick={() => remove(item)} title="Delete transaction"><Trash2 size={16} /></button>
                              </div>
                            ) : (
                              <span className="text-xs font-semibold px-2 py-1 rounded bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                                {item.source === 'balance' ? 'Lent/Borrowed' : 'Repayment'}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              
              {/* Mobile cards */}
              <div className="space-y-3 md:hidden">
                {items.map(item => {
                  const net = item.amount - (item.deductions || 0);
                  return (
                    <div key={item.id} className={`panel ${editId === item.original_id ? 'ring-2 ring-blue' : ''}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold">{item.category}</p>
                          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{item.date} · {item.account_name || 'No account'}</p>
                        </div>
                        <span className={item.type === 'income' ? 'font-bold text-teal' : 'font-bold text-amber'}>
                          {item.type === 'income' ? '+' : '-'}{currency(net)}
                        </span>
                      </div>
                      {item.description && <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>{item.description}</p>}
                      {item.tags && <p className="mt-1 text-xs text-blue">{item.tags}</p>}
                      <div className="mt-3 pt-3 flex justify-end gap-2" style={{ borderTop: '1px solid var(--border)' }}>
                        {item.source === 'transaction' ? (
                          <>
                            <button className="btn-ghost px-3" onClick={() => startEdit(item)}><Edit2 size={15} /> Edit</button>
                            <button className="btn-danger px-3" onClick={() => remove(item)}><Trash2 size={15} /></button>
                          </>
                        ) : (
                          <span className="text-xs font-semibold px-2 py-1 rounded bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            Managed in Receivables
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : <EmptyState title="No transactions found." />}
        </section>
      </div>
    </>
  );
}
