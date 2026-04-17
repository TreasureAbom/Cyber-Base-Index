import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Eye, EyeOff, Loader2 } from 'lucide-react';

function formatApiErrorDetail(detail) {
  if (detail == null) return "Something went wrong. Please try again.";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail))
    return detail.map((e) => (e && typeof e.msg === "string" ? e.msg : JSON.stringify(e))).filter(Boolean).join(" ");
  if (detail && typeof detail.msg === "string") return detail.msg;
  return String(detail);
}

export default function Register() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setIsLoading(true);
    try {
      await register(email, password, name);
      navigate('/');
    } catch (e) {
      setError(formatApiErrorDetail(e.response?.data?.detail) || e.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] grid-pattern noise-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo/Title */}
        <div className="text-center mb-8 animate-fade-in-up">
          <h1 className="font-heading text-5xl sm:text-6xl tracking-tight text-white uppercase">
            Brain<span className="text-[#39FF14]">rot</span>
          </h1>
          <p className="font-mono text-sm text-[#A1A1AA] mt-2 tracking-wider uppercase">
            Collection Tracker
          </p>
        </div>

        {/* Register Form */}
        <div className="bg-[#111111] border-2 border-white/10 p-6 sm:p-8 animate-fade-in-up stagger-1" style={{ opacity: 0 }}>
          <h2 className="font-heading text-2xl text-white uppercase mb-6">Create Account</h2>
          
          {error && (
            <div className="bg-red-500/10 border-2 border-red-500 text-red-400 px-4 py-3 mb-6 font-mono text-sm" data-testid="register-error">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block font-mono text-xs text-[#A1A1AA] uppercase tracking-wider mb-2">
                Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-black border-2 border-white/20 text-white font-mono py-3 px-4 focus:outline-none focus:border-[#39FF14] focus:shadow-[4px_4px_0px_0px_rgba(57,255,20,1)] transition-all placeholder:text-white/30"
                placeholder="Your name"
                required
                data-testid="register-name-input"
              />
            </div>

            <div>
              <label className="block font-mono text-xs text-[#A1A1AA] uppercase tracking-wider mb-2">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-black border-2 border-white/20 text-white font-mono py-3 px-4 focus:outline-none focus:border-[#39FF14] focus:shadow-[4px_4px_0px_0px_rgba(57,255,20,1)] transition-all placeholder:text-white/30"
                placeholder="your@email.com"
                required
                data-testid="register-email-input"
              />
            </div>

            <div>
              <label className="block font-mono text-xs text-[#A1A1AA] uppercase tracking-wider mb-2">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-black border-2 border-white/20 text-white font-mono py-3 px-4 pr-12 focus:outline-none focus:border-[#39FF14] focus:shadow-[4px_4px_0px_0px_rgba(57,255,20,1)] transition-all placeholder:text-white/30"
                  placeholder="••••••••"
                  required
                  minLength={6}
                  data-testid="register-password-input"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-white transition-colors"
                  data-testid="register-toggle-password"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
              <p className="text-[#A1A1AA] text-xs mt-1 font-mono">Min 6 characters</p>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-[#39FF14] text-black font-mono font-bold uppercase px-6 py-4 border-2 border-transparent hover:bg-transparent hover:text-[#39FF14] hover:border-[#39FF14] hover:shadow-[4px_4px_0px_0px_rgba(57,255,20,1)] transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed active:translate-y-1 active:translate-x-1 active:shadow-none"
              data-testid="register-submit-button"
            >
              {isLoading ? (
                <>
                  <Loader2 className="animate-spin" size={20} />
                  Creating Account...
                </>
              ) : (
                'Create Account'
              )}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-white/10 text-center">
            <p className="text-[#A1A1AA] font-mono text-sm">
              Already have an account?{' '}
              <Link to="/login" className="text-[#FF00FF] hover:text-[#39FF14] transition-colors underline" data-testid="register-login-link">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
