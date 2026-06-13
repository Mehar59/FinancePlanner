import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Flame,
  Lightbulb,
  Loader2,
  PiggyBank,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  WalletCards,
  Edit2,
  X
} from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import PageHeader from '../components/PageHeader.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import { api, currency, currentMonth } from '../lib/api.js';

const budgetPresets = [
  { category: 'Rent', amount: 25000 },
  { category: 'Groceries', amount: 10000 },
  { category: 'Food & Coffee', amount: 6000 },
  { category: 'Commute', amount: 5000 },
  { category: 'Subscriptions', amount: 2500 },
  { category: 'Learning', amount: 4000 },
  { category: 'SIP Buffer', amount: 2000 },
];

function toNumber(value) {
  return Number(value || 0);
}

function normalizeSips(items) {
  return items.map((item, index) => ({
    name: (item.name || `SIP ${index + 1}`).trim(),
    amount: toNumber(item.amount),
    debit_day: Math.min(31, Math.max(1, Number(item.debit_day || 1))),
    active: item.active === 0 || item.active === false ? 0 : 1,
  }));
}

function monthLabel(month) {
  return new Date(`${month}-01T00:00:00`).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

function daysLeftInMonth(month) {
  const today = new Date();
  const activeMonth = today.toISOString().slice(0, 7) === month;
  const cursor = activeMonth ? today : new Date(`${month}-01T00:00:00`);
  const end = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
  return Math.max(1, end.getDate() - cursor.getDate() + 1);
}

function Metric({ label, value, helper, icon: Icon, tone = 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' }) {
  return (
    <div className="panel">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight">{value}</p>
          {helper ? <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>{helper}</p> : null}
        </div>
        <div className={`grid size-11 shrink-0 place-items-center rounded-lg ${tone}`}>
          <Icon size={21} />
        </div>
      </div>
    </div>
  );
}

export default function Budgets() {
  const [month, setMonth] = useState(currentMonth());
  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [sipPlan, setSipPlan] = useState([]);
  const [sipsReady, setSipsReady] = useState(false);
  const [saveState, setSaveState] = useState('saved');
  const [plannedIncome, setPlannedIncome] = useState(0);
  const [isEditingIncome, setIsEditingIncome] = useState(false);
  const lastSavedSips = useRef('');
  const [form, setForm] = useState({ month: currentMonth(), category: '', limit_amount: '' });
  const [isAddingCat, setIsAddingCat] = useState(false);

  const loadCategories = () => api.get('/categories').then(r => setCategories(r.data));

  const load = () => {
    Promise.all([
      api.get('/budgets', { params: { month } }),
      api.get('/transactions'),
      api.get('/sips'),
      api.get('/budgets/plan', { params: { month } }),
    ]).then(([budgetRes, transactionRes, sipRes, planRes]) => {
      setBudgets(budgetRes.data);
      setTransactions(transactionRes.data);
      setSipPlan(sipRes.data);
      setPlannedIncome(planRes.data.expected_income);
      lastSavedSips.current = JSON.stringify(normalizeSips(sipRes.data));
      setSipsReady(true);
    });
  };

  useEffect(() => {
    setForm((prev) => ({ ...prev, month }));
    load();
    loadCategories();
  }, [month]);

  useEffect(() => {
    if (!sipsReady || !sipPlan.length) return undefined;
    const payload = normalizeSips(sipPlan);
    const signature = JSON.stringify(payload);
    if (signature === lastSavedSips.current) {
      setSaveState('saved');
      return undefined;
    }

    setSaveState('saving');
    const timer = setTimeout(async () => {
      try {
        const res = await api.put('/sips/bulk', { sips: payload });
        lastSavedSips.current = JSON.stringify(normalizeSips(res.data));
        setSipPlan(res.data);
        setSaveState('saved');
      } catch {
        setSaveState('error');
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [sipsReady, sipPlan]);

  const summary = useMemo(() => {
    const monthTransactions = transactions.filter((item) => item.date?.startsWith(month));
    const income = monthTransactions
      .filter((item) => item.type === 'income')
      .reduce((total, item) => total + toNumber(item.amount), 0);
    const expense = monthTransactions
      .filter((item) => item.type === 'expense')
      .reduce((total, item) => total + toNumber(item.amount), 0);
    const budgeted = budgets.reduce((total, item) => total + toNumber(item.limit_amount), 0);
    const spentAgainstBudget = budgets.reduce((total, item) => total + toNumber(item.spent), 0);
    const activeSips = sipPlan.filter((item) => item.active !== 0 && item.active !== false);
    const sipTotal = activeSips.reduce((total, item) => total + toNumber(item.amount), 0);
    const activeSipsCount = activeSips.length;
    
    // We use Planned Income (or actual if it's higher) to calculate Safe to Spend
    const effectiveIncome = Math.max(income, plannedIncome);
    
    const safeSpend = Math.max(0, effectiveIncome - sipTotal);
    const remainingAfterSip = effectiveIncome - expense - sipTotal;
    const unassigned = safeSpend - budgeted;
    const daysLeft = daysLeftInMonth(month);
    const dailyRunway = Math.max(0, remainingAfterSip / daysLeft);
    const atRisk = budgets.filter((item) => item.percent >= 80 && item.remaining >= 0).length;
    const overLimit = budgets.filter((item) => item.remaining < 0).length;

    return {
      income,
      expense,
      budgeted,
      spentAgainstBudget,
      sipTotal,
      activeSipsCount,
      safeSpend,
      remainingAfterSip,
      unassigned,
      dailyRunway,
      atRisk,
      overLimit,
      daysLeft,
    };
  }, [budgets, month, sipPlan, transactions]);

  const insight = useMemo(() => {
    if (!summary.income) return 'Add this month income transactions to unlock a realistic safe-to-spend number.';
    if (summary.remainingAfterSip < 0) return 'Your expenses plus SIPs are above income. Pause non-essential categories first.';
    if (summary.overLimit) return `${summary.overLimit} budget ${summary.overLimit === 1 ? 'category is' : 'categories are'} over limit.`;
    if (summary.atRisk) return `${summary.atRisk} category ${summary.atRisk === 1 ? 'is' : 'are'} close to limit.`;
    if (summary.unassigned > 0) return `${currency(summary.unassigned)} is still unassigned after SIPs and planned budgets.`;
    return 'Budget looks balanced for the month. Keep the SIP amount protected.';
  }, [summary]);

  async function submit(event) {
    event.preventDefault();
    try {
      if (isAddingCat && form.category.trim()) {
        const catName = form.category.trim();
        const exists = categories.find(c => c.name.toLowerCase() === catName.toLowerCase() && c.type === 'expense');
        if (!exists) {
          await api.post('/categories', { name: catName, type: 'expense' });
          await loadCategories();
        }
      }
      
      const payload = {
        ...form,
        category: form.category.trim(),
        limit_amount: toNumber(form.limit_amount),
      };
      await api.post('/budgets', payload);
      setForm({ month, category: '', limit_amount: '' });
      setIsAddingCat(false);
      load();
    } catch (e) {
      console.error(e);
    }
  }

  async function updatePlannedIncome(e) {
    e.preventDefault();
    await api.post('/budgets/plan', { month, expected_income: plannedIncome });
    setIsEditingIncome(false);
    load();
  }

  async function remove(id) {
    await api.delete(`/budgets/${id}`);
    load();
  }

  function applyPreset(preset) {
    setForm({
      month,
      category: preset.category,
      limit_amount: String(preset.amount),
    });
  }

  function updateSip(index, key, value) {
    setSipPlan((items) => items.map((item, itemIndex) => (
      itemIndex === index ? { ...item, [key]: value } : item
    )));
  }

  function addSip() {
    setSipPlan((items) => [
      ...items,
      { name: `SIP ${items.length + 1}`, amount: '', debit_day: 1, active: 1 },
    ]);
  }

  function removeSip(index) {
    setSipPlan((items) => items.filter((_item, itemIndex) => itemIndex !== index));
  }

  return (
    <>
      <PageHeader
        title="Budget Command Center"
        subtitle="Plan monthly spending after protecting your SIPs, then watch category limits before they become leaks."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="panel">
          <div className="flex items-start justify-between gap-3">
            <div className="w-full">
              <p className="text-xs font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>Planned Income</p>
              {isEditingIncome ? (
                <form onSubmit={updatePlannedIncome} className="mt-2 flex items-center gap-2">
                  <input autoFocus type="number" min="0" step="100" className="w-full text-lg py-1 px-2" value={plannedIncome} onChange={e => setPlannedIncome(e.target.value)} onBlur={updatePlannedIncome} />
                </form>
              ) : (
                <div className="group mt-2 flex cursor-pointer items-center gap-2" onClick={() => setIsEditingIncome(true)}>
                  <p className="text-2xl font-bold tracking-tight">{currency(plannedIncome)}</p>
                  <Edit2 size={14} className="text-slate-400 opacity-0 transition-opacity group-hover:opacity-100" />
                </div>
              )}
              <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>Actual: {currency(summary.income)}</p>
            </div>
            <div className="grid size-11 shrink-0 place-items-center rounded-lg bg-blue/10 text-blue">
              <WalletCards size={21} />
            </div>
          </div>
        </div>

        <Metric
          label="SIP Protected"
          value={currency(summary.sipTotal)}
          helper={`Across your ${summary.activeSipsCount} active SIP${summary.activeSipsCount === 1 ? '' : 's'}`}
          icon={ShieldCheck}
          tone="bg-mint text-teal"
        />
        <Metric
          label="Safe To Spend"
          value={currency(summary.safeSpend)}
          helper={`${currency(summary.dailyRunway)} daily runway`}
          icon={PiggyBank}
          tone="bg-amber-100 text-amber"
        />
        <Metric
          label="Budget Health"
          value={summary.overLimit ? `${summary.overLimit} over` : `${summary.atRisk} watch`}
          helper={insight}
          icon={summary.overLimit ? AlertTriangle : CheckCircle2}
          tone={summary.overLimit ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}
        />
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[380px_1fr]">
        <div className="space-y-5">
          <form onSubmit={submit} className="panel space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-bold">Add Budget</h2>
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Monthly category limit</p>
              </div>
              <Sparkles className="text-blue" size={20} />
            </div>
            <div>
              <label>Budget Month</label>
              <input type="month" value={form.month} onChange={(e) => setForm({ ...form, month: e.target.value })} required />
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
                  {categories.filter(c => c.type === 'expense').map(c => (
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
              <label>Monthly Limit</label>
              <input type="number" min="0" step="0.01" value={form.limit_amount} onChange={(e) => setForm({ ...form, limit_amount: e.target.value })} required />
            </div>
            <button className="btn-primary w-full" type="submit"><Plus size={18} /> Save Budget</button>
            <div className="flex flex-wrap gap-2">
              {budgetPresets.map((preset) => (
                <button
                  key={preset.category}
                  type="button"
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 transition hover:border-blue hover:text-blue"
                  onClick={() => applyPreset(preset)}
                >
                  {preset.category}
                </button>
              ))}
            </div>
          </form>

          <section className="panel space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-bold">SIP Guardrail</h2>
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Ring-fence investments before spending</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-xs font-semibold ${saveState === 'error' ? 'text-rose-700' : 'text-slate-500'}`} style={saveState !== 'error' ? { color: 'var(--text-muted)' } : {}}>
                  {saveState === 'saving' ? 'Saving' : saveState === 'error' ? 'Save failed' : 'Saved'}
                </span>
                {saveState === 'saving' ? <Loader2 className="animate-spin text-blue" size={18} /> : <ShieldCheck className="text-teal" size={21} />}
              </div>
            </div>
            {sipPlan.map((sip, index) => (
              <div key={index} className="rounded-lg border p-3" style={{ borderColor: 'var(--border)', background: 'var(--surface-alt)' }}>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <label className="mb-0 flex items-center gap-2 normal-case text-sm font-semibold">
                    <input
                      className="size-4 w-auto rounded border-slate-300 dark:border-slate-600"
                      type="checkbox"
                      checked={sip.active !== 0 && sip.active !== false}
                      onChange={(e) => updateSip(index, 'active', e.target.checked ? 1 : 0)}
                    />
                    Active SIP
                  </label>
                  <button
                    className="btn-danger min-w-10 px-2"
                    type="button"
                    onClick={() => removeSip(index)}
                    disabled={sipPlan.length === 1}
                    title="Delete SIP"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
                  <div>
                    <label>Name</label>
                    <input value={sip.name} onChange={(e) => updateSip(index, 'name', e.target.value)} />
                  </div>
                  <div>
                    <label>Debit Day</label>
                    <input type="number" min="1" max="31" value={sip.debit_day} onChange={(e) => updateSip(index, 'debit_day', e.target.value)} />
                  </div>
                </div>
                <div className="mt-3">
                  <label>Monthly SIP Amount</label>
                  <input type="number" min="0" step="100" value={sip.amount} onChange={(e) => updateSip(index, 'amount', e.target.value)} />
                </div>
              </div>
            ))}
            <button className="btn-ghost w-full" type="button" onClick={addSip}>
              <Plus size={17} /> Add SIP
            </button>
            <div className="rounded-lg bg-mint p-3 text-sm text-slate-700 dark:text-teal">
              <span className="font-bold">{currency(summary.sipTotal)}</span> from {summary.activeSipsCount} active SIP{summary.activeSipsCount === 1 ? '' : 's'} gets removed from spend planning first.
            </div>
          </section>
        </div>

        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold">Month View</h2>
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{currency(summary.budgeted)} planned against {currency(summary.safeSpend)} safe spend</p>
            </div>
            <input className="max-w-44" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
          </div>

          <div className="mb-4 grid gap-3 lg:grid-cols-3">
            <div className="panel flex flex-col p-4">
              <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--text-muted)' }}>
                <CalendarDays size={17} className="text-blue" />
                Days Left
              </div>
              <p className="mt-2 text-2xl font-bold">{summary.daysLeft}</p>
            </div>
            <div className={`panel flex flex-col p-4 ${summary.unassigned < 0 ? 'border-rose-200 bg-rose-50 dark:border-rose-900/50 dark:bg-rose-900/10' : ''}`}>
              <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--text-muted)' }}>
                <Flame size={17} className={summary.unassigned < 0 ? 'text-rose-700 dark:text-rose-500' : 'text-amber'} />
                Unassigned
              </div>
              <p className={`mt-2 text-2xl font-bold ${summary.unassigned < 0 ? 'text-rose-700 dark:text-rose-500' : ''}`}>{currency(summary.unassigned)}</p>
            </div>
            <div className="panel flex flex-col p-4">
              <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--text-muted)' }}>
                <Lightbulb size={17} className="text-teal" />
                Spent vs Budget
              </div>
              <p className="mt-2 text-2xl font-bold">{currency(summary.spentAgainstBudget)}</p>
            </div>
          </div>

          {budgets.length ? (
            <div className="grid gap-4 md:grid-cols-2">
              {budgets.map((budget) => {
                const over = budget.remaining < 0;
                const watch = budget.percent >= 80 && !over;
                return (
                  <div key={budget.id} className={`panel ${over ? 'border-rose-300 bg-rose-50 dark:border-rose-900/50 dark:bg-rose-900/10' : watch ? 'border-amber-200 bg-amber-50/60 dark:border-amber-900/50 dark:bg-amber-900/10' : ''}`}>
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold">{budget.category}</h3>
                          {over ? <span className="status-pill bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-400">Over</span> : null}
                          {watch ? <span className="status-pill bg-amber-100 text-amber dark:bg-amber-900/50 dark:text-amber-500">Watch</span> : null}
                        </div>
                        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{currency(budget.spent)} spent of {currency(budget.limit_amount)}</p>
                      </div>
                      <button className="btn-danger min-w-10 px-2" onClick={() => remove(budget.id)} title="Delete budget">
                        <Trash2 size={17} />
                      </button>
                    </div>
                    <ProgressBar value={budget.percent} danger={over} />
                    <div className="mt-2 flex justify-between text-sm">
                      <span className={over ? 'font-semibold text-rose-700 dark:text-rose-500' : ''} style={!over ? { color: 'var(--text-muted)' } : {}}>{Math.round(budget.percent)}%</span>
                      <span className={over ? 'font-semibold text-rose-700 dark:text-rose-500' : 'text-teal'}>
                        {over ? `${currency(Math.abs(budget.remaining))} over` : `${currency(budget.remaining)} left`}
                      </span>
                    </div>
                    <p className="mt-3 rounded-lg p-2 text-xs font-medium" style={{ background: 'var(--surface-alt)', color: 'var(--text-muted)' }}>
                      {over
                        ? `Move ${currency(Math.abs(budget.remaining))} from another category or slow this spend.`
                        : watch
                          ? 'Keep an eye here before the next weekend or big purchase.'
                          : 'Healthy room left for this category.'}
                    </p>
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
