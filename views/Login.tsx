
import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { 
  Loader2, 
  Lock, 
  Mail, 
  AlertCircle, 
  CheckCircle2, 
  ShieldCheck, 
  Fingerprint, 
  Eye, 
  EyeOff, 
  ShieldAlert, 
  Activity,
  Cpu, 
  User as UserIcon, 
  X, 
  ArrowRight,
  ShieldHalf,
  ChevronRight
} from 'lucide-react';

interface SavedAccount {
  email: string;
  lastLogin: number;
}

interface LoginProps {
  onSuccess: () => void;
}

const Login: React.FC<LoginProps> = ({ onSuccess }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [securityStatus, setSecurityStatus] = useState('Standby');
  const [savedAccounts, setSavedAccounts] = useState<SavedAccount[]>([]);
  const [view, setView] = useState<'pick' | 'form'>('form');

  useEffect(() => {
    const accountsJson = localStorage.getItem('different_app_saved_accounts');
    if (accountsJson) {
      try {
        const parsed = JSON.parse(accountsJson) as SavedAccount[];
        const sorted = parsed.sort((a, b) => b.lastLogin - a.lastLogin);
        setSavedAccounts(sorted);
        if (sorted.length > 0) {
          setView('pick');
        }
      } catch (e) {
        console.error("Failed to parse saved accounts");
      }
    }
    
    const savedEmail = localStorage.getItem('hub_remember_email');
    if (savedEmail && !accountsJson) {
      setEmail(savedEmail);
    }
    
    setSecurityStatus('Operational');
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setIsSuccess(false);
    setSecurityStatus('Authenticating...');

    try {
      // Restriction: Only specifically authorized users can log in
      const allowedEmails = ['rachko8@gmail.com'];
      if (!allowedEmails.includes(email.toLowerCase())) {
        throw new Error("Access Denied: Your account is not authorized to access this panel.");
      }

      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authError) {
        if (authError.message?.includes('fetch')) {
          throw new Error("Network connection failure. Please check your internet connection and ensure the database is reachable.");
        }
        throw authError;
      }

      if (rememberMe) {
        const updatedAccounts = [...savedAccounts];
        const existingIdx = updatedAccounts.findIndex(a => a.email === email);
        if (existingIdx > -1) {
          updatedAccounts[existingIdx].lastLogin = Date.now();
        } else {
          updatedAccounts.push({ email, lastLogin: Date.now() });
        }
        const finalAccounts = updatedAccounts.sort((a, b) => b.lastLogin - a.lastLogin).slice(0, 3);
        localStorage.setItem('different_app_saved_accounts', JSON.stringify(finalAccounts));
        localStorage.setItem('hub_remember_email', email);
      }

      setIsSuccess(true);
      setSecurityStatus('Verified');
      setLoading(false);
      
      setTimeout(() => {
        onSuccess();
      }, 600);

    } catch (err: any) {
      setError(err.message);
      setLoading(false);
      setSecurityStatus('Access Denied');
    }
  };

  const selectAccount = (acc: SavedAccount) => {
    setEmail(acc.email);
    setView('form');
  };

  const removeAccount = (e: React.MouseEvent, emailToRemove: string) => {
    e.stopPropagation();
    const updated = savedAccounts.filter(a => a.email !== emailToRemove);
    setSavedAccounts(updated);
    localStorage.setItem('different_app_saved_accounts', JSON.stringify(updated));
    if (updated.length === 0) setView('form');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 w-full font-['Inter'] relative overflow-hidden">
      {/* Background Decorative Accents */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-100/50 rounded-full blur-[100px] translate-x-1/2 -translate-y-1/2 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-emerald-50 rounded-full blur-[80px] -translate-x-1/2 translate-y-1/2 pointer-events-none" />

      <div className="max-w-[440px] w-full animate-in fade-in slide-in-from-bottom-4 duration-700 relative z-10">
        <div className="flex flex-col items-center text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-white border border-slate-200 rounded-[1.5rem] text-indigo-600 shadow-xl shadow-indigo-100/50 mb-6">
            <ShieldCheck size={32} />
          </div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tighter uppercase mb-2 text-center w-full">Admin Dashboard</h1>
          <div className="flex items-center justify-center gap-2 w-full">
            <div className="px-3 py-1 bg-white border border-slate-200 rounded-full flex items-center gap-2 shadow-sm">
              <div className={`w-1.5 h-1.5 rounded-full ${isSuccess ? 'bg-emerald-500' : 'bg-indigo-500'} animate-pulse`} />
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{isSuccess ? 'Success' : 'Ready'}</span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-[3rem] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.08)] border border-slate-200/60 overflow-hidden">
          <div className="p-10 lg:p-12">
            
            {view === 'pick' ? (
              <div className="space-y-6 animate-in fade-in zoom-in-95 duration-500">
                <div className="text-center mb-8">
                  <h2 className="text-slate-900 font-black text-xs uppercase tracking-[0.2em]">Authorized Profiles</h2>
                  <p className="text-slate-400 text-xs mt-1">Select a stored identity to proceed</p>
                </div>

                <div className="space-y-3">
                  {savedAccounts.map((acc) => (
                    <div 
                      key={acc.email}
                      onClick={() => selectAccount(acc)}
                      className="group relative flex items-center gap-4 p-5 bg-slate-50 border border-slate-100 rounded-[2rem] hover:bg-white hover:border-indigo-200 hover:shadow-xl hover:shadow-indigo-100/30 transition-all cursor-pointer"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-indigo-500 group-hover:scale-110 transition-transform shadow-sm overflow-hidden">
                        <img 
                          src={`https://api.dicebear.com/7.x/bottts/svg?seed=${acc.email}`} 
                          alt="avatar" 
                          className="w-full h-full p-1 opacity-90"
                        />
                      </div>
                      <div className="flex-1 overflow-hidden">
                        <p className="text-slate-900 font-black text-sm truncate uppercase tracking-tight">{acc.email.split('@')[0]}</p>
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest truncate">{acc.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                         <button 
                          onClick={(e) => removeAccount(e, acc.email)}
                          className="p-2 text-slate-300 hover:text-red-500 transition-colors"
                          title="Remove stored identity"
                        >
                          <X size={16} />
                        </button>
                        <ChevronRight size={18} className="text-slate-200 group-hover:text-indigo-400 transition-colors" />
                      </div>
                    </div>
                  ))}
                </div>

                <button 
                  onClick={() => { setView('form'); setEmail(''); }}
                  className="w-full py-4 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] hover:text-indigo-600 transition-colors border-2 border-dashed border-slate-100 rounded-[2rem] hover:border-indigo-200 hover:bg-indigo-50/30"
                >
                  New Authentication Link
                </button>
              </div>
            ) : (
              <form onSubmit={handleLogin} className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
                {savedAccounts.length > 0 && (
                  <button 
                    type="button"
                    onClick={() => setView('pick')}
                    className="flex items-center gap-2 text-slate-400 text-[10px] font-black uppercase tracking-widest hover:text-indigo-600 transition-colors mb-4"
                  >
                    <ArrowRight className="rotate-180" size={14} /> Back to profiles
                  </button>
                )}

                {error && (
                  <div className="p-4 bg-red-50 border border-red-100 text-red-600 rounded-2xl text-[11px] flex gap-3 items-center animate-in shake duration-500">
                    <ShieldAlert size={18} className="shrink-0" />
                    <p className="font-bold tracking-tight uppercase tracking-wider">{error}</p>
                  </div>
                )}
                
                <div className="space-y-2">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Email Address</label>
                  <div className="relative group/input">
                    <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none">
                      <Mail className="text-slate-300 group-focus-within/input:text-indigo-500 transition-colors" size={18} />
                    </div>
                    <input 
                      required 
                      name="email"
                      type="email" 
                      value={email || ''} 
                      onChange={(e) => setEmail(e.target.value)} 
                      className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-12 pr-6 py-4 text-sm text-slate-900 focus:ring-8 focus:ring-indigo-500/5 focus:border-indigo-300 outline-none transition-all placeholder:text-slate-300 shadow-inner" 
                      placeholder="admin@example.com" 
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Password</label>
                  <div className="relative group/input">
                    <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none">
                      <Lock className="text-slate-300 group-focus-within/input:text-indigo-500 transition-colors" size={18} />
                    </div>
                    <input 
                      required 
                      name="password"
                      type={showPassword ? "text" : "password"} 
                      value={password || ''} 
                      onChange={(e) => setPassword(e.target.value)} 
                      className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-12 pr-12 py-4 text-sm text-slate-900 focus:ring-8 focus:ring-indigo-500/5 focus:border-indigo-300 outline-none transition-all placeholder:text-slate-300 shadow-inner" 
                      placeholder="••••••••" 
                    />
                    <button 
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-5 flex items-center text-slate-300 hover:text-indigo-500 transition-colors"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between px-1">
                  <label className="flex items-center gap-3 cursor-pointer group/check">
                    <div className="relative flex items-center justify-center">
                      <input 
                        type="checkbox" 
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="peer appearance-none w-5 h-5 rounded-lg bg-slate-50 border border-slate-200 checked:bg-indigo-600 checked:border-indigo-600 transition-all cursor-pointer"
                      />
                      <CheckCircle2 size={12} className="absolute text-white opacity-0 peer-checked:opacity-100 transition-opacity pointer-events-none" />
                    </div>
                    <span className="text-[10px] font-black text-slate-400 group-hover/check:text-indigo-600 transition-colors uppercase tracking-widest">Remember me</span>
                  </label>
                </div>

                <button 
                  disabled={loading || isSuccess} 
                  type="submit" 
                  className={`group relative w-full py-5 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] transition-all overflow-hidden ${
                    isSuccess 
                    ? 'bg-emerald-500 text-white' 
                    : 'bg-slate-900 text-white hover:bg-indigo-600 shadow-xl shadow-slate-200 active:scale-[0.98]'
                  } disabled:opacity-50`}
                >
                  <div className="relative z-10 flex items-center justify-center gap-3">
                    {loading ? (
                      <>
                        <Loader2 className="animate-spin" size={18} />
                        <span>Signing in...</span>
                      </>
                    ) : isSuccess ? (
                      <>
                        <CheckCircle2 size={18} className="animate-in zoom-in duration-500" />
                        <span>Success</span>
                      </>
                    ) : (
                      <>
                        <UserIcon size={18} className="group-hover:animate-pulse transition-all" />
                        <span>Sign In</span>
                      </>
                    )}
                  </div>
                </button>
              </form>
            )}

            <div className="mt-12 pt-8 border-t border-slate-100 flex items-center justify-between text-slate-400">
               <div className="flex items-center gap-2">
                  <Activity size={14} className="opacity-50" />
                  <span className="text-[9px] font-black uppercase tracking-tighter">System Version 2.0</span>
               </div>
               <div className="flex items-center gap-1">
                  <CheckCircle2 size={14} className="text-emerald-400/50" />
                  <span className="text-[9px] font-black uppercase tracking-tighter">Secure Connection</span>
               </div>
            </div>
          </div>
        </div>

        <p className="text-center text-slate-300 text-[9px] mt-10 font-black uppercase tracking-[0.6em] select-none">
          Administrative Access
        </p>
      </div>
    </div>
  );
};

export default Login;
