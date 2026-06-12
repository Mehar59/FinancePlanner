import { useEffect, useState } from 'react';
import { CreditCard, Landmark, Plus, Trash2, Wallet, WalletCards } from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { api, currency } from '../lib/api.js';

const typeLabels = { bank: 'Bank Account', cash: 'Cash', credit_card: 'Credit Card', debit_card: 'Debit Card', wallet: 'Digital Wallet' };
const typeIcons = { bank: Landmark, cash: Wallet, credit_card: CreditCard, debit_card: WalletCards, wallet: WalletCards };
const blank = { name: '', type: 'bank', opening_balance: '', credit_limit: '', color: '#2563eb' };
const colors = ['#2563eb', '#0f766e', '#d97706', '#7c3aed', '#be123c', '#475569', '#059669', '#e11d48'];

export default function Accounts() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(blank);

  const load = () => api.get('/accounts').then(r => setItems(r.data));
  useEffect(() => { load(); }, []);

  async function submit(e) {
    e.preventDefault();
    await api.post('/accounts', form);
    setForm(blank);
    load();
  }

  async function remove(id) {
    try {
      await api.delete(`/accounts/${id}`);
      load();
    } catch (err) {
      alert(err.response?.data?.error || 'Cannot delete');
    }
  }

  const totalBalance = items.reduce((s, a) => s + (a.current_balance || 0), 0);

  return (
    <>
      <PageHeader title="Accounts & Wallets" subtitle="Manage your bank accounts, cash wallets, credit cards, and debit cards in one place." />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="metric-card">
          <p className="relative z-10 text-sm font-medium" style={{ color: 'var(--text-muted)' }}>Total Balance</p>
          <p className="relative z-10 mt-2 text-2xl font-bold tracking-tight">{currency(totalBalance)}</p>
        </div>
        <div className="metric-card">
          <p className="relative z-10 text-sm font-medium" style={{ color: 'var(--text-muted)' }}>Active Accounts</p>
          <p className="relative z-10 mt-2 text-2xl font-bold tracking-tight">{items.length}</p>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
        <form onSubmit={submit} className="panel space-y-4 h-max">
          <div>
            <label>Account Type</label>
            <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
              {Object.entries(typeLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label>Account Name</label>
            <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. HDFC Savings" required />
          </div>
          <div>
            <label>Opening Balance</label>
            <input type="number" step="0.01" value={form.opening_balance} onChange={e => setForm({ ...form, opening_balance: e.target.value })} placeholder="0" />
          </div>
          {form.type === 'credit_card' && (
            <div>
              <label>Credit Limit</label>
              <input type="number" min="0" step="0.01" value={form.credit_limit} onChange={e => setForm({ ...form, credit_limit: e.target.value })} required />
            </div>
          )}
          <div>
            <label>Color</label>
            <div className="flex gap-2 flex-wrap">
              {colors.map(c => (
                <button key={c} type="button" className={`size-8 rounded-full transition ring-2 ring-offset-2 ${form.color === c ? 'ring-blue' : 'ring-transparent'}`}
                  style={{ background: c }} onClick={() => setForm({ ...form, color: c })} />
              ))}
            </div>
          </div>
          <button className="btn-primary w-full" type="submit"><Plus size={18} /> Add Account</button>
        </form>

        {items.length ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {items.map(item => {
              const Icon = typeIcons[item.type] || Wallet;
              return (
                <article key={item.id} className="panel">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="grid size-10 place-items-center rounded-lg text-white" style={{ background: item.color }}>
                        <Icon size={20} />
                      </div>
                      <div>
                        <h3 className="font-bold">{item.name}</h3>
                        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{typeLabels[item.type]}</p>
                      </div>
                    </div>
                    <button className="btn-danger min-w-10 px-2" onClick={() => remove(item.id)} title="Delete"><Trash2 size={17} /></button>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Current Balance</p>
                      <p className="text-lg font-bold">{currency(item.current_balance)}</p>
                    </div>
                    {item.type === 'credit_card' && item.credit_limit != null && (
                      <div>
                        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Credit Used / Limit</p>
                        <p className="text-lg font-bold">{currency(item.utilised || 0)} / {currency(item.credit_limit)}</p>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : <EmptyState title="No accounts added yet. Create your first account above." />}
      </div>
    </>
  );
}
