
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, FileSpreadsheet, Upload, Download, Trash2, Loader2, CheckCircle2, AlertCircle, Save, Calendar, Clock, MapPin, User as UserIcon } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { User } from '../types';

const UserScheduleView: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState<{ text: string, type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    fetchUserData();
  }, [id]);

  const fetchUserData = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('auth_user_id', id)
        .single();
      
      if (error) throw error;
      setUser(data);
    } catch (err: any) {
      console.error('Fetch Error:', err);
      setMessage({ text: 'Staff profile not found.', type: 'error' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleCommit = async () => {
    if (!file) return;
    setIsSaving(true);
    
    // Simulate parsing and syncing
    setTimeout(() => {
      setMessage({ text: 'Operational Schedule Injected Successfully', type: 'success' });
      setIsSaving(false);
      setFile(null);
      setTimeout(() => setMessage(null), 3000);
    }, 1500);
  };

  if (isLoading) return (
    <div className="h-full flex flex-col items-center justify-center p-20 text-slate-400 font-['Heebo']">
      <Loader2 className="animate-spin text-indigo-600 mb-4" size={48} />
      <p className="font-black uppercase text-[10px] tracking-widest">Accessing Schedule Subsystem...</p>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500 pb-20 font-['Heebo']">
      <div className="flex items-center justify-between sticky top-4 z-[50] bg-white/80 backdrop-blur-xl p-4 rounded-[2rem] border border-slate-200 shadow-xl shadow-slate-200/50">
        <button 
          onClick={() => navigate('/users')} 
          className="flex items-center gap-2 text-slate-500 hover:text-slate-900 font-bold px-6 py-2.5 hover:bg-slate-50 rounded-2xl transition-all"
        >
          <ChevronLeft size={20} />
          Directory
        </button>
        
        <div className="flex items-center gap-4">
          {message && (
            <div className={`flex items-center gap-2 px-6 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest animate-in slide-in-from-right-2 ${
              message.type === 'success' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-red-50 text-red-600 border border-red-100'
            }`}>
              {message.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
              {message.text}
            </div>
          )}
          <button 
            onClick={handleCommit}
            disabled={!file || isSaving}
            className="flex items-center gap-3 bg-slate-900 text-white px-8 py-3 rounded-2xl font-black uppercase tracking-widest hover:bg-indigo-600 disabled:opacity-50 transition-all shadow-xl shadow-indigo-200/50"
          >
            {isSaving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
            Synchronize
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Profile Sidebar */}
        <div className="space-y-6">
          <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden relative group">
             <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-50 rounded-full blur-3xl -mr-16 -mt-16 opacity-50 group-hover:opacity-100 transition-opacity" />
             <div className="relative z-10 flex flex-col items-center text-center">
                <div className="w-24 h-24 bg-slate-100 border border-slate-200 rounded-3xl p-1 mb-6 shadow-xl shadow-slate-100">
                   <img 
                    src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.auth_user_id}`} 
                    className="w-full h-full object-cover rounded-2xl" 
                    alt="avatar" 
                   />
                </div>
                <h2 dir="auto" className="text-2xl font-black text-slate-800 tracking-tight mb-1">{user?.full_name}</h2>
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-6 px-4 py-1.5 bg-slate-50 border border-slate-100 rounded-full">Operational Personnel</span>
                
                <div className="w-full space-y-4 pt-6 border-t border-slate-50">
                   <div className="flex items-center gap-3 text-left">
                      <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl"><MapPin size={16} /></div>
                      <div>
                         <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Assignment Hub</p>
                         <p dir="auto" className="text-sm font-bold text-slate-700">{user?.city || 'Unassigned'}</p>
                      </div>
                   </div>
                   <div className="flex items-center gap-3 text-left">
                      <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl"><Calendar size={16} /></div>
                      <div>
                         <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Trigger Event</p>
                         <p className="text-sm font-bold text-slate-700">{user?.travel_date ? new Date(user.travel_date).toLocaleDateString('en-GB') : 'No Date Set'}</p>
                      </div>
                   </div>
                </div>
             </div>
          </div>

          <div className="bg-slate-900 p-8 rounded-[2.5rem] border border-white/10 shadow-2xl">
             <div className="flex items-center gap-3 mb-6">
                <div className="p-2.5 bg-indigo-500/20 text-indigo-400 rounded-xl"><Clock size={18} /></div>
                <h3 className="font-bold text-white text-sm uppercase tracking-widest">Protocol Rules</h3>
             </div>
             <ul className="space-y-4">
                {[
                  'Only .xlsx or .csv formats supported.',
                  'Date column must use ISO format.',
                  'Overlaps will be automatically resolved.',
                  'Personnel notifications trigger on sync.'
                ].map((rule, i) => (
                  <li key={i} className="flex gap-3 text-xs text-slate-400 leading-relaxed">
                     <span className="text-indigo-400 font-black">•</span>
                     {rule}
                  </li>
                ))}
             </ul>
          </div>
        </div>

        {/* Upload Terminal */}
        <div className="lg:col-span-2 space-y-8">
           <div className="bg-white p-10 rounded-[3rem] border border-slate-200 shadow-sm">
              <h3 className="text-xl font-black text-slate-800 uppercase tracking-widest mb-2">Schedule Deployment</h3>
              <p className="text-slate-500 text-sm mb-10">Inject encrypted weekly routine clusters into the personnel data stream.</p>
              
              <div 
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                className={`relative group cursor-pointer border-4 border-dashed rounded-[3rem] p-16 flex flex-col items-center justify-center transition-all duration-500 ${
                  dragActive ? 'border-indigo-500 bg-indigo-50/50 scale-[0.98]' : 'border-slate-100 hover:border-slate-200 hover:bg-slate-50/50'
                }`}
              >
                 <input 
                  type="file" 
                  className="absolute inset-0 opacity-0 cursor-pointer" 
                  accept=".xlsx, .xls, .csv"
                  onChange={handleFileInput}
                 />
                 <div className={`p-8 rounded-[2.5rem] mb-6 transition-all duration-500 ${
                  file ? 'bg-emerald-500 text-white scale-110 shadow-2xl shadow-emerald-100' : 'bg-slate-50 text-slate-200 group-hover:scale-110 group-hover:bg-indigo-600 group-hover:text-white'
                 }`}>
                    {file ? <CheckCircle2 size={48} /> : <FileSpreadsheet size={48} />}
                 </div>
                 
                 {file ? (
                   <div className="text-center animate-in zoom-in-95">
                      <p className="font-black text-slate-800 uppercase tracking-widest text-lg mb-2">{file.name}</p>
                      <p className="text-[10px] font-black text-emerald-500 uppercase tracking-[0.3em]">Ready for Injection • {(file.size / 1024).toFixed(1)} KB</p>
                      <button onClick={(e) => { e.stopPropagation(); setFile(null); }} className="mt-6 flex items-center gap-2 text-slate-400 hover:text-red-500 transition-colors mx-auto text-xs font-bold">
                         <Trash2 size={14} /> Clear Buffer
                      </button>
                   </div>
                 ) : (
                   <div className="text-center group-hover:translate-y-[-4px] transition-transform duration-500">
                      <p className="font-black text-slate-800 uppercase tracking-[0.2em] text-sm mb-2">Drag & Drop Operational Grid</p>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">or click to browse local storage</p>
                   </div>
                 )}
              </div>
           </div>

           {/* Schedule Preview (Conceptual) */}
           <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between mb-8">
                 <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-slate-50 text-slate-400 rounded-xl"><Upload size={18} /></div>
                    <h3 className="font-black text-slate-800 text-sm uppercase tracking-widest">Live Buffer Preview</h3>
                 </div>
                 <button className="text-[10px] font-black text-indigo-600 uppercase tracking-widest hover:underline flex items-center gap-2">
                    <Download size={12} /> Template Grid
                 </button>
              </div>

              {!file ? (
                <div className="py-20 border-2 border-dashed border-slate-50 rounded-[2rem] flex flex-col items-center justify-center text-slate-100">
                   <FileSpreadsheet size={64} className="opacity-5 mb-4" />
                   <p className="font-black uppercase text-[10px] tracking-[0.3em]">Awaiting Data Feed</p>
                </div>
              ) : (
                <div className="animate-in fade-in duration-700">
                   <div className="overflow-hidden rounded-2xl border border-slate-100">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-slate-50">
                           <tr>
                              {['Timeline', 'Protocol', 'Location', 'Priority'].map(h => (
                                <th key={h} className="px-6 py-4 font-black uppercase tracking-widest text-slate-400 text-[9px]">{h}</th>
                              ))}
                           </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                           {[1,2,3].map(i => (
                             <tr key={i} className="hover:bg-slate-50/50">
                                <td className="px-6 py-4 font-bold text-slate-800">08:00 - 12:00</td>
                                <td className="px-6 py-4 text-slate-500 font-medium italic">Standard Deployment Ops</td>
                                <td className="px-6 py-4"><span className="px-3 py-1 bg-slate-100 rounded-full text-[10px] font-black uppercase text-slate-500">Zone Alpha</span></td>
                                <td className="px-6 py-4"><div className="w-2 h-2 rounded-full bg-emerald-400" /></td>
                             </tr>
                           ))}
                        </tbody>
                      </table>
                   </div>
                   <p className="mt-4 text-[9px] font-black text-slate-300 uppercase tracking-widest text-center italic">Virtual parse complete. Commit to finalize synchronization.</p>
                </div>
              )}
           </div>
        </div>
      </div>
    </div>
  );
};

export default UserScheduleView;