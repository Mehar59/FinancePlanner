import { useEffect, useState } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import { BarChart3, CircleDollarSign, CreditCard, Landmark, Moon, Scale, Sun, Target, Wallet, WalletCards } from 'lucide-react';
import Dashboard from './pages/Dashboard.jsx';
import Transactions from './pages/Transactions.jsx';
import Budgets from './pages/Budgets.jsx';
import Goals from './pages/Goals.jsx';
import Investments from './pages/Investments.jsx';
import Receivables from './pages/Receivables.jsx';
import Accounts from './pages/Accounts.jsx';

const navItems = [
  { to: '/', label: 'Dashboard', icon: BarChart3 },
  { to: '/accounts', label: 'Accounts', icon: Wallet },
  { to: '/transactions', label: 'Transactions', icon: CreditCard },
  { to: '/budgets', label: 'Budgets', icon: CircleDollarSign },
  { to: '/goals', label: 'Goals', icon: Target },
  { to: '/investments', label: 'Investments', icon: Landmark },
  { to: '/receivables', label: 'Receivables', icon: Scale },
];

function ThemeToggle() {
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.body.classList.toggle('dark-bg', dark);
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }, [dark]);

  return (
    <button onClick={() => setDark(!dark)} className="btn-ghost min-w-10 px-2" title="Toggle theme">
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

function Layout() {
  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col px-4 py-5 shadow-sm backdrop-blur lg:flex" style={{ background: 'var(--surface)', borderRight: '1px solid var(--border)' }}>
        <div className="mb-6 flex items-center gap-3 rounded-lg p-3" style={{ background: 'var(--surface-alt)', border: '1px solid var(--border)' }}>
          <div className="grid size-10 place-items-center rounded-lg bg-blue text-white shadow-sm shadow-blue/30">
            <WalletCards size={22} />
          </div>
          <div>
            <p className="text-base font-bold">Capital Compass</p>
            <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>Personal finance suite</p>
          </div>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${isActive ? 'bg-blue text-white shadow-sm shadow-blue/20' : 'hover:opacity-80'}`
              }
              style={({ isActive }) => isActive ? {} : { color: 'var(--text-muted)' }}
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-4 pt-4" style={{ borderTop: '1px solid var(--border)' }}>
          <ThemeToggle />
        </div>
      </aside>

      <main className="lg:pl-64">
        {/* Mobile header */}
        <header className="sticky top-0 z-10 px-4 py-3 backdrop-blur lg:hidden" style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <WalletCards className="text-blue" />
              <span className="font-bold">Capital Compass</span>
            </div>
            <ThemeToggle />
          </div>
          <nav className="mt-3 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${isActive ? 'bg-blue text-white' : ''}`
                }
                style={({ isActive }) => isActive ? {} : { border: '1px solid var(--border)', color: 'var(--text-muted)' }}
              >
                <Icon size={15} />
                {label}
              </NavLink>
            ))}
          </nav>
        </header>
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/accounts" element={<Accounts />} />
            <Route path="/transactions" element={<Transactions />} />
            <Route path="/budgets" element={<Budgets />} />
            <Route path="/goals" element={<Goals />} />
            <Route path="/investments" element={<Investments />} />
            <Route path="/receivables" element={<Receivables />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}

export default Layout;
