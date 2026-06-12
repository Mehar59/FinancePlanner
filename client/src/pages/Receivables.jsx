import { useEffect, useMemo, useState } from 'react';
import { Check, Plus, RotateCcw, Trash2, IndianRupee } from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { api, currency, today } from '../lib/api.js';

const blank = { type: 'lent', person_name: '', amount: '', interest_rate: '', date: today(), due_date: today(), note: '', account_id: '', settled: false };

function balanceLabel(type) {
  return type === 'lent' ? 'Receivable' : 'Payable';
}

export default function Receivables() {
  const [items, setItems] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [form, setForm] = useState(blank);
  const [repays, setRepays] = useState({});

  const load = () => api.get('/balances').then((res) => setItems(res.data));
  const loadAccounts = () => api.get('/accounts').then((res) => setAccounts(res.data));

  useEffect(() => {
    load();
    loadAccounts();
  }, []);

  const totals = useMemo(() => items.reduce((acc, item) => {
    if (!item.settled && item.type === 'lent') acc.lent += Number(item.remaining);
    if (!item.settled && item.type === 'borrowed') acc.borrowed += Number(item.remaining);
    if (!item.settled && item.overdue) acc.overdue += 1;
    return acc;
  }, { lent: 0, borrowed: 0, overdue: 0 }), [items]);

  async function submit(event) {
    event.preventDefault();
    await api.post('/balances', form);
    setForm({ ...blank, account_id: form.account_id });
    load();
  }

  async function repay(item) {
    const r = repays[item.id] || {};
    const amt = r.amount;
    const dt = r.date || today();
    if (!amt || isNaN(amt)) return;
    await api.post(`/balances/${item.id}/repay`, { amount: amt, date: dt, account_id: r.account_id });
    setRepays({ ...repays, [item.id]: { amount: '', date: today(), account_id: r.account_id } });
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
      <PageHeader title="Receivables & Payables" subtitle="Track personal balances professionally with interest, partial repayments, and overdue visibility." />
      <div className="mb-5 grid gap-4 md:grid-cols-3">
        <div className="metric-card bg-mint">
          <p className="relative z-10 text-sm font-medium" style={{ color: 'var(--text-muted)' }}>Total Receivable</p>
          <p className="relative z-10 mt-2 text-2xl font-bold text-teal">{currency(totals.lent)}</p>
        </div>
        <div className="metric-card bg-amber-100">
          <p className="relative z-10 text-sm font-medium" style={{ color: 'var(--text-muted)' }}>Total Payable</p>
          <p className="relative z-10 mt-2 text-2xl font-bold text-amber">{currency(totals.borrowed)}</p>
        </div>
        <div className="metric-card bg-rose-50">
          <p className="relative z-10 text-sm font-medium" style={{ color: 'var(--text-muted)' }}>Overdue Items</p>
          <p className="relative z-10 mt-2 text-2xl font-bold text-rose-700">{totals.overdue}</p>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
        <form onSubmit={submit} className="panel space-y-4 h-max">
          <div>
            <label>Balance Type</label>
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="lent">Receivable (I lent money)</option>
              <option value="borrowed">Payable (I borrowed money)</option>
            </select>
          </div>
          <div>
            <label>Account (Money left/entered from)</label>
            <select value={form.account_id} onChange={e => setForm({ ...form, account_id: e.target.value })}>
              <option value="">— None —</option>
              {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div>
            <label>Contact Name</label>
            <input value={form.person_name} onChange={(e) => setForm({ ...form, person_name: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label>Amount</label>
              <input type="number" min="0" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
            </div>
            <div>
              <label>Interest Rate (% p.a)</label>
              <input type="number" min="0" step="0.01" value={form.interest_rate} onChange={(e) => setForm({ ...form, interest_rate: e.target.value })} placeholder="0" />
            </div>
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
            <textarea rows="2" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Purpose, reference, or payment terms" />
          </div>
          <button className="btn-primary w-full" type="submit"><Plus size={18} /> Add Balance</button>
        </form>

        {items.length ? (
          <div className="space-y-4">
            {items.map((item) => (
              <article key={item.id} className={`panel ${item.overdue ? 'border-rose-300 bg-rose-50 dark:bg-rose-900/10 dark:border-rose-800' : item.settled ? 'opacity-70' : ''}`}>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold">{item.person_name}</h3>
                      <span className={`status-pill ${item.type === 'lent' ? 'bg-mint text-teal' : 'bg-amber-100 text-amber'}`}>
                        {balanceLabel(item.type)}
                      </span>
                      {item.overdue ? <span className="status-pill bg-rose-600 text-white">Overdue</span> : null}
                      {item.settled ? <span className="status-pill bg-slate-200 text-slate-700">Settled</span> : null}
                    </div>
                    
                    <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
                      <div>
                        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Principal</p>
                        <p className="font-semibold">{currency(item.amount)}</p>
                      </div>
                      <div>
                        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Interest Accrued</p>
                        <p className="font-semibold text-rose-600">+{currency(item.interest_accrued)} {item.interest_rate > 0 ? `(${item.interest_rate}%)` : ''}</p>
                      </div>
                      <div>
                        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Total Repaid</p>
                        <p className="font-semibold text-teal">-{currency(item.total_repaid)}</p>
                      </div>
                      <div>
                        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Remaining</p>
                        <p className="text-lg font-bold">{currency(item.remaining)}</p>
                      </div>
                    </div>
                    
                    <p className="mt-3 text-sm" style={{ color: 'var(--text-muted)' }}>Recorded {item.date} | Due {item.due_date}</p>
                    {item.note ? <p className="mt-1 text-sm">{item.note}</p> : null}
                    
                    {item.repayments?.length > 0 && (
                      <div className="mt-4 rounded p-3 text-sm ring-1 ring-slate-100 dark:ring-slate-700" style={{ background: 'var(--surface)' }}>
                        <p className="mb-2 font-semibold">Repayment History</p>
                        <ul className="space-y-1">
                          {item.repayments.map(r => (
                            <li key={r.id} className="flex justify-between border-b border-slate-50 dark:border-slate-800 py-1 last:border-0">
                              <span style={{ color: 'var(--text-muted)' }}>{r.date}</span>
                              <span className="font-medium">{currency(r.amount)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-3 border-t pt-4 sm:border-0 sm:pt-0" style={{ borderColor: 'var(--border)' }}>
                    <div className="flex gap-2">
                      <button className="btn-ghost min-w-10 px-2" onClick={() => settle(item)} title={item.settled ? 'Mark pending' : 'Mark settled'}>
                        {item.settled ? <RotateCcw size={17} /> : <Check size={17} />}
                      </button>
                      <button className="btn-danger min-w-10 px-2" onClick={() => remove(item.id)} title="Delete balance">
                        <Trash2 size={17} />
                      </button>
                    </div>
                    {!item.settled && (
                      <div className="flex flex-col gap-2 rounded-lg p-2 ring-1 ring-slate-200 dark:ring-slate-700 w-full sm:w-auto" style={{ background: 'var(--surface-alt)' }}>
                        <div className="grid grid-cols-[1fr_auto] gap-2">
                          <input 
                            type="number" min="0" step="0.01" placeholder="Amount" className="w-full text-sm"
                            value={repays[item.id]?.amount || ''} 
                            onChange={(e) => setRepays({ ...repays, [item.id]: { ...repays[item.id], amount: e.target.value } })} 
                          />
                          <input 
                            type="date" className="w-full text-sm max-w-32"
                            value={repays[item.id]?.date || today()} 
                            onChange={(e) => setRepays({ ...repays, [item.id]: { ...repays[item.id], date: e.target.value } })} 
                          />
                        </div>
                        <div className="grid grid-cols-[1fr_auto] gap-2">
                          <select 
                            className="w-full text-sm"
                            value={repays[item.id]?.account_id || ''} 
                            onChange={e => setRepays({ ...repays, [item.id]: { ...repays[item.id], account_id: e.target.value } })}
                          >
                            <option value="">— Account —</option>
                            {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                          </select>
                          <button className="btn-primary min-w-10 px-2" onClick={() => repay(item)} title="Add Repayment"><IndianRupee size={15} /></button>
                        </div>
                      </div>
                    )}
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
