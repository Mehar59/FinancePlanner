import { useEffect, useState } from 'react';
import { NavLink, Route, Routes, Navigate } from 'react-router-dom';
import { BarChart3, CircleDollarSign, CreditCard, Landmark, Moon, Scale, Sun, Target, Wallet, WalletCards, LogOut } from 'lucide-react';
import Dashboard from './pages/Dashboard.jsx';
import Transactions from './pages/Transactions.jsx';
import Budgets from './pages/Budgets.jsx';
import Goals from './pages/Goals.jsx';
import Investments from './pages/Investments.jsx';
import Receivables from './pages/Receivables.jsx';
import Accounts from './pages/Accounts.jsx';
import Landing from './pages/Landing.jsx';
import Login from './pages/auth/Login.jsx';
import Register from './pages/auth/Register.jsx';
import ForgotPassword from './pages/auth/ForgotPassword.jsx';
import ResetPassword from './pages/auth/ResetPassword.jsx';
import { useAuth } from './contexts/AuthContext.jsx';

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

function ProtectedLayout({ children }) {
  const { user, logout } = useAuth();
  
  if (!user) {
    return <Navigate to="/login" replace />;
  }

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
            <p className="text-xs font-medium truncate w-32" style={{ color: 'var(--text-muted)' }}>{user.name}</p>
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
        <div className="mt-4 pt-4 flex items-center justify-between" style={{ borderTop: '1px solid var(--border)' }}>
          <button onClick={logout} className="flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-red-500 transition px-2">
            <LogOut size={18} /> Logout
          </button>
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
            <div className="flex items-center gap-2">
              <button onClick={logout} className="p-2 text-slate-500"><LogOut size={18}/></button>
              <ThemeToggle />
            </div>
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
          {children}
        </div>
      </main>
    </div>
  );
}

function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to="/" replace /> : <Register />} />
      <Route path="/forgot-password" element={user ? <Navigate to="/" replace /> : <ForgotPassword />} />
      <Route path="/reset-password" element={user ? <Navigate to="/" replace /> : <ResetPassword />} />
      
      <Route path="/" element={user ? <ProtectedLayout><Dashboard /></ProtectedLayout> : <Landing />} />
      <Route path="/accounts" element={<ProtectedLayout><Accounts /></ProtectedLayout>} />
      <Route path="/transactions" element={<ProtectedLayout><Transactions /></ProtectedLayout>} />
      <Route path="/budgets" element={<ProtectedLayout><Budgets /></ProtectedLayout>} />
      <Route path="/goals" element={<ProtectedLayout><Goals /></ProtectedLayout>} />
      <Route path="/investments" element={<ProtectedLayout><Investments /></ProtectedLayout>} />
      <Route path="/receivables" element={<ProtectedLayout><Receivables /></ProtectedLayout>} />
    </Routes>
  );
}

export default App;
