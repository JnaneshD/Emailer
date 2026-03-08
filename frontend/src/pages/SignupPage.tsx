import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/contexts/ToastContext';

export function SignupPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<1 | 2>(1); // 1 = Signup, 2 = OTP
  const [loading, setLoading] = useState(false);
  
  const { signup, verifyOtp, authenticated, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  if (!authLoading && authenticated) {
    navigate('/', { replace: true });
  }

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) return;
    setLoading(true);
    try {
      await signup(email, password);
      showToast('success', 'OTP sent to your email.');
      setStep(2);
    } catch (err: any) {
      showToast('error', err.message || 'Failed to sign up.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp.trim()) return;
    setLoading(true);
    try {
      await verifyOtp(email, otp);
      showToast('success', 'Account created! You can now log in.');
      navigate('/login');
    } catch (err: any) {
      showToast('error', err.message || 'Invalid OTP.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-4">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-violet-500/10 rounded-full blur-3xl" />
      </div>

      <div className="relative w-full max-w-md animate-fade-in">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg mb-4">
            <span className="text-3xl">🏅</span>
          </div>
          <h1 className="text-2xl font-bold text-white">
            {step === 1 ? 'Create an Account' : 'Verify Email'}
          </h1>
          <p className="text-slate-400 mt-1 text-sm">
            {step === 1 ? 'Sign up to celebrate your colleagues' : 'Enter the OTP sent to your email'}
          </p>
        </div>

        <div className="bg-white/10 backdrop-blur border border-white/20 rounded-2xl p-8 shadow-2xl">
          {step === 1 ? (
            <form onSubmit={handleSignup} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-slate-200 mb-2">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="name@oracle.com"
                  className="w-full px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder-slate-400
                             focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  disabled={loading}
                  required
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-200 mb-2">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Create a password (min 6 chars)"
                  className="w-full px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder-slate-400
                             focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  disabled={loading}
                  required
                  minLength={6}
                />
              </div>
              <button
                type="submit"
                disabled={loading || !email || password.length < 6}
                className="w-full py-3 px-6 rounded-xl font-semibold text-white
                           bg-gradient-to-r from-indigo-500 to-violet-600
                           hover:from-indigo-400 hover:to-violet-500
                           disabled:opacity-50 disabled:cursor-not-allowed
                           transition-all shadow-lg"
              >
                {loading ? 'Sending OTP...' : 'Send OTP →'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-5">
              <div className="text-sm text-slate-300 text-center mb-4">
                Code sent to <strong>{email}</strong>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-200 mb-2">OTP Code</label>
                <input
                  type="text"
                  value={otp}
                  onChange={e => setOtp(e.target.value)}
                  placeholder="123456"
                  maxLength={6}
                  className="w-full px-4 py-3 text-center text-xl tracking-widest rounded-xl bg-white/10 border border-white/20 text-white placeholder-slate-400
                             focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  disabled={loading}
                  required
                  autoFocus
                />
              </div>
              <button
                type="submit"
                disabled={loading || otp.length !== 6}
                className="w-full py-3 px-6 rounded-xl font-semibold text-white
                           bg-gradient-to-r from-emerald-500 to-emerald-700
                           hover:from-emerald-400 hover:to-emerald-600
                           disabled:opacity-50 disabled:cursor-not-allowed
                           transition-all shadow-lg"
              >
                {loading ? 'Verifying...' : 'Verify & Create Account ✓'}
              </button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-white/10 text-center">
            <span className="text-xs text-slate-400">Already have an account? </span>
            <Link to="/login" className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
