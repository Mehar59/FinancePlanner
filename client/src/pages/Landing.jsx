import { Link } from 'react-router-dom';
import Ferrofluid from '../components/Ferrofluid.jsx';
import { ArrowRight, ShieldCheck, Sparkles, TrendingUp, Wallet, CheckCircle2 } from 'lucide-react';

export default function Landing() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 flex flex-col font-sans">
      
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 backdrop-blur-md bg-white/70 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="size-8 rounded-lg bg-blue text-white grid place-items-center font-bold">C</div>
            <span className="font-bold text-lg tracking-tight">Capital Compass</span>
          </div>
          <div className="flex items-center gap-4 font-semibold text-sm">
            <Link to="/login" className="hover:text-blue transition">Sign In</Link>
            <Link to="/register" className="bg-blue text-white px-4 py-2 rounded-lg shadow-sm hover:bg-blue/90 transition">
              Get Started
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 lg:pt-48 lg:pb-32 overflow-hidden flex-1 flex flex-col justify-center">
        {/* Ferrofluid Background Element */}
        <div className="absolute top-0 left-0 w-full h-full opacity-30 dark:opacity-40 pointer-events-none" style={{ mixBlendMode: 'screen' }}>
          <Ferrofluid
            colors={["#2563eb", "#0ea5e9", "#14b8a6"]}
            speed={0.3}
            scale={1.2}
            turbulence={1.5}
            fluidity={0.2}
            rimWidth={0.5}
            sharpness={2.0}
            shimmer={1.5}
            glow={3}
            flowDirection="down"
            opacity={0.8}
            mouseInteraction={true}
            mouseStrength={1.5}
            mouseRadius={0.4}
          />
        </div>

        <div className="max-w-4xl mx-auto px-6 relative z-10 text-center">
          <h1 className="text-5xl lg:text-7xl font-extrabold tracking-tight mb-6 bg-gradient-to-r from-blue via-teal to-blue text-transparent bg-clip-text">
            The Ultimate Set-it-and-Forget-it Financial Suite
          </h1>
          <p className="text-lg lg:text-xl text-slate-600 dark:text-slate-400 mb-10 max-w-2xl mx-auto leading-relaxed">
            Stop manually logging every penny. Capital Compass automates your subscriptions, tracks your loans, and ring-fences your investments before you can spend them.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link to="/register" className="w-full sm:w-auto bg-blue text-white px-8 py-3.5 rounded-xl font-bold shadow-lg shadow-blue/20 hover:shadow-blue/40 transition flex items-center justify-center gap-2 text-lg">
              Start Planning Free <ArrowRight size={20} />
            </Link>
            <Link to="/login" className="w-full sm:w-auto bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 px-8 py-3.5 rounded-xl font-bold shadow-sm hover:border-slate-300 dark:hover:border-slate-600 transition flex items-center justify-center text-lg">
              Sign In to Dashboard
            </Link>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="bg-white dark:bg-slate-950 py-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl lg:text-4xl font-bold mb-4">Everything you need to master your money</h2>
            <p className="text-slate-500 dark:text-slate-400 max-w-2xl mx-auto">Built for the Indian financial landscape, completely secure, and beautifully simple.</p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            <FeatureCard 
              icon={ShieldCheck} 
              color="text-teal" 
              bg="bg-teal/10"
              title="SIP Guardrails" 
              desc="We automatically ring-fence your monthly mutual fund and investment amounts from your 'Safe to Spend' balance. Pay yourself first." 
            />
            <FeatureCard 
              icon={TrendingUp} 
              color="text-amber" 
              bg="bg-amber-100 dark:bg-amber-900/30"
              title="Receivables & EMIs" 
              desc="Lent money to a friend? Got a Car Loan? We automatically track outstanding balances, calculate interest, and deduct EMIs." 
            />
            <FeatureCard 
              icon={Sparkles} 
              color="text-blue" 
              bg="bg-blue/10"
              title="Automated Engine" 
              desc="Set your salary, rent, and Netflix subscriptions once. Our catch-up engine logs them automatically on the right date, every month." 
            />
            <FeatureCard 
              icon={Wallet} 
              color="text-rose-500" 
              bg="bg-rose-50 dark:bg-rose-900/30"
              title="Unified Ledger" 
              desc="Move money between Bank and Cash accounts effortlessly without skewing your Profit & Loss statements." 
            />
            <FeatureCard 
              icon={CheckCircle2} 
              color="text-indigo-500" 
              bg="bg-indigo-50 dark:bg-indigo-900/30"
              title="Smart Search" 
              desc="Tag transactions like #GoaTrip and instantly see exactly how much you spent across all categories and accounts." 
            />
            <div className="panel flex flex-col justify-center items-center text-center p-8 bg-slate-50 dark:bg-slate-900 border-dashed border-2 border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-lg mb-2">And much more...</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">Dark mode, CSV exports, Goal tracking, and deep Analytics.</p>
              <Link to="/register" className="text-blue font-semibold hover:underline">Create an account &rarr;</Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="py-8 text-center text-sm text-slate-500 dark:text-slate-500 bg-white dark:bg-slate-950 border-t border-slate-100 dark:border-slate-900">
        <p>&copy; {new Date().getFullYear()} Capital Compass. Built with precision.</p>
      </footer>
    </div>
  );
}

function FeatureCard({ icon: Icon, title, desc, color, bg }) {
  return (
    <div className="panel p-8 hover:shadow-lg transition-shadow duration-300">
      <div className={`size-12 rounded-xl ${bg} ${color} grid place-items-center mb-6`}>
        <Icon size={24} />
      </div>
      <h3 className="text-xl font-bold mb-3">{title}</h3>
      <p className="text-slate-600 dark:text-slate-400 leading-relaxed text-sm">{desc}</p>
    </div>
  );
}
