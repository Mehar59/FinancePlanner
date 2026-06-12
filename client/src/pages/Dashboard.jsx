import { useEffect, useMemo, useState } from 'react';
import { Bar, Pie } from 'react-chartjs-2';
import { BarElement, CategoryScale, Chart as ChartJS, Legend, LinearScale, ArcElement, Tooltip } from 'chart.js';
import { ArrowDownRight, ArrowUpRight, Download, Landmark, Scale, TrendingUp, WalletCards } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import { api, currency, daysRemaining, progress, today } from '../lib/api.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

function Card({ label, value, icon: Icon, tone }) {
  return (
    <div className="metric-card">
      <div className="relative z-10 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight">{value}</p>
        </div>
        {Icon && <div className={`grid size-11 place-items-center rounded-lg ${tone}`}><Icon size={22} /></div>}
      </div>
    </div>
  );
}

function MiniStat({ label, income, expense }) {
  return (
    <div className="panel">
      <p className="text-xs font-bold uppercase mb-3" style={{ color: 'var(--text-muted)' }}>{label}</p>
      <div className="grid grid-cols-2 gap-3">
        <div><p className="text-xs" style={{ color: 'var(--text-muted)' }}>Income</p><p className="text-lg font-bold text-teal">{currency(income)}</p></div>
        <div><p className="text-xs" style={{ color: 'var(--text-muted)' }}>Expense</p><p className="text-lg font-bold text-amber">{currency(expense)}</p></div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState(today());
  const b = data?.outstanding_balances;

  useEffect(() => { api.get('/dashboard').then(r => setData(r.data)); }, []);

  const barData = useMemo(() => ({
    labels: data?.monthly?.map(r => r.month) || [],
    datasets: [
      { label: 'Income', data: data?.monthly?.map(r => r.income) || [], backgroundColor: '#0f766e' },
      { label: 'Expense', data: data?.monthly?.map(r => r.expense) || [], backgroundColor: '#d97706' },
    ],
  }), [data]);

  const pieData = useMemo(() => ({
    labels: data?.expenseByCategory?.map(r => r.category) || [],
    datasets: [{ data: data?.expenseByCategory?.map(r => r.total) || [], backgroundColor: ['#2563eb','#0f766e','#d97706','#be123c','#475569','#7c3aed','#059669','#e11d48'] }],
  }), [data]);

  const chartOpts = { maintainAspectRatio: false, responsive: true, plugins: { legend: { position: 'bottom', labels: { color: 'var(--text)' } } } };

  function exportCSV() {
    const params = new URLSearchParams();
    if (startDate) params.set('start_date', startDate);
    if (endDate) params.set('end_date', endDate);
    window.open(`/api/export/csv?${params.toString()}`, '_blank');
  }

  return (
    <>
      <PageHeader title="Financial Overview" subtitle="Your complete command center — income, expenses, accounts, investments, and outstanding balances." />

      {/* Top metric cards */}
      <div className="grid gap-4 grid-cols-2 xl:grid-cols-4">
        <Card label="Net Cash" value={currency(data?.net_balance)} icon={WalletCards} tone="bg-blue/10 text-blue" />
        <Card label="Balance After Investment" value={currency(data?.balance_after_investment)} icon={TrendingUp} tone="bg-mint text-teal" />
        <Card label="Total Invested" value={currency(data?.total_invested)} icon={Landmark} tone="bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200" />
        <Card label="Investment Value" value={currency(data?.investment_value)} icon={ArrowUpRight} tone="bg-amber-100 text-amber" />
      </div>

      {/* Time-based cashflow */}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <MiniStat label={`This Month (${data?.this_month?.month || '—'})`} income={data?.this_month?.income} expense={data?.this_month?.expense} />
        <MiniStat label={`Last Month (${data?.last_month?.month || '—'})`} income={data?.last_month?.income} expense={data?.last_month?.expense} />
        <MiniStat label="Past 3 Months" income={data?.past_3_months?.income} expense={data?.past_3_months?.expense} />
      </div>

      {/* Outstanding balances */}
      <div className="mt-6 grid gap-4 sm:grid-cols-4">
        <div className="panel">
          <p className="text-xs font-bold uppercase" style={{ color: 'var(--text-muted)' }}>Receivable (Lent)</p>
          <p className="mt-2 text-xl font-bold text-teal">{currency(b?.pending_lent)}</p>
        </div>
        <div className="panel">
          <p className="text-xs font-bold uppercase" style={{ color: 'var(--text-muted)' }}>Payable (Borrowed)</p>
          <p className="mt-2 text-xl font-bold text-amber">{currency(b?.pending_borrowed)}</p>
        </div>
        <div className="panel">
          <p className="text-xs font-bold uppercase" style={{ color: 'var(--text-muted)' }}>Overdue</p>
          <p className="mt-2 text-xl font-bold text-rose-600">{b?.overdue_count || 0}</p>
        </div>
        <div className="panel flex items-center gap-2 text-sm" style={{ color: 'var(--text-muted)' }}>
          <Scale size={17} className="text-blue shrink-0" /> Settle balances before they affect your plan.
        </div>
      </div>

      {/* Charts */}
      <div className="mt-6 grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <div className="panel">
          <h2 className="mb-4 section-title">Income vs Expense</h2>
          <div className="h-72 sm:h-80"><Bar data={barData} options={chartOpts} /></div>
        </div>
        <div className="panel">
          <h2 className="mb-4 section-title">Expense by Category</h2>
          <div className="h-72 sm:h-80"><Pie data={pieData} options={chartOpts} /></div>
        </div>
      </div>

      {/* Goals + Export */}
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="panel">
          <h2 className="mb-4 section-title">Savings Goals</h2>
          <div className="space-y-4">
            {(data?.goals || []).map(goal => {
              const pct = progress(goal.current_amount, goal.target_amount);
              return (
                <div key={goal.id}>
                  <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                    <span className="font-semibold">{goal.name}</span>
                    <span style={{ color: 'var(--text-muted)' }}>{pct}%</span>
                  </div>
                  <ProgressBar value={pct} />
                  <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>{currency(goal.current_amount)} of {currency(goal.target_amount)} | {daysRemaining(goal.target_date)} days left</p>
                </div>
              );
            })}
            {!data?.goals?.length && <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No active goals yet.</p>}
          </div>
        </div>
        <div className="panel">
          <h2 className="mb-4 section-title">Export Transactions</h2>
          <p className="text-sm mb-4" style={{ color: 'var(--text-muted)' }}>Download your complete ledger as CSV. Select a date range or export everything.</p>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div><label>From</label><input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} /></div>
            <div><label>To</label><input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} /></div>
          </div>
          <button className="btn-primary w-full" onClick={exportCSV}><Download size={18} /> Export CSV</button>
        </div>
      </div>
    </>
  );
}
