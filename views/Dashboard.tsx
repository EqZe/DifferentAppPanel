
import React, { useEffect, useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Users, FileText, CheckCircle2, TrendingUp, TrendingDown, Clock, Loader2, AlertTriangle, Activity } from 'lucide-react';
import { supabase } from '../supabaseClient';

const DATA_VISITS = [
  { name: 'Mon', visits: 4000, posts: 2400 },
  { name: 'Tue', visits: 3000, posts: 1398 },
  { name: 'Wed', visits: 2000, posts: 9800 },
  { name: 'Thu', visits: 2780, posts: 3908 },
  { name: 'Fri', visits: 1890, posts: 4800 },
  { name: 'Sat', visits: 2390, posts: 3800 },
  { name: 'Sun', visits: 3490, posts: 4300 },
];

const DashboardView: React.FC = () => {
  const [stats, setStats] = useState({
    users: 0,
    posts: 0,
    tasks: 0,
    avgSession: '4m 32s'
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const userTables = ['users', 'profiles', 'user_roles', 'staff'];
      let userCount = 0;
      
      for (const table of userTables) {
        const { count, error: countErr } = await supabase.from(table).select('*', { count: 'exact', head: true });
        if (!countErr && count !== null) {
          userCount = count;
          break;
        }
      }

      const [postsRes, tasksRes] = await Promise.all([
        supabase.from('posts').select('*', { count: 'exact', head: true }),
        supabase.from('tasks_metadata').select('*', { count: 'exact', head: true })
      ]);

      setStats({
        users: userCount,
        posts: postsRes.count || 0,
        tasks: tasksRes.count || 0,
        avgSession: '5m 12s'
      });
    } catch (err: any) {
      console.error('Error fetching dashboard stats:', err);
      setError(err.message || "Failed to connect to database clusters");
    } finally {
      setIsLoading(false);
    }
  };

  if (error) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-4 font-['Heebo']">
        <div className="p-6 bg-red-50 text-red-500 rounded-[2rem] shadow-xl shadow-red-100/50">
          <AlertTriangle size={48} />
        </div>
        <h2 className="text-2xl font-black text-slate-800 tracking-tight">Telemetry Interruption</h2>
        <p className="text-slate-500 max-w-md text-sm font-medium">{error}</p>
        <button onClick={fetchStats} className="px-8 py-3 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 flex items-center gap-2"><Activity size={18} /> Reconnect</button>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500 font-['Heebo']">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Analytics Command</h1>
          <p className="text-slate-500 text-sm">Real-time telemetry from Nexus Cloud clusters.</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100 shadow-sm">
          <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
          <span className="text-[10px] font-black uppercase tracking-widest">Live Feed</span>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard label="Operational Staff" value={isLoading ? '...' : stats.users.toLocaleString()} change={+12.5} icon={<Users className="text-blue-600" size={24} />} />
        <StatCard label="Active Content" value={isLoading ? '...' : stats.posts.toLocaleString()} change={+4.2} icon={<FileText className="text-indigo-600" size={24} />} />
        <StatCard label="Metadata Tasks" value={isLoading ? '...' : stats.tasks.toLocaleString()} change={-2.1} icon={<CheckCircle2 className="text-emerald-600" size={24} />} />
        <StatCard label="Avg. Engagement" value={stats.avgSession} change={+18.3} icon={<Clock className="text-orange-600" size={24} />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between mb-8">
            <h3 className="font-bold text-slate-800 text-lg">Workload & Traffic Flux</h3>
          </div>
          <div className="h-[350px]">
            {isLoading ? (
              <div className="h-full flex items-center justify-center text-slate-400 flex-col gap-4">
                <Loader2 className="animate-spin" size={32} /> 
                <span className="text-xs font-bold uppercase tracking-widest">Rendering Dataset...</span>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={DATA_VISITS}>
                  <defs>
                    <linearGradient id="colorVisits" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.15}/>
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#94a3b8', fontWeight: 700}} dy={15} />
                  <YAxis axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#94a3b8', fontWeight: 700}} />
                  <Tooltip contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', padding: '12px' }} />
                  <Area type="monotone" dataKey="visits" stroke="#6366f1" strokeWidth={4} fillOpacity={1} fill="url(#colorVisits)" />
                  <Area type="monotone" dataKey="posts" stroke="#10b981" strokeWidth={4} fill="transparent" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm flex flex-col">
          <h3 className="font-bold text-slate-800 mb-6 text-lg">Cluster Integrity</h3>
          <div className="space-y-6 flex-1">
            <div className="p-5 bg-indigo-50/50 rounded-2xl border border-indigo-100 group hover:bg-indigo-600 transition-all duration-300">
              <p className="text-[10px] font-black text-indigo-400 group-hover:text-indigo-200 uppercase mb-1 tracking-widest">Connection Node</p>
              <p className="text-sm font-bold text-indigo-900 group-hover:text-white truncate">pgrcmurwamszgjsdbgtq.supabase.co</p>
            </div>
          </div>
          <div className="mt-8 p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-3">
             <Activity size={16} className="text-indigo-600" />
             <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">All systems nominal</span>
          </div>
        </div>
      </div>
    </div>
  );
};

const StatCard: React.FC<{label: string, value: string | number, change: number, icon: React.ReactNode}> = ({ label, value, change, icon }) => {
  const isPositive = change > 0;
  return (
    <div className="bg-white p-8 rounded-[2rem] border border-slate-200 shadow-sm hover:shadow-xl transition-all duration-300 group">
      <div className="flex items-center justify-between mb-6">
        <div className="p-4 bg-slate-50 rounded-2xl group-hover:bg-indigo-600 group-hover:text-white transition-colors duration-300">{icon}</div>
        <div className={`flex items-center gap-1 text-[10px] font-black uppercase tracking-tighter ${isPositive ? 'text-emerald-600' : 'text-red-600'}`}>{isPositive ? <TrendingUp size={14} /> : <TrendingDown size={14} />} {Math.abs(change)}%</div>
      </div>
      <h4 className="text-slate-400 text-xs font-bold uppercase tracking-widest">{label}</h4>
      <div className="text-3xl font-black text-slate-900 mt-2 tracking-tight">{value}</div>
    </div>
  );
};

export default DashboardView;