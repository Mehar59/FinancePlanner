import { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { Lock, Loader2, CheckCircle2 } from 'lucide-react';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!token) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white dark:bg-slate-950 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-8 text-center">
          <h1 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-2">Invalid Link</h1>
          <p className="text-slate-500 dark:text-slate-400 mb-6">This password reset link is invalid or has expired.</p>
          <Link to="/forgot-password" className="text-blue font-semibold hover:underline">Request a new link</Link>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setStatus('');
    setLoading(true);
    try {
      const res = await api.post('/auth/reset-password', { token, password });
      setStatus(res.data.message);
      setTimeout(() => navigate('/login'), 3000);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to reset password. Link may be expired.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-950 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-8">
        <div className="text-center mb-8">
          <div className="size-12 rounded-xl bg-blue text-white grid place-items-center font-bold mx-auto mb-4">
            <Lock size={24} />
          </div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Create New Password</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">Enter your new strong password below.</p>
        </div>

        {error && <div className="mb-6 p-3 bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-sm rounded-lg border border-red-100 dark:border-red-900/50">{error}</div>}
        
        {status ? (
          <div className="text-center space-y-6">
            <div className="p-4 bg-teal/10 text-teal border border-teal/20 rounded-xl flex items-center justify-center gap-3">
              <CheckCircle2 className="shrink-0" />
              <p className="text-sm font-medium">{status}</p>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400">Redirecting to login...</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">New Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 text-slate-400" size={18} />
                <input 
                  type="password" 
                  required 
                  minLength={6}
                  value={password} 
                  onChange={e => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent focus:border-blue focus:ring-1 focus:ring-blue outline-none transition" 
                  placeholder="••••••••"
                />
              </div>
            </div>
            
            <button disabled={loading} type="submit" className="w-full bg-blue text-white py-3 rounded-xl font-bold shadow-sm hover:bg-blue/90 transition flex justify-center items-center gap-2 mt-2 disabled:opacity-70">
              {loading ? <Loader2 className="animate-spin" size={20} /> : 'Save New Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
