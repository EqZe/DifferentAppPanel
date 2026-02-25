
import React, { useState, useEffect, useRef } from 'react';
import { HashRouter as Router, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import { FileText, FolderTree, CheckSquare, Users, LogOut, Menu, Loader2, AlertCircle, Zap, Activity, ShieldCheck } from 'lucide-react';
import { supabase } from './supabaseClient';
import PostsView from './views/Posts';
import PostEditorView from './views/PostEditor';
import CategoriesView from './views/Categories';
import TasksView from './views/Tasks';
import UserTasksView from './views/UserTasks';
import UsersView from './views/Users';
import Login from './views/Login';

const App: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [session, setSession] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  
  const isCheckingRole = useRef(false);
  const heartbeatTimer = useRef<number | null>(null);

  const clearStaleSession = async () => {
    try {
      await supabase.auth.signOut();
    } catch (e) {
      console.error("Sign out failed during cleanup", e);
    }
    localStorage.removeItem('operational-hub-auth-token-v3');
    setSession(null);
    setIsAdmin(null);
  };

  const checkAdminRole = async (userId: string) => {
    if (isCheckingRole.current) {
      console.log("Role check already in progress, skipping redundant call.");
      return;
    }
    isCheckingRole.current = true;
    console.log("Verifying admin role for user:", userId);
    
    try {
      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId)
        .eq('role', 'admin')
        .maybeSingle();
      
      if (error) {
        console.error("Role check database error:", error);
        if (error.code === 'PGRST301' || error.message.includes('fetch')) {
          setAuthError("Network instability detected. Attempting to reconnect...");
          return false;
        }
        throw new Error(error.message || "Database node offline");
      }
      
      if (!data) {
        console.warn("User is not an admin:", userId);
        setAuthError("Unauthorized access. Administrative privileges required.");
        setIsAdmin(false);
        await clearStaleSession();
        return false;
      }

      console.log("Admin role verified successfully.");
      setIsAdmin(true);
      setAuthError(null);
      return true;
    } catch (err: any) {
      console.error("Exception during role verification:", err);
      if (err.message?.includes('Refresh Token Not Found') || err.message?.includes('JWT')) {
        await clearStaleSession();
      }
      setAuthError(err.message || "Critical authorization failure.");
      setIsAdmin(false);
      return false;
    } finally {
      isCheckingRole.current = false;
    }
  }

  const isHeartbeatRunning = useRef(false);

  // Session Heartbeat: Proactively verify the session every 60 seconds
  const startHeartbeat = () => {
    if (heartbeatTimer.current) window.clearInterval(heartbeatTimer.current);
    heartbeatTimer.current = window.setInterval(async () => {
      // Skip if tab is hidden or already running to avoid LockManager contention
      if (document.visibilityState !== 'visible' || isHeartbeatRunning.current) return;
      
      isHeartbeatRunning.current = true;
      try {
        const { data: { session: currentSession }, error } = await supabase.auth.getSession();
        
        if (error) {
          if (error.message?.includes('Refresh Token Not Found')) {
            console.warn("Heartbeat: Refresh token invalid, logging out.");
            handleLogout();
            return;
          }
          // Handle LockManager timeout specifically
          if (error.message?.includes('LockManager') || error.message?.includes('timed out')) {
            console.warn("Heartbeat: LockManager timeout, skipping this beat.");
            return;
          }
          console.error("Heartbeat session check error:", error);
        }

        if (!currentSession && session) {
          console.warn("Heartbeat detected session loss.");
          handleLogout();
        } else if (currentSession && isAdmin === null) {
          checkAdminRole(currentSession.user.id);
        }
      } catch (e: any) {
        // Specifically ignore lock timeouts as they are often transient browser issues
        if (e.message?.includes('LockManager') || e.message?.includes('timed out')) {
          console.warn("Heartbeat: Caught LockManager exception, skipping.");
        } else {
          console.error("Heartbeat exception:", e);
          if (e.message?.includes('Refresh Token Not Found')) {
            handleLogout();
          }
        }
      } finally {
        isHeartbeatRunning.current = false;
      }
    }, 60000); // 1 minute interval
  };

  useEffect(() => {
    let isMounted = true;

    const initAuth = async () => {
      try {
        const { data: { session: currentSession }, error: sessionError } = await supabase.auth.getSession();
        
        if (!isMounted) return;

        if (sessionError) {
          if (sessionError.message?.includes('LockManager') || sessionError.message?.includes('timed out')) {
            console.warn("Initial auth: LockManager timeout, will retry via heartbeat or visibility change.");
          } else {
            console.error("Initial session error:", sessionError);
            if (sessionError.message?.includes('Refresh Token Not Found')) {
              await clearStaleSession();
            }
          }
        }

        if (currentSession) {
          setSession(currentSession);
          await checkAdminRole(currentSession.user.id);
          startHeartbeat();
        }
      } catch (e: any) {
        console.error("Auth initialization failed:", e);
      } finally {
        if (isMounted) setInitializing(false);
      }
    };

    initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, newSession) => {
      console.log("Auth event:", event, !!newSession);
      if (!isMounted) return;

      if (newSession) {
        setSession(newSession);
        // Always verify role if we have a session
        await checkAdminRole(newSession.user.id);
        startHeartbeat();
      } else {
        setSession(null);
        setIsAdmin(null);
        // Don't clear authError here, as it might be an "Access Denied" message 
        // from a failed role check that triggered this sign out.
        setInitializing(false);
        if (heartbeatTimer.current) window.clearInterval(heartbeatTimer.current);
      }
    });

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && session && isMounted) {
        supabase.auth.getSession().then(({ data: { session: s }, error }) => {
          if (!isMounted) return;
          if (error) {
            if (error.message?.includes('Refresh Token Not Found')) {
              handleLogout();
              return;
            }
            if (error.message?.includes('LockManager') || error.message?.includes('timed out')) {
              console.warn("Visibility change: LockManager timeout, skipping.");
              return;
            }
            console.error("Visibility change session check error:", error);
          }
          
          if (s) {
            setSession(s);
            checkAdminRole(s.user.id);
          } else {
            handleLogout();
          }
        }).catch(err => {
          if (err.message?.includes('Refresh Token Not Found')) {
            handleLogout();
          } else if (err.message?.includes('LockManager') || err.message?.includes('timed out')) {
            console.warn("Visibility change: Caught LockManager exception.");
          }
        });
      }
    };

    window.addEventListener('focus', handleVisibilityChange);
    window.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isMounted = false;
      subscription.unsubscribe();
      window.removeEventListener('focus', handleVisibilityChange);
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      if (heartbeatTimer.current) window.clearInterval(heartbeatTimer.current);
    };
  }, []);

  const handleLogout = async () => {
    setAuthError(null);
    await clearStaleSession();
    if (heartbeatTimer.current) window.clearInterval(heartbeatTimer.current);
  };

  const handleForceReset = () => {
    clearStaleSession();
    window.location.reload();
  };

  if (initializing || (session && isAdmin === null)) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-900 text-slate-400 font-['Heebo']">
        <div className="flex flex-col items-center gap-8">
          <div className="relative animate-pulse">
             <ShieldCheck size={64} className="text-indigo-500" />
             <div className="absolute inset-0 bg-indigo-500 blur-3xl opacity-20" />
          </div>
          <div className="text-center space-y-4 flex flex-col items-center">
            <p className="font-black uppercase text-xs tracking-[0.5em] text-indigo-400/50 text-center w-full">Nexus Terminal Booting...</p>
            <p className="text-[10px] text-slate-600 font-mono tracking-widest uppercase text-center w-full">
              {session ? 'Verifying Credentials' : 'Initializing Secure Link'}
            </p>
            <button 
              onClick={handleForceReset}
              className="mt-6 text-[9px] font-black uppercase tracking-widest text-slate-500 hover:text-indigo-400 transition-colors border border-slate-800 px-6 py-2.5 rounded-full bg-slate-900/50 shadow-lg"
            >
              Reset Terminal Connection
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!session || isAdmin === false) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center relative overflow-hidden font-['Heebo']">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-indigo-500/5 via-transparent to-transparent pointer-events-none" />
        {authError && (
          <div className="mb-6 max-w-md w-full px-4 relative z-20">
            <div className="bg-red-950/40 border border-red-500/30 text-red-400 px-6 py-4 rounded-3xl flex items-center gap-4 animate-in slide-in-from-top-4 shadow-2xl backdrop-blur-md">
              <AlertCircle size={24} className="shrink-0" />
              <p className="text-xs font-bold uppercase tracking-widest leading-relaxed">{authError}</p>
            </div>
          </div>
        )}
        <Login onSuccess={() => setAuthError(null)} />
      </div>
    );
  }

  return (
    <Router>
      <div className="flex h-screen bg-slate-50 text-slate-900 overflow-hidden font-['Heebo']">
        {!isSidebarOpen && (
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-20 lg:hidden" onClick={() => setIsSidebarOpen(true)} />
        )}

        <aside className={`fixed lg:static inset-y-0 left-0 z-30 w-72 bg-white border-r border-slate-200 transform transition-transform duration-500 cubic-bezier(0.4, 0, 0.2, 1) ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
          <div className="h-full flex flex-col">
            <div className="p-8 flex items-center gap-4">
              <div className="w-10 h-10 bg-slate-900 rounded-2xl flex items-center justify-center text-white font-bold shadow-2xl shadow-slate-200 ring-4 ring-slate-50">
                <ShieldCheck size={22} />
              </div>
              <h1 className="text-xl font-black text-slate-900 tracking-tighter uppercase">DifferentApp</h1>
            </div>
            
            <nav className="flex-1 px-6 space-y-1.5 overflow-y-auto py-6">
              <div className="pt-2 pb-4 px-4">
                <span className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400 opacity-50">Core Intelligence</span>
              </div>
              <SidebarLink to="/posts" icon={<FileText size={20} />} label="Library" />
              <SidebarLink to="/categories" icon={<FolderTree size={20} />} label="Taxonomy" />
              <SidebarLink to="/tasks" icon={<CheckSquare size={20} />} label="Protocols" />
              
              <div className="pt-8 pb-4 px-4">
                <span className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400 opacity-50">Operations</span>
              </div>
              <SidebarLink to="/user-tasks" icon={<Zap size={20} />} label="Workflows" />
              <SidebarLink to="/users" icon={<Users size={20} />} label="Personnel" />
            </nav>
            
            <div className="p-6 border-t border-slate-100 bg-slate-50/30">
              <button onClick={handleLogout} className="group flex items-center gap-4 w-full px-6 py-4 text-slate-400 hover:bg-red-500 hover:text-white rounded-[2rem] transition-all duration-300 font-black text-xs uppercase tracking-widest shadow-sm hover:shadow-xl hover:shadow-red-200 active:scale-95">
                <LogOut size={18} className="group-hover:rotate-180 transition-transform duration-500" />
                <span>Deactivate Link</span>
              </button>
            </div>
          </div>
        </aside>

        <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-slate-50/50">
          <header className="h-20 bg-white/80 backdrop-blur-xl border-b border-slate-200 flex items-center justify-between px-6 lg:px-12 shrink-0 relative z-10">
            <button className="lg:hidden p-3 text-slate-500 hover:bg-slate-100 rounded-2xl transition-all" onClick={() => setIsSidebarOpen(!isSidebarOpen)}><Menu size={24} /></button>
            <div className="flex items-center gap-6 ml-auto">
               <div className="hidden md:flex items-center gap-3 px-4 py-2 bg-emerald-50 text-emerald-600 rounded-full border border-emerald-100 text-[10px] font-black uppercase tracking-[0.2em] shadow-sm">
                  <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                  Telemetry Active
               </div>
              <div className="flex items-center gap-4 group cursor-pointer p-2 hover:bg-slate-50 rounded-full transition-all pl-4 ring-1 ring-transparent hover:ring-slate-200">
                <div className="text-right hidden sm:block">
                  <p dir="auto" className="text-xs font-black text-slate-900 truncate max-w-[180px] uppercase tracking-tight">{session?.user?.email?.split('@')[0]}</p>
                  <p className="text-[9px] text-slate-400 uppercase font-black tracking-widest opacity-60">Admin Override</p>
                </div>
                <div className="w-10 h-10 rounded-2xl overflow-hidden bg-slate-900 border border-white shadow-xl shadow-slate-200 group-hover:scale-110 transition-transform">
                  <img src={`https://api.dicebear.com/7.x/bottts/svg?seed=${session?.user?.email}`} alt="Avatar" />
                </div>
              </div>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto p-6 lg:p-12 scroll-smooth">
            <div className="max-w-7xl mx-auto">
              <Routes>
                <Route path="/" element={<Navigate to="/posts" replace />} />
                <Route path="/posts" element={<PostsView />} />
                <Route path="/posts/edit/:id" element={<PostEditorView />} />
                <Route path="/posts/new" element={<PostEditorView />} />
                <Route path="/categories" element={<CategoriesView />} />
                <Route path="/tasks" element={<TasksView />} />
                <Route path="/user-tasks" element={<UserTasksView />} />
                <Route path="/users" element={<UsersView />} />
                <Route path="*" element={<Navigate to="/posts" replace />} />
              </Routes>
            </div>
          </div>
        </main>
      </div>
    </Router>
  );
};

const SidebarLink: React.FC<{to: string, icon: React.ReactNode, label: string}> = ({ to, icon, label }) => {
  const location = useLocation();
  const isActive = location.pathname === to || (to !== '/' && location.pathname.startsWith(to));
  return (
    <Link to={to} className={`flex items-center gap-4 px-6 py-4 rounded-[1.5rem] transition-all duration-300 ${isActive ? 'bg-slate-900 text-white font-black shadow-2xl shadow-slate-300 scale-[1.02]' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-900 font-bold'}`}>
      <span className={`${isActive ? 'text-indigo-400' : 'text-slate-400'}`}>{icon}</span>
      <span className="text-xs uppercase tracking-widest">{label}</span>
    </Link>
  );
};

export default App;
