
import React, { useState, useMemo } from 'react';
import { 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  Search, 
  Filter, 
  Loader2, 
  User as UserIcon, 
  Calendar, 
  CheckCircle,
  MoreVertical,
  ThumbsUp,
  AlertTriangle,
  RefreshCw
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import { UserTask, TaskStatus } from '../types';
import { useUserTasks } from '../hooks';

const UserTasksDashboard: React.FC = () => {
  const { data: tasks = [], loading: isLoading, refresh: fetchUserTasks } = useUserTasks();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'ALL'>('ALL');
  const [isUpdating, setIsUpdating] = useState<string | null>(null);

  const updateTaskStatus = async (taskId: string, newStatus: TaskStatus) => {
    setIsUpdating(taskId);
    try {
      const { error } = await supabase
        .from('user_tasks')
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq('id', taskId);

      if (error) throw error;
      fetchUserTasks();
    } catch (err) {
      console.error('Update failure:', err);
    } finally {
      setIsUpdating(null);
    }
  };

  const filteredTasks = useMemo(() => {
    return (tasks || []).filter(task => {
      const matchesStatus = statusFilter === 'ALL' || task.status === statusFilter;
      const matchesSearch = 
        task.users?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.tasks_metadata?.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.users?.city?.toLowerCase().includes(searchQuery.toLowerCase());
      
      return matchesStatus && matchesSearch;
    });
  }, [tasks, statusFilter, searchQuery]);

  const stats = useMemo(() => ({
    total: tasks.length,
    pending: tasks.filter(t => t.status === 'PENDING').length,
    completed: tasks.filter(t => t.status === 'DONE').length,
    overdue: tasks.filter(t => t.status !== 'DONE' && new Date(t.due_date) < new Date()).length
  }), [tasks]);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-GB');
  };

  if (isLoading) return (
    <div className="p-20 flex flex-col items-center justify-center gap-6 text-slate-400 font-['Heebo']">
      <Loader2 className="animate-spin text-indigo-600" size={48} />
      <p className="font-black uppercase text-xs tracking-[0.4em] animate-pulse">Syncing Global Workflows...</p>
    </div>
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500 font-['Heebo']">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Workflow Operations</h1>
          <p className="text-slate-500 text-sm">Real-time monitoring and approval of system-wide task instances.</p>
        </div>
        <button 
          onClick={fetchUserTasks} 
          className="flex items-center gap-2 text-indigo-600 bg-white border border-indigo-100 px-5 py-2.5 rounded-2xl text-xs font-bold hover:bg-indigo-600 hover:text-white transition-all shadow-sm group"
        >
          <RefreshCw size={14} className="group-active:rotate-180 transition-transform duration-500" />
          Refresh Registry
        </button>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatusCard label="Active Tasks" value={stats.total} icon={<ActivityIcon />} color="blue" />
        <StatusCard label="Awaiting Approval" value={stats.pending} icon={<Clock size={20} />} color="amber" highlight={stats.pending > 0} />
        <StatusCard label="Completed" value={stats.completed} icon={<CheckCircle2 size={20} />} color="emerald" />
        <StatusCard label="Overdue" value={stats.overdue} icon={<AlertTriangle size={20} />} color="red" highlight={stats.overdue > 0} />
      </div>

      <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden min-h-[500px] flex flex-col">
        <div className="p-6 border-b border-slate-100 bg-slate-50/30 flex flex-col lg:flex-row items-center gap-6">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
              type="text" 
              dir="auto"
              placeholder="Filter by user, task title or city..." 
              value={searchQuery || ''} 
              onChange={(e) => setSearchQuery(e.target.value)} 
              className="w-full bg-white border border-slate-200 rounded-2xl pl-12 pr-4 py-3 text-sm outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all shadow-sm"
            />
          </div>
          <div className="flex bg-white p-1 rounded-2xl border border-slate-200 shadow-sm w-full lg:w-auto overflow-x-auto">
            {(['ALL', 'PENDING', 'YET', 'DONE'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`flex-1 lg:flex-none px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${
                  statusFilter === s ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Assigned User</th>
                <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Task Identifier</th>
                <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Timeline</th>
                <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredTasks.map((task) => {
                const isOverdue = task.status !== 'DONE' && new Date(task.due_date) < new Date();
                return (
                  <tr key={task.id} className="group hover:bg-slate-50/50 transition-colors">
                    <td className="px-8 py-6">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-slate-50 rounded-lg text-slate-300">
                           <UserIcon size={16} />
                        </div>
                        <div>
                          <p dir="auto" className="font-bold text-slate-800 text-sm mb-0.5">{task.users?.full_name || 'System User'}</p>
                          <p dir="auto" className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">{task.users?.city || 'HQ Cluster'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-8 py-6">
                      <div className="max-w-xs">
                        <div className="flex items-center gap-2 mb-1">
                          <span dir="auto" className="font-bold text-slate-700 text-sm">{task.tasks_metadata?.title || 'Unknown Procedure'}</span>
                          {task.tasks_metadata?.requires_pending && (
                            <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" title="Requires Admin Approval" />
                          )}
                        </div>
                        <p dir="auto" className="text-[10px] text-slate-400 line-clamp-1 italic">{task.tasks_metadata?.description}</p>
                      </div>
                    </td>
                    <td className="px-8 py-6">
                      <div className={`flex flex-col gap-1 ${isOverdue ? 'text-red-500' : 'text-slate-500'}`}>
                        <div className="flex items-center gap-2 text-[11px] font-bold">
                          <Calendar size={12} className={isOverdue ? 'text-red-400' : 'text-slate-300'} />
                          {formatDate(task.due_date)}
                        </div>
                        {isOverdue && <span className="text-[9px] font-black uppercase tracking-tighter">Overdue</span>}
                      </div>
                    </td>
                    <td className="px-8 py-6">
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                        task.status === 'DONE' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                        task.status === 'PENDING' ? 'bg-amber-50 text-amber-600 border-amber-100 animate-pulse' :
                        'bg-slate-50 text-slate-400 border-slate-100'
                      }`}>
                        {task.status === 'DONE' ? <CheckCircle size={12} /> : 
                         task.status === 'PENDING' ? <Clock size={12} /> : 
                         <CircleIcon />}
                        {task.status}
                      </span>
                    </td>
                    <td className="px-8 py-6 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {task.status === 'PENDING' && (
                          <button 
                            onClick={() => updateTaskStatus(task.id, 'DONE')}
                            disabled={isUpdating === task.id}
                            className="bg-emerald-500 text-white p-2 rounded-xl hover:bg-emerald-600 shadow-lg shadow-emerald-100 transition-all flex items-center gap-2 group/btn px-4"
                          >
                            {isUpdating === task.id ? <Loader2 size={16} className="animate-spin" /> : <ThumbsUp size={16} />}
                            <span className="text-[10px] font-black uppercase tracking-widest hidden sm:inline">Approve</span>
                          </button>
                        )}
                        {task.status !== 'DONE' && task.status !== 'PENDING' && (
                           <button 
                            onClick={() => updateTaskStatus(task.id, 'DONE')}
                            disabled={isUpdating === task.id}
                            className="text-slate-300 hover:text-indigo-600 p-2 hover:bg-indigo-50 rounded-xl transition-all"
                           >
                            <CheckCircle2 size={18} />
                           </button>
                        )}
                        <button className="text-slate-300 hover:text-slate-600 p-2 hover:bg-slate-50 rounded-xl transition-all">
                          <MoreVertical size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const StatusCard = ({ label, value, icon, color, highlight = false }: any) => {
  const colors = {
    blue: 'bg-blue-50 text-blue-600 border-blue-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    red: 'bg-red-50 text-red-600 border-red-100',
  };
  
  return (
    <div className={`p-6 rounded-[2rem] border bg-white shadow-sm transition-all duration-300 hover:shadow-md ${highlight ? 'ring-2 ring-amber-500/20' : ''}`}>
      <div className="flex items-center justify-between mb-4">
        <div className={`p-3 rounded-2xl ${colors[color as keyof typeof colors]}`}>
          {icon}
        </div>
        {highlight && <div className="w-2 h-2 rounded-full bg-red-500 animate-ping" />}
      </div>
      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{label}</p>
      <p className="text-2xl font-black text-slate-800 tracking-tight">{value}</p>
    </div>
  );
};

const CircleIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/></svg>
);

const ActivityIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
);

export default UserTasksDashboard;
