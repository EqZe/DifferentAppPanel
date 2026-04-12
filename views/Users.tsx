
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Search, 
  Loader2, 
  Mail, 
  MapPin, 
  Calendar, 
  CheckCircle, 
  RefreshCw, 
  Database, 
  Pencil, 
  X, 
  Phone, 
  User as UserIcon, 
  Table, 
  Clock, 
  FileSpreadsheet, 
  Upload, 
  Download, 
  Save, 
  Trash2, 
  CheckCircle2, 
  AlertCircle,
  FileJson,
  Plane,
  Briefcase,
  Hotel,
  UserCheck,
  Cpu,
  Activity,
  ArrowRight,
  AlertTriangle,
  ChevronDown,
  Ship
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { supabase } from '../supabaseClient';
import { User, UserTask } from '../types';
import { parseExcelSchedule } from '../geminiService';
import ContainerEditor from '../components/ContainerEditor';

const UsersView: React.FC = () => {
  const navigate = useNavigate();
  const [users, setUsers] = useState<User[]>([]);
  const [userTasks, setUserTasks] = useState<Record<string, UserTask[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Modals state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<User>>({});
  const [activeTab, setActiveTab] = useState<'profile' | 'logistics'>('profile');

  // Schedule upload state
  const [selectedUserForSchedule, setSelectedUserForSchedule] = useState<User | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [extractedSchedule, setExtractedSchedule] = useState<any>(null);
  const [scheduleMessage, setScheduleMessage] = useState<{ text: string, type: 'success' | 'error' } | null>(null);
  
  // Schedule Edit State
  const [targetYear, setTargetYear] = useState<string>(new Date().getFullYear().toString().slice(-2));
  const isSyncing = useRef(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const { data: userData, error: userError } = await supabase.from('users').select('*').order('full_name');
      const { data: taskData, error: taskError } = await supabase.from('user_tasks').select(`
        *,
        tasks_metadata (title)
      `);

      if (userError) throw userError;
      if (taskError) throw taskError;

      if (userData) setUsers(userData);
      
      if (taskData) {
        const mapping: Record<string, UserTask[]> = {};
        taskData.forEach((task: any) => {
          if (!mapping[task.auth_user_id]) mapping[task.auth_user_id] = [];
          mapping[task.auth_user_id].push(task);
        });
        setUserTasks(mapping);
      }
    } catch (err: any) {
      console.error('Workforce Fetch Error:', err);
      const message = err.message?.includes('fetch') ? "Network connection failure. Please check your internet connection." : err.message;
      setError(message || "Failed to load workforce data.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenEdit = (user: User) => {
    setEditingUserId(user.auth_user_id);
    setFormData({
      full_name: user.full_name,
      city: user.city,
      email: user.email,
      phone_number: user.phone_number,
      has_contract: user.has_contract,
      travel_date: user.travel_date
    });
    setActiveTab('profile');
    setIsEditModalOpen(true);
  };

  const handleOpenSchedule = (user: User) => {
    setSelectedUserForSchedule(user);
    setFile(null);
    setExtractedSchedule(null);
    setScheduleMessage(null);
    setIsScheduleModalOpen(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUserId) return;
    setIsSaving(true);
    
    const { data, error } = await supabase
      .from('users')
      .update(formData)
      .eq('auth_user_id', editingUserId)
      .select()
      .single();
    
    if (!error && data) {
      setUsers((users || []).map(u => u.auth_user_id === editingUserId ? data : u));
      setIsEditModalOpen(false);
    } else if (error) {
      alert(error.message);
    }
    setIsSaving(false);
  };

  const handleAnalyzeFile = async () => {
    if (!file || !selectedUserForSchedule || isSyncing.current) return;
    isSyncing.current = true;
    setIsSaving(true);
    setScheduleMessage(null);
    
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const csvData = XLSX.utils.sheet_to_csv(worksheet);
      
      if (!csvData || csvData.trim().length === 0) {
        throw new Error("The selected file appears to be empty.");
      }

      const result = await parseExcelSchedule(csvData);
      setExtractedSchedule(result);
      
      // Check for mixed years in extracted result
      const years = new Set<string>();
      if (result.schedule?.days) {
        Object.values(result.schedule.days).forEach((day: any) => {
          if (day.date) {
            const year = day.date.split('.').pop();
            if (year) years.add(year);
          }
        });
      }
      
      if (years.size > 1) {
        setScheduleMessage({ text: `Detected ${years.size} different years in the data. Please verify below.`, type: 'error' });
      }

    } catch (err: any) {
      console.error('File analysis failure:', err);
      setScheduleMessage({ text: 'Analysis Failure: ' + (err.message || 'Check file format'), type: 'error' });
    } finally {
      setIsSaving(false);
      isSyncing.current = false;
    }
  };

  const handleApplyYearOverride = () => {
    if (!extractedSchedule?.schedule?.days) return;
    
    const updatedDays = { ...extractedSchedule.schedule.days };
    Object.keys(updatedDays).forEach(key => {
      const parts = updatedDays[key].date.split('.');
      if (parts.length === 3) {
        parts[2] = targetYear;
        updatedDays[key].date = parts.join('.');
      }
    });

    setExtractedSchedule({
      ...extractedSchedule,
      schedule: {
        ...extractedSchedule.schedule,
        days: updatedDays
      }
    });
    setScheduleMessage({ text: `Overrode all dates to 20${targetYear}`, type: 'success' });
    setTimeout(() => setScheduleMessage(null), 2000);
  };

  const handleFinalizeInjection = async () => {
    if (!extractedSchedule || !selectedUserForSchedule) return;
    setIsSaving(true);
    
    try {
      const { error } = await supabase
        .from('users')
        .update({ 
          schedule: extractedSchedule.schedule,
          schedule_updated_at: new Date().toISOString()
        })
        .eq('auth_user_id', selectedUserForSchedule.auth_user_id);

      if (error) throw error;

      setScheduleMessage({ text: 'Operational Schedule Injected Successfully', type: 'success' });
      setFile(null);
      
      setUsers(prev => (prev || []).map(u => 
        u.auth_user_id === selectedUserForSchedule.auth_user_id 
          ? { ...u, schedule: extractedSchedule.schedule, schedule_updated_at: new Date().toISOString() } 
          : u
      ));

      setTimeout(() => {
        setScheduleMessage(null);
        setIsScheduleModalOpen(false);
        setExtractedSchedule(null);
      }, 2000);

    } catch (err: any) {
      setScheduleMessage({ text: 'Sync Failure: ' + err.message, type: 'error' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") setDragActive(true);
    else if (e.type === "dragleave") setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
      setExtractedSchedule(null);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setExtractedSchedule(null);
    }
  };

  const filteredUsers = (users || []).filter(u => 
    (u.full_name?.toLowerCase().includes(searchQuery.toLowerCase())) || 
    (u.email?.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (u.city?.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const formatDate = (dateString: string) => {
    if (!dateString) return 'No Date Set';
    return new Date(dateString).toLocaleDateString('en-GB');
  };

  const getDetectedYears = () => {
    if (!extractedSchedule?.schedule?.days) return [];
    const years = new Set<string>();
    Object.values(extractedSchedule.schedule.days).forEach((day: any) => {
      const year = day.date.split('.').pop();
      if (year) years.add(year);
    });
    return Array.from(years);
  };

  if (isLoading) return (
    <div className="p-20 flex flex-col items-center justify-center gap-4 text-slate-400 font-['Heebo']">
      <Loader2 className="animate-spin text-indigo-600" size={40} />
      <p className="font-bold uppercase text-[10px] tracking-[0.2em]">Crawling Workforce Clusters...</p>
    </div>
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500 font-['Heebo']">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Users</h1>
          <p className="text-slate-500 text-sm">Managed profiles with active travel-triggered tasks.</p>
        </div>
        <button onClick={fetchData} className="flex items-center gap-2 text-indigo-600 bg-white border border-indigo-100 px-5 py-2.5 rounded-2xl text-xs font-bold hover:bg-indigo-600 hover:text-white transition-all shadow-sm">
          <RefreshCw size={14} />
          Sync Workforce
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-100 text-red-600 p-6 rounded-[2rem] flex items-center gap-4 animate-in slide-in-from-top-4 shadow-sm">
          <AlertTriangle size={24} className="shrink-0" />
          <div className="flex-1">
            <p className="text-xs font-black uppercase tracking-widest leading-relaxed">{error}</p>
          </div>
          <button 
            onClick={fetchData}
            className="px-4 py-2 bg-red-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-700 transition-all shadow-lg shadow-red-100"
          >
            Retry
          </button>
        </div>
      )}

      <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden min-h-[450px] flex flex-col">
        <div className="p-8 border-b border-slate-100 bg-slate-50/30 flex items-center gap-6">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input type="text" dir="auto" placeholder="Search by name or city..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full bg-white border border-slate-200 rounded-2xl pl-12 pr-4 py-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/20 shadow-sm transition-all" />
          </div>
          <div className="hidden lg:flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-600 rounded-xl">
             <Database size={14} />
             <span className="text-[10px] font-black uppercase tracking-widest">{users.length} Profiles</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="px-10 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Staff Member</th>
                <th className="px-10 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Travel & Contract</th>
                <th className="px-10 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Workflow Status</th>
                <th className="px-10 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredUsers.map((user) => {
                const tasks = userTasks[user.auth_user_id] || [];
                const completed = tasks.filter(t => t.status === 'DONE').length;
                const progress = tasks.length > 0 ? (completed / tasks.length) * 100 : 0;

                return (
                  <tr key={user.auth_user_id} className="group hover:bg-slate-50/50 transition-colors">
                    <td className="px-10 py-6">
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-slate-50 rounded-xl text-slate-400">
                           <UserIcon size={18} />
                        </div>
                        <div>
                          <p dir="auto" className="font-bold text-slate-800 text-sm mb-0.5">{user.full_name || 'Anonymous'}</p>
                          <div className="flex items-center gap-3">
                            <span dir="auto" className="text-[11px] text-slate-400 flex items-center gap-1.5"><MapPin size={12} /> {user.city || 'No City'}</span>
                            <span className="text-[11px] text-slate-400 flex items-center gap-1.5"><Mail size={12} /> {user.email || 'N/A'}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-10 py-6">
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-500">
                          <Calendar size={12} />
                          {formatDate(user.travel_date || '')}
                        </div>
                        <span className={`w-fit text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded border ${
                          user.has_contract ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-red-50 text-red-600 border-red-100'
                        }`}>
                          {user.has_contract ? 'Contract Signed' : 'Pending Contract'}
                        </span>
                      </div>
                    </td>
                    <td className="px-10 py-6">
                      <div className="flex flex-col gap-2">
                        <div className="flex flex-wrap gap-1.5 max-w-xs">
                          {user.schedule && (
                            <div className="flex items-center gap-1 px-2 py-1 bg-indigo-50 text-indigo-600 rounded-lg border border-indigo-100 text-[9px] font-black">
                              <FileJson size={10} /> ITINERARY ACTIVE
                            </div>
                          )}
                          {tasks.length > 0 ? tasks.slice(0, 2).map((t: any, i) => (
                            <div key={i} dir="auto" className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[9px] font-bold ${
                              t.status === 'DONE' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 
                              t.status === 'PENDING' ? 'bg-amber-50 text-amber-700 border-amber-100' : 'bg-slate-50 text-slate-600 border-slate-100'
                            }`}>
                              {t.status === 'DONE' ? <CheckCircle size={10} /> : t.status === 'PENDING' ? <Clock size={10} /> : <div className="w-2 h-2 rounded-full bg-slate-300" />}
                              {t.tasks_metadata?.title || 'Unknown Task'}
                            </div>
                          )) : !user.schedule && (
                            <span className="text-[10px] text-slate-300 italic">No tasks triggered.</span>
                          )}
                        </div>
                        <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-indigo-500 transition-all duration-500" style={{ width: `${progress}%` }} />
                        </div>
                      </div>
                    </td>
                    <td className="px-10 py-6 text-right">
                       <div className="flex items-center justify-end gap-3">
                        <button 
                          onClick={() => handleOpenSchedule(user)}
                          title="Upload/Manage Schedule"
                          className={`p-2 rounded-xl transition-all ${user.schedule ? 'text-emerald-500 bg-emerald-50 hover:bg-emerald-100' : 'text-slate-300 hover:text-emerald-600 hover:bg-emerald-50'}`}
                        >
                          <Table size={18} />
                        </button>
                        <button 
                          onClick={() => handleOpenEdit(user)} 
                          className="p-2 text-slate-300 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all"
                        >
                          <Pencil size={18} />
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

      {/* Profile Edit Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 font-['Heebo']">
          <div className="bg-white rounded-[2.5rem] w-full max-w-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 border border-white/20 flex flex-col max-h-[90vh]">
            <div className="p-8 border-b border-slate-50 flex items-center justify-between bg-slate-50/50 shrink-0">
              <div className="flex flex-col">
                <h3 className="text-xl font-black text-slate-800 uppercase tracking-widest">Manage Users</h3>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{formData.full_name}</p>
              </div>
              <button onClick={() => setIsEditModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors p-2"><X size={24} /></button>
            </div>

            {/* Tabs */}
            <div className="flex px-8 border-b border-slate-50 bg-white shrink-0">
              <button 
                onClick={() => setActiveTab('profile')}
                className={`px-6 py-4 text-[10px] font-black uppercase tracking-widest transition-all border-b-2 ${activeTab === 'profile' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
              >
                <div className="flex items-center gap-2">
                  <UserIcon size={14} />
                  Profile & Tasks
                </div>
              </button>
              <button 
                onClick={() => setActiveTab('logistics')}
                className={`px-6 py-4 text-[10px] font-black uppercase tracking-widest transition-all border-b-2 ${activeTab === 'logistics' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
              >
                <div className="flex items-center gap-2">
                  <Ship size={14} />
                  Container Logistics
                </div>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-8">
              {activeTab === 'profile' ? (
                <form onSubmit={handleSaveProfile} className="space-y-6">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Full Name</label>
                    <input required type="text" dir="auto" value={formData.full_name || ''} onChange={e => setFormData({...formData, full_name: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 text-sm outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">City</label>
                      <input type="text" dir="auto" value={formData.city || ''} onChange={e => setFormData({...formData, city: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 text-sm outline-none transition-all" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Travel Date</label>
                      <input type="date" value={formData.travel_date || ''} onChange={e => setFormData({...formData, travel_date: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 text-sm outline-none transition-all" />
                    </div>
                  </div>
                  
                  <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 flex flex-col gap-3">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Operational Data</p>
                    <button 
                      type="button"
                      onClick={() => {
                        const user = users.find(u => u.auth_user_id === editingUserId);
                        if (user) handleOpenSchedule(user);
                      }}
                      className="flex items-center gap-2 text-emerald-600 bg-white border border-emerald-100 px-4 py-2.5 rounded-xl text-xs font-bold hover:bg-emerald-600 hover:text-white transition-all shadow-sm"
                    >
                      <Table size={16} />
                      Import Weekly Schedule (AI Powered)
                    </button>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Phone Number</label>
                    <div className="relative">
                      <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" size={16} />
                      <input type="text" value={formData.phone_number || ''} onChange={e => setFormData({...formData, phone_number: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-12 pr-5 py-3.5 text-sm outline-none transition-all" placeholder="+1..." />
                    </div>
                  </div>
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <input type="checkbox" checked={formData.has_contract} onChange={e => setFormData({...formData, has_contract: e.target.checked})} className="w-5 h-5 rounded border-slate-300 text-indigo-600" />
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Contract is Signed</span>
                  </label>
                  <button disabled={isSaving} type="submit" className="w-full bg-slate-900 text-white py-4.5 rounded-2xl font-black uppercase tracking-widest hover:bg-indigo-600 transition-all shadow-2xl shadow-slate-200 disabled:opacity-50">
                    {isSaving ? 'Saving...' : 'Update User'}
                  </button>
                </form>
              ) : (
                <ContainerEditor 
                  userId={editingUserId!} 
                  userName={formData.full_name || ''} 
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Schedule Import Modal */}
      {isScheduleModalOpen && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-md z-[110] flex items-center justify-center p-4 font-['Heebo']">
          <div className="bg-white rounded-[3rem] w-full max-w-4xl max-h-[90vh] shadow-[0_50px_100px_-20px_rgba(0,0,0,0.5)] overflow-hidden animate-in zoom-in-95 duration-300 border border-white/20 flex flex-col">
            <div className="p-8 border-b border-slate-50 flex items-center justify-between bg-slate-50/50 shrink-0">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-indigo-100 text-indigo-600 rounded-2xl shadow-sm">
                   <FileSpreadsheet size={24} />
                </div>
                <div>
                  <h3 className="text-xl font-black text-slate-800 uppercase tracking-widest">AI Schedule Sync</h3>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">{selectedUserForSchedule?.full_name}</p>
                </div>
              </div>
              <button onClick={() => setIsScheduleModalOpen(false)} className="text-slate-400 hover:text-slate-600 p-2 transition-colors"><X size={24} /></button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-8 space-y-6">
              {scheduleMessage && (
                <div className={`p-6 rounded-2xl flex items-center gap-4 animate-in slide-in-from-top-4 ${
                  scheduleMessage.type === 'success' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-red-50 text-red-600 border border-red-100'
                }`}>
                   {scheduleMessage.type === 'success' ? <CheckCircle2 size={24} /> : <AlertCircle size={24} />}
                   <p className="font-bold uppercase tracking-widest text-xs">{scheduleMessage.text}</p>
                </div>
              )}

              {!extractedSchedule ? (
                <div 
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                  className={`relative group border-4 border-dashed rounded-[2.5rem] p-16 flex flex-col items-center justify-center transition-all duration-500 cursor-pointer ${
                    dragActive ? 'border-indigo-500 bg-indigo-50/50 scale-[0.98]' : 'border-slate-100 hover:border-slate-200 hover:bg-slate-50/50'
                  }`}
                >
                  <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" accept=".xlsx, .xls, .csv" onChange={handleFileInput} />
                  <div className={`p-8 rounded-[2rem] mb-6 transition-all duration-500 ${
                    file ? 'bg-emerald-500 text-white scale-110 shadow-xl' : 'bg-slate-50 text-slate-300 group-hover:bg-indigo-600 group-hover:text-white'
                  }`}>
                    {file ? <CheckCircle2 size={40} /> : <Upload size={40} />}
                  </div>
                  
                  {file ? (
                    <div className="text-center animate-in zoom-in-95">
                      <p className="font-black text-slate-800 uppercase tracking-widest text-sm mb-1">{file.name}</p>
                      <p className="text-[10px] font-black text-emerald-500 uppercase tracking-[0.2em]">Ready for Analysis • {(file.size / 1024).toFixed(1)} KB</p>
                      <button onClick={(e) => { e.stopPropagation(); setFile(null); }} className="mt-4 text-red-500 text-[10px] font-black uppercase tracking-widest hover:underline">Clear Selection</button>
                    </div>
                  ) : (
                    <div className="text-center group-hover:translate-y-[-4px] transition-transform duration-500">
                      <p className="font-black text-slate-800 uppercase tracking-[0.2em] text-sm mb-2">Drag & Drop Operational Grid Here</p>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Bilingual AI extraction from Excel/CSV</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-8 animate-in fade-in duration-700">
                  {/* Year Ambiguity Resolver */}
                  <div className="bg-amber-50 border border-amber-200 rounded-[2rem] p-8 space-y-4">
                    <div className="flex items-center gap-3 text-amber-700">
                       <AlertTriangle size={24} />
                       <div>
                         <h4 className="font-black uppercase tracking-widest text-sm">Year Consistency Check</h4>
                         <p className="text-[10px] font-bold opacity-80 uppercase tracking-widest">Detected years: {getDetectedYears().map(y => `20${y}`).join(', ')}</p>
                       </div>
                    </div>
                    
                    <div className="flex flex-col sm:flex-row items-center gap-4 bg-white/50 p-4 rounded-2xl">
                       <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Target Year Override:</label>
                       <div className="flex items-center gap-2">
                         {['25', '26', '27'].map(y => (
                           <button 
                            key={y}
                            onClick={() => setTargetYear(y)}
                            className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${targetYear === y ? 'bg-indigo-600 text-white shadow-lg' : 'bg-white text-slate-400 border border-slate-200'}`}
                           >
                            20{y}
                           </button>
                         ))}
                       </div>
                       <button 
                        onClick={handleApplyYearOverride}
                        className="sm:ml-auto flex items-center gap-2 bg-slate-900 text-white px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-amber-600 transition-all"
                       >
                         <RefreshCw size={14} /> Apply to all events
                       </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                     <h4 dir="auto" className="text-xs font-black uppercase tracking-widest text-slate-400">Review extraction for: {extractedSchedule.person_name}</h4>
                     <button onClick={() => setExtractedSchedule(null)} className="text-[9px] font-black uppercase tracking-widest text-red-500 hover:underline">Re-upload File</button>
                  </div>
                  
                  <div className="grid grid-cols-1 gap-6">
                    {Object.entries(extractedSchedule?.schedule?.days || {}).map(([key, day]: [string, any]) => (
                      <div key={key} className="bg-slate-50 border border-slate-200 rounded-[2.5rem] p-8 shadow-inner relative group/day">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center text-lg font-black text-indigo-600 border border-slate-100 shadow-sm">{key}</div>
                            <div>
                              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">{day.day_of_week}</p>
                              <div className="flex items-center gap-2">
                                <input 
                                  type="text" 
                                  value={day.date || ''} 
                                  onChange={(e) => {
                                    const updated = {...extractedSchedule};
                                    updated.schedule.days[key].date = e.target.value;
                                    setExtractedSchedule(updated);
                                  }}
                                  className="text-lg font-black text-slate-800 bg-transparent border-none p-0 focus:ring-0 w-32 outline-none" 
                                />
                                <Pencil size={12} className="text-slate-300 opacity-0 group-hover/day:opacity-100" />
                              </div>
                            </div>
                          </div>
                          {(day.agent_he || day.agent_en) && (
                            <div dir="auto" className="flex items-center gap-2 bg-white text-indigo-600 px-4 py-2 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-sm border border-indigo-100">
                               <UserCheck size={14} /> {day.agent_he || day.agent_en}
                            </div>
                          )}
                        </div>
                        
                        <div className="space-y-3">
                          {Object.entries(day.events || {}).map(([evKey, ev]: [string, any], i: number) => (
                            <div key={i} className="bg-white p-5 rounded-3xl border border-slate-100 flex items-center gap-4 shadow-sm hover:border-indigo-200 transition-all">
                               <div className={`p-3 rounded-2xl ${
                                 ev.type === 'flight' ? 'bg-blue-50 text-blue-500' :
                                 ev.type === 'business' ? 'bg-orange-50 text-orange-500' :
                                 ev.type === 'accommodation' ? 'bg-emerald-50 text-emerald-500' : 'bg-slate-50 text-slate-400'
                               }`}>
                                 {ev.type === 'flight' ? <Plane size={20} /> : 
                                  ev.type === 'business' ? <Briefcase size={20} /> : 
                                  ev.type === 'accommodation' ? <Hotel size={20} /> : <Activity size={20} />}
                               </div>
                               <div className="flex-1 min-w-0">
                                 <div className="flex items-center justify-between mb-1">
                                    <input 
                                      dir="auto"
                                      type="text"
                                      value={ev.description_he || ''}
                                      onChange={(e) => {
                                        const updated = {...extractedSchedule};
                                        updated.schedule.days[key].events[evKey].description_he = e.target.value;
                                        setExtractedSchedule(updated);
                                      }}
                                      className="text-sm font-bold text-slate-800 bg-transparent border-none p-0 focus:ring-0 w-full outline-none"
                                    />
                                    <input 
                                      type="text"
                                      value={ev.time || ''}
                                      onChange={(e) => {
                                        const updated = {...extractedSchedule};
                                        updated.schedule.days[key].events[evKey].time = e.target.value;
                                        setExtractedSchedule(updated);
                                      }}
                                      className="text-xs font-mono text-indigo-500 bg-transparent border-none p-0 focus:ring-0 w-12 text-right outline-none"
                                    />
                                 </div>
                                 <input 
                                    dir="auto"
                                    type="text"
                                    value={ev.description_en || ''}
                                    onChange={(e) => {
                                      const updated = {...extractedSchedule};
                                      updated.schedule.days[key].events[evKey].description_en = e.target.value;
                                      setExtractedSchedule(updated);
                                    }}
                                    className="text-[11px] text-slate-400 italic bg-transparent border-none p-0 focus:ring-0 w-full outline-none"
                                 />
                               </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="p-8 border-t border-slate-50 bg-slate-50/50 flex flex-col sm:flex-row items-center gap-4 shrink-0">
               <div className="flex items-center gap-3 text-slate-400 mr-auto">
                 <Cpu size={18} />
                 <span className="text-[10px] font-black uppercase tracking-widest">Neural Data Processor Active</span>
               </div>
               
               {!extractedSchedule ? (
                 <button 
                  disabled={!file || isSaving}
                  onClick={handleAnalyzeFile}
                  className="w-full sm:w-auto bg-slate-900 text-white px-10 py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-indigo-600 disabled:opacity-50 transition-all shadow-xl shadow-slate-200"
                >
                  {isSaving ? (
                    <div className="flex items-center justify-center gap-3">
                      <Loader2 className="animate-spin" size={18} />
                      <span>Analyzing Stream...</span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center gap-3">
                      <Cpu size={20} />
                      <span>Analyze & Extract</span>
                    </div>
                  )}
                </button>
               ) : (
                 <div className="flex items-center gap-4 w-full sm:w-auto">
                   <button 
                    onClick={() => setExtractedSchedule(null)}
                    className="flex-1 sm:flex-none px-8 py-4 rounded-2xl font-black uppercase tracking-widest text-slate-400 hover:bg-slate-100 transition-all"
                   >
                     Discard
                   </button>
                   <button 
                    disabled={isSaving}
                    onClick={handleFinalizeInjection}
                    className="flex-1 sm:flex-none bg-indigo-600 text-white px-12 py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-100 flex items-center justify-center gap-3"
                   >
                     {isSaving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                     Finalize Sync
                   </button>
                 </div>
               )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UsersView;
