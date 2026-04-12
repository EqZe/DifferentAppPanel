
import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation, useNavigate, Navigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  FileText, 
  Users, 
  CheckCircle2, 
  Settings, 
  LogOut, 
  Menu, 
  X, 
  Sparkles,
  ListTodo,
  Tags,
  Search,
  Bell,
  ChevronRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from './supabaseClient';
import { cn } from './utils';

// Views
import Dashboard from './views/Dashboard';
import Posts from './views/Posts';
import PostEditor from './views/PostEditor';
import Categories from './views/Categories';
import UsersView from './views/Users';
import Tasks from './views/Tasks';
import UserTasks from './views/UserTasks';
import Login from './views/Login';

const SidebarItem: React.FC<{ 
  to: string; 
  icon: React.ReactNode; 
  label: string; 
  active?: boolean;
  onClick?: () => void;
}> = ({ to, icon, label, active, onClick }) => (
  <Link 
    to={to} 
    onClick={onClick}
    className={cn(
      "flex items-center gap-3 px-6 py-4 transition-all duration-300 group relative",
      active 
        ? "text-indigo-600 bg-indigo-50/50" 
        : "text-slate-400 hover:text-slate-900 hover:bg-slate-50"
    )}
  >
    {active && (
      <motion.div 
        layoutId="active-pill"
        className="absolute left-0 w-1.5 h-8 bg-indigo-600 rounded-r-full"
      />
    )}
    <div className={cn(
      "transition-transform duration-300",
      active ? "scale-110" : "group-hover:scale-110"
    )}>
      {icon}
    </div>
    <span className="text-[10px] font-black uppercase tracking-[0.2em]">{label}</span>
  </Link>
);

const AppContent: React.FC = () => {
  console.log("KEY:", import.meta.env.VITE_GEMINI_API_KEY);
  const location = useLocation();
  const navigate = useNavigate();
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [session, setSession] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [roleError, setRoleError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkUser = async (currentSession: any) => {
      if (currentSession) {
        // Fallback for primary admin if DB check fails or is pending
        const isPrimaryAdmin = ['rachko8@gmail.com', 'rachko@zahav.net.il'].includes(currentSession.user.email);
        
        try {
          const { data, error } = await supabase
            .from('user_role')
            .select('role')
            .eq('user_id', currentSession.user.id)
            .maybeSingle();
          
          if (error) {
            console.error("Role check error:", error);
            setRoleError(error.message);
            // If there's a DB error (like RLS), allow the hardcoded admins as a safety net
            setIsAdmin(isPrimaryAdmin);
          } else if (data?.role === 'admin') {
            setIsAdmin(true);
          } else {
            // If no role found in DB, still check the fallback list
            setIsAdmin(isPrimaryAdmin);
          }
        } catch (err: any) {
          console.error("Unexpected role check error:", err);
          setRoleError(err.message);
          setIsAdmin(isPrimaryAdmin);
        }
      } else {
        setIsAdmin(null);
      }
      setLoading(false);
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      checkUser(session);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      checkUser(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/');
  };

  if (loading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Initializing Secure Session...</p>
        </div>
      </div>
    );
  }

  if (session && isAdmin === false) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-3xl shadow-xl max-w-md w-full text-center">
          <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-6">
            <X size={32} />
          </div>
          <h1 className="text-2xl font-black text-slate-900 mb-2 uppercase tracking-tight">Access Denied</h1>
          <p className="text-slate-500 mb-4">Your account is not authorized to access the admin panel.</p>
          <div className="bg-slate-50 p-4 rounded-2xl mb-8 text-left overflow-hidden">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Debug Info:</p>
            <p className="text-[10px] font-mono text-slate-600 break-all">Email: {session.user.email}</p>
            <p className="text-[10px] font-mono text-slate-600 break-all">UID: {session.user.id}</p>
            {roleError && (
              <p className="text-[10px] font-mono text-red-500 mt-2 break-all">DB Error: {roleError}</p>
            )}
            <p className="text-[10px] font-mono text-slate-400 mt-2 italic">Ensure Row Level Security (RLS) policies allow reading from the user_role table.</p>
          </div>
          <div className="flex flex-col gap-3">
            <button 
              onClick={() => window.location.reload()}
              className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
            >
              Refresh Session
            </button>
            <button 
              onClick={() => supabase.auth.signOut()}
              className="w-full py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold hover:bg-slate-200 transition-all"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return <Login onSuccess={() => {}} />;
  }

  return (
    <div className="h-screen flex bg-slate-50 overflow-hidden font-['Inter']">
      {/* Sidebar */}
      <motion.aside 
        initial={false}
        animate={{ width: isSidebarOpen ? 280 : 0 }}
        className="bg-white border-r border-slate-200 flex flex-col shrink-0 relative z-30 overflow-hidden"
      >
        <div className="p-8 flex items-center gap-3 shrink-0">
          <div className="w-10 h-10 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-indigo-100">
            <Sparkles size={20} />
          </div>
          <div className="overflow-hidden whitespace-nowrap">
            <h1 className="text-sm font-black text-slate-900 uppercase tracking-tighter">Admin Panel</h1>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Version 2.4.0</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 custom-scrollbar">
          <div className="px-8 mb-4">
            <p className="text-[9px] font-black text-slate-300 uppercase tracking-[0.3em]">Main Command</p>
          </div>
          <SidebarItem to="/" icon={<LayoutDashboard size={18} />} label="Dashboard" active={location.pathname === '/'} />
          <SidebarItem to="/posts" icon={<FileText size={18} />} label="Content" active={location.pathname.startsWith('/posts')} />
          <SidebarItem to="/categories" icon={<Tags size={18} />} label="Taxonomy" active={location.pathname === '/categories'} />
          
          <div className="px-8 mt-8 mb-4">
            <p className="text-[9px] font-black text-slate-300 uppercase tracking-[0.3em]">Operations</p>
          </div>
          <SidebarItem to="/tasks" icon={<CheckCircle2 size={18} />} label="Tasks-settings" active={location.pathname === '/tasks'} />
          <SidebarItem to="/users" icon={<Users size={18} />} label="All users" active={location.pathname === '/users'} />
          <SidebarItem to="/user-tasks" icon={<ListTodo size={18} />} label="All Tasks" active={location.pathname === '/user-tasks'} />
        </nav>

        <div className="p-6 border-t border-slate-100 shrink-0">
          <button 
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-2xl transition-all group"
          >
            <LogOut size={18} className="group-hover:rotate-12 transition-transform" />
            <span className="text-[10px] font-black uppercase tracking-widest">Terminate Session</span>
          </button>
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden relative">
        {/* Top Bar */}
        <header className="h-20 bg-white border-b border-slate-200 flex items-center justify-between px-8 shrink-0 z-20">
          <div className="flex items-center gap-6">
            <button 
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-2 hover:bg-slate-100 rounded-xl transition-colors text-slate-400"
            >
              {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <div className="relative group hidden md:block">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-indigo-500 transition-colors" size={16} />
              <input 
                type="text" 
                placeholder="Search database..." 
                className="pl-12 pr-6 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-none focus:ring-4 focus:ring-indigo-500/5 focus:border-indigo-200 transition-all w-64"
              />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button className="p-2.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all relative">
              <Bell size={20} />
              <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
            </button>
            <div className="h-8 w-px bg-slate-100 mx-2"></div>
            <div className="flex items-center gap-3 pl-2">
              <div className="text-right hidden sm:block">
                <p className="text-[10px] font-black text-slate-900 uppercase tracking-tight">{session.user.email.split('@')[0]}</p>
                <p className="text-[9px] font-bold text-emerald-500 uppercase tracking-widest">System Admin</p>
              </div>
              <div className="w-10 h-10 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 overflow-hidden shadow-sm">
                <img 
                  src={`https://api.dicebear.com/7.x/bottts/svg?seed=${session.user.email}`} 
                  alt="Avatar" 
                  className="w-full h-full p-1"
                />
              </div>
            </div>
          </div>
        </header>

        {/* Viewport */}
        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/posts" element={<Posts />} />
            <Route path="/posts/new" element={<PostEditor />} />
            <Route path="/posts/edit/:id" element={<PostEditor />} />
            <Route path="/categories" element={<Categories />} />
            <Route path="/users" element={<UsersView />} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/user-tasks" element={<UserTasks />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>
    </div>
  );
};

const App: React.FC = () => (
  <Router>
    <AppContent />
  </Router>
);

export default App;
;
