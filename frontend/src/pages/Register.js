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
    if (password.length < 6) { setError('Password must be at least 6 characters'); return; }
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
    <div className="min-h-screen cyber-bg grid-pattern noise-bg scanlines flex items-center justify-center p-4 relative">
      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-10 animate-fade-in-up">
          <h1 className="font-heading text-4xl sm:text-5xl tracking-wider text-white uppercase">
            Cyber <span className="text-[#00d4ff]">Base</span>
          </h1>
          <div className="h-px w-32 mx-auto mt-3 bg-gradient-to-r from-transparent via-[#00d4ff] to-transparent" />
          <p className="font-mono text-xs text-[#64748b] mt-3 tracking-[0.3em] uppercase">Create Account</p>
        </div>

        <div className="neon-card p-6 sm:p-8 animate-fade-in-up stagger-1 animate-border-glow" style={{ opacity: 0 }}>
          <h2 className="font-heading text-lg text-[#00d4ff] uppercase tracking-wider mb-6">Register</h2>

          {error && (
            <div className="bg-red-500/5 border border-red-500/40 text-red-400 px-4 py-3 mb-6 font-mono text-sm" data-testid="register-error">{error}</div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block font-mono text-[10px] text-[#64748b] uppercase tracking-[0.2em] mb-2">Name</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)}
                className="cyber-input" placeholder="Your name" required data-testid="register-name-input" />
            </div>
            <div>
              <label className="block font-mono text-[10px] text-[#64748b] uppercase tracking-[0.2em] mb-2">Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                className="cyber-input" placeholder="your@email.com" required data-testid="register-email-input" />
            </div>
            <div>
              <label className="block font-mono text-[10px] text-[#64748b] uppercase tracking-[0.2em] mb-2">Password</label>
              <div className="relative">
                <input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)}
                  className="cyber-input pr-12" placeholder="Min 6 characters" required data-testid="register-password-input" />
                <button type="button" onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748b] hover:text-[#00d4ff] transition-colors"
                  data-testid="register-toggle-password">
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={isLoading}
              className="w-full bg-[#00d4ff] text-[#030712] font-heading uppercase tracking-wider text-sm px-6 py-3.5 hover:bg-[#00b8db] hover:shadow-[0_0_25px_rgba(0,212,255,0.3)] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              data-testid="register-submit-button">
              {isLoading ? (<><Loader2 className="animate-spin inline mr-2" size={18} />Creating...</>) : 'Initialize Account'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#00d4ff]/10 text-center">
            <p className="text-[#64748b] font-mono text-xs">
              Already have an account?{' '}
              <Link to="/login" className="text-[#00d4ff] hover:text-white transition-colors" data-testid="register-login-link">Sign in</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
