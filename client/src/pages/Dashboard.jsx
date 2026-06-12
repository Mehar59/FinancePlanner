import { useEffect, useMemo, useState } from 'react';
import { Bar, Pie } from 'react-chartjs-2';
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  ArcElement,
  Tooltip,
} from 'chart.js';
import { ArrowDownRight, ArrowUpRight, Landmark, Scale, WalletCards } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import { api, currency, daysRemaining, progress } from '../lib/api.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

function SummaryCard({ label, value, icon: Icon, tone }) {
  return (
    <div className="metric-card">
      <div className="relative z-10 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight">{value}</p>
        </div>
        <div className={`grid size-11 place-items-center rounded-lg ${tone}`}>
          <Icon size={22} />
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const balances = data?.outstanding_balances;

  useEffect(() => {
    api.get('/dashboard').then((res) => setData(res.data));
  }, []);

  const barData = useMemo(() => ({
    labels: data?.monthly?.map((row) => row.month) || [],
    datasets: [
      { label: 'Income', data: data?.monthly?.map((row) => row.income) || [], backgroundColor: '#0f766e' },
      { label: 'Expense', data: data?.monthly?.map((row) => row.expense) || [], backgroundColor: '#d97706' },
    ],
  }), [data]);

  const pieData = useMemo(() => ({
    labels: data?.expenseByCategory?.map((row) => row.category) || [],
    datasets: [{
      data: data?.expenseByCategory?.map((row) => row.total) || [],
      backgroundColor: ['#2563eb', '#0f766e', '#d97706', '#be123c', '#475569', '#7c3aed'],
    }],
  }), [data]);

  const chartOptions = { maintainAspectRatio: false, responsive: true, plugins: { legend: { position: 'bottom' } } };

  return (
    <>
      <PageHeader title="Financial Overview" subtitle="A focused command center for income, expenses, budgets, goals, investments, and outstanding balances." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="Total Income" value={currency(data?.total_income)} icon={ArrowUpRight} tone="bg-mint text-teal" />
        <SummaryCard label="Total Expense" value={currency(data?.total_expense)} icon={ArrowDownRight} tone="bg-amber-100 text-amber" />
        <SummaryCard label="Net Balance" value={currency(data?.net_balance)} icon={WalletCards} tone="bg-blue/10 text-blue" />
        <SummaryCard label="Investment Value" value={currency(data?.investment_value)} icon={Landmark} tone="bg-slate-100 text-ink" />
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <div className="panel">
          <h2 className="mb-4 section-title">Income vs Expense</h2>
          <div className="h-80">
            <Bar data={barData} options={chartOptions} />
          </div>
        </div>
        <div className="panel">
          <h2 className="mb-4 section-title">Expense by Category</h2>
          <div className="h-80">
            <Pie data={pieData} options={chartOptions} />
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="panel">
          <h2 className="mb-4 section-title">Savings Goals</h2>
          <div className="space-y-4">
            {(data?.goals || []).map((goal) => {
              const pct = progress(goal.current_amount, goal.target_amount);
              return (
                <div key={goal.id}>
                  <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                    <span className="font-semibold">{goal.name}</span>
                    <span className="text-slate-500">{pct}%</span>
                  </div>
                  <ProgressBar value={pct} />
                  <p className="mt-1 text-xs text-slate-500">
                    {currency(goal.current_amount)} of {currency(goal.target_amount)} | {daysRemaining(goal.target_date)} days left
                  </p>
                </div>
              );
            })}
            {!data?.goals?.length ? <p className="text-sm text-slate-500">No active goals yet.</p> : null}
          </div>
        </div>
        <div className="panel">
          <h2 className="mb-4 section-title">Outstanding Balances</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg bg-mint p-4">
              <p className="text-sm text-slate-600">Receivable</p>
              <p className="mt-2 text-xl font-bold text-teal">{currency(balances?.pending_lent)}</p>
            </div>
            <div className="rounded-lg bg-amber-100 p-4">
              <p className="text-sm text-slate-600">Payable</p>
              <p className="mt-2 text-xl font-bold text-amber">{currency(balances?.pending_borrowed)}</p>
            </div>
            <div className="rounded-lg bg-rose-50 p-4">
              <p className="text-sm text-slate-600">Overdue</p>
              <p className="mt-2 text-xl font-bold text-rose-700">{balances?.overdue_count || 0}</p>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
            <Scale size={17} className="text-blue" />
            Keep receivables and payables settled before they affect your monthly plan.
          </div>
        </div>
      </div>
    </>
  );
}
