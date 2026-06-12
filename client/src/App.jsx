import { NavLink, Route, Routes } from 'react-router-dom';
import { BarChart3, CircleDollarSign, CreditCard, Landmark, Scale, Target, WalletCards } from 'lucide-react';
import Dashboard from './pages/Dashboard.jsx';
import Transactions from './pages/Transactions.jsx';
import Budgets from './pages/Budgets.jsx';
import Goals from './pages/Goals.jsx';
import Investments from './pages/Investments.jsx';
import Receivables from './pages/Receivables.jsx';

const navItems = [
  { to: '/', label: 'Dashboard', icon: BarChart3 },
  { to: '/transactions', label: 'Transactions', icon: CreditCard },
  { to: '/budgets', label: 'Budgets', icon: CircleDollarSign },
  { to: '/goals', label: 'Goals', icon: Target },
  { to: '/investments', label: 'Investments', icon: Landmark },
  { to: '/receivables', label: 'Receivables', icon: Scale },
];

function Layout() {
  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-72 border-r border-slate-200/80 bg-white/90 px-4 py-5 shadow-sm shadow-slate-200/70 backdrop-blur lg:block">
        <div className="mb-8 flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="grid size-11 place-items-center rounded-lg bg-blue text-white shadow-sm shadow-blue/30">
            <WalletCards size={24} />
          </div>
          <div>
            <p className="text-lg font-bold">Capital Compass</p>
            <p className="text-xs font-medium text-slate-500">Personal wealth dashboard</p>
          </div>
        </div>
        <nav className="space-y-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                  isActive ? 'bg-blue text-white shadow-sm shadow-blue/20' : 'text-slate-600 hover:bg-slate-100 hover:text-ink'
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="lg:pl-72">
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
          <div className="flex items-center gap-3">
            <WalletCards className="text-blue" />
            <span className="font-bold">Capital Compass</span>
          </div>
          <nav className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${
                    isActive ? 'bg-blue text-white' : 'border border-slate-200 bg-white text-slate-600'
                  }`
                }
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
