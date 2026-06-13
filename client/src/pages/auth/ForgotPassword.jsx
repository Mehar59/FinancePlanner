import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { Mail, Loader2, ArrowRight, CheckCircle2 } from 'lucide-react';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setStatus('');
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setStatus(res.data.message);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to send reset link.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-950 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-8">
        <div className="text-center mb-8">
          <div className="size-12 rounded-xl bg-blue text-white grid place-items-center font-bold mx-auto mb-4">
            <Mail size={24} />
          </div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Reset Password</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">Enter your email and we'll send you a reset link.</p>
        </div>

        {error && <div className="mb-6 p-3 bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-sm rounded-lg border border-red-100 dark:border-red-900/50">{error}</div>}
        
        {status ? (
          <div className="text-center space-y-6">
            <div className="p-4 bg-teal/10 text-teal border border-teal/20 rounded-xl flex items-start gap-3 text-left">
              <CheckCircle2 className="shrink-0 mt-0.5" />
              <p className="text-sm font-medium">{status}</p>
            </div>
            <Link to="/login" className="text-blue font-semibold hover:underline inline-block">&larr; Back to login</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Email address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 text-slate-400" size={18} />
                <input 
                  type="email" 
                  required 
                  value={email} 
                  onChange={e => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent focus:border-blue focus:ring-1 focus:ring-blue outline-none transition" 
                  placeholder="you@example.com"
                />
              </div>
            </div>
            
            <button disabled={loading} type="submit" className="w-full bg-blue text-white py-3 rounded-xl font-bold shadow-sm hover:bg-blue/90 transition flex justify-center items-center gap-2 mt-2 disabled:opacity-70">
              {loading ? <Loader2 className="animate-spin" size={20} /> : <>Send Reset Link <ArrowRight size={18} /></>}
            </button>
            <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
              Remember your password? <Link to="/login" className="text-blue font-semibold hover:underline">Sign in</Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
