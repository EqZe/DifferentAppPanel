
import React, { useState, useEffect } from 'react';
import { Plus, Hash, Trash2, Loader2, X, ListFilter, CheckCircle2, Circle, Pencil, AlertCircle } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { TaskMetadata } from '../types';

const TasksView: React.FC = () => {
  const [templates, setTemplates] = useState<TaskMetadata[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  const [formData, setFormData] = useState<Partial<TaskMetadata>>({
    title: '',
    description: '',
    due_date_offset_days: 0,
    display_order: 0,
    is_active: true,
    requires_pending: false
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const { data, error } = await supabase
        .from('tasks_metadata')
        .select('*')
        .order('display_order', { ascending: true });
      
      if (error) throw error;
      if (data) setTemplates(data);
    } catch (err: any) {
      console.error('Task Template Fetch Error:', err);
      const message = err.message?.includes('fetch') ? "Network connection failure. Please check your internet connection." : err.message;
      setError(message || "Failed to load task templates.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenModal = (template?: TaskMetadata) => {
    if (template) {
      setEditingId(template.id);
      setFormData({
        title: template.title,
        description: template.description,
        due_date_offset_days: template.due_date_offset_days,
        display_order: template.display_order,
        is_active: template.is_active,
        requires_pending: template.requires_pending
      });
    } else {
      setEditingId(null);
      setFormData({ title: '', description: '', due_date_offset_days: 0, display_order: 0, is_active: true, requires_pending: false });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    
    if (editingId) {
      const { data, error } = await supabase
        .from('tasks_metadata')
        .update(formData)
        .eq('id', editingId)
        .select()
        .single();
      
      if (!error && data) {
        setTemplates((templates || []).map(t => t.id === editingId ? data : t).sort((a, b) => a.display_order - b.display_order));
        setIsModalOpen(false);
      }
    } else {
      const { data, error } = await supabase.from('tasks_metadata').insert([formData]).select().single();
      if (!error && data) {
        setTemplates([...(templates || []), data].sort((a, b) => a.display_order - b.display_order));
        setIsModalOpen(false);
      }
    }
    setIsSaving(false);
  };

  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleDelete = (id: string) => {
    setDeletingTaskId(id);
    setDeleteError(null);
  };

  const confirmDelete = async () => {
    if (!deletingTaskId) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const { error } = await supabase.from('tasks_metadata').delete().eq('id', deletingTaskId);
      if (error) throw error;
      setTemplates((templates || []).filter(t => t.id !== deletingTaskId));
      setDeletingTaskId(null);
    } catch (err: any) {
      console.error('Delete Error:', err);
      setDeleteError(err.message || "Failed to delete task template.");
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) return (
    <div className="p-20 flex flex-col items-center justify-center gap-4 text-slate-400 font-['Heebo']">
      <Loader2 className="animate-spin text-indigo-600" size={40} />
      <p className="font-bold uppercase text-[10px] tracking-[0.2em]">Syncing Template Library...</p>
    </div>
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500 font-['Heebo']">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Task Metadata Templates</h1>
          <p className="text-slate-500 text-sm">Automated tasks triggered by user travel dates.</p>
        </div>
        <button onClick={() => handleOpenModal()} className="bg-slate-900 text-white flex items-center gap-2 px-6 py-3 rounded-2xl hover:bg-indigo-600 transition-all font-bold shadow-xl shadow-slate-200">
          <Plus size={20} />
          <span>Add Template</span>
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-100 text-red-600 p-6 rounded-[2rem] flex items-center gap-4 animate-in slide-in-from-top-4 shadow-sm">
          <AlertCircle size={24} className="shrink-0" />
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

      <div className="bg-white rounded-[2rem] border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest w-16">#</th>
                <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Template Name</th>
                <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Offset (Days)</th>
                <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Logic Flags</th>
                <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {(templates || []).map((template) => (
                <tr key={template.id} className={`group transition-colors ${!template.is_active ? 'bg-slate-50/50 opacity-60' : 'hover:bg-slate-50/50'}`}>
                  <td className="px-8 py-6 text-[11px] font-black text-slate-300">
                    {template.display_order}
                  </td>
                  <td className="px-8 py-6 max-w-md">
                    <div className="flex flex-col">
                      <span dir="auto" className="font-bold text-slate-800 text-sm mb-1">{template.title}</span>
                      <p dir="auto" className="text-xs text-slate-400 line-clamp-1 italic">{template.description}</p>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-2 text-[11px] font-bold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-lg w-fit">
                      <Hash size={12} />
                      {template.due_date_offset_days > 0 ? `+${template.due_date_offset_days}` : template.due_date_offset_days} Days
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1.5">
                        {template.is_active ? <CheckCircle2 size={14} className="text-emerald-500" /> : <Circle size={14} className="text-slate-300" />}
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Active</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-8 py-6 text-right">
                    <div className="flex items-center justify-end gap-3">
                      <button onClick={() => handleOpenModal(template)} className="p-2 text-slate-300 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all">
                        <Pencil size={18} />
                      </button>
                      <button onClick={() => handleDelete(template.id)} className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all">
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          {templates.length === 0 && (
            <div className="py-24 flex flex-col items-center justify-center text-slate-300">
              <ListFilter size={48} className="mb-4 opacity-20" />
              <p className="font-bold text-slate-400">Template Library Empty</p>
            </div>
          )}
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 font-['Heebo']">
          <div className="bg-white rounded-[2.5rem] w-full max-w-md shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 border border-white/20">
            <div className="p-8 border-b border-slate-50 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-xl font-black text-slate-800 uppercase tracking-widest">{editingId ? 'Edit' : 'New'} Task Template</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors"><X size={24} /></button>
            </div>
            <form onSubmit={handleSave} className="p-8 space-y-6">
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Template Title</label>
                <input required type="text" dir="auto" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 text-sm outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Offset Days</label>
                  <input type="number" value={formData.due_date_offset_days} onChange={e => setFormData({...formData, due_date_offset_days: parseInt(e.target.value)})} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 text-sm outline-none transition-all" />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Sort Order</label>
                  <input type="number" value={formData.display_order} onChange={e => setFormData({...formData, display_order: parseInt(e.target.value)})} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 text-sm outline-none transition-all" />
                </div>
              </div>
              <div className="flex gap-6">
                <label className="flex items-center gap-2 cursor-pointer group">
                  <input type="checkbox" checked={formData.is_active} onChange={e => setFormData({...formData, is_active: e.target.checked})} className="w-4 h-4 rounded border-slate-300 text-indigo-600" />
                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Active</span>
                </label>
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Operational Logic</label>
                <textarea rows={3} dir="auto" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 text-sm outline-none resize-none transition-all" placeholder="Workflow details..." />
              </div>
              <button disabled={isSaving} type="submit" className="w-full bg-slate-900 text-white py-4.5 rounded-2xl font-black uppercase tracking-widest hover:bg-indigo-600 transition-all shadow-2xl shadow-slate-200 disabled:opacity-50">
                {isSaving ? 'Saving...' : 'Commit Template'}
              </button>
            </form>
          </div>
        </div>
      )}
      {/* Delete Confirmation Modal */}
      {deletingTaskId && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 font-['Heebo']">
          <div className="bg-white rounded-[2.5rem] w-full max-w-md shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 border border-white/20">
            <div className="p-8 text-center">
              <div className="w-20 h-20 bg-red-50 text-red-500 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <Trash2 size={40} />
              </div>
              <h3 className="text-xl font-black text-slate-800 uppercase tracking-widest mb-2">Delete Template?</h3>
              <p className="text-slate-500 text-sm mb-8">This action cannot be undone. New users will no longer receive this task automatically.</p>
              
              {deleteError && (
                <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl text-red-600 text-[10px] font-black uppercase tracking-widest">
                  {deleteError}
                </div>
              )}

              <div className="flex gap-4">
                <button 
                  onClick={() => setDeletingTaskId(null)}
                  className="flex-1 px-8 py-4 rounded-2xl font-black uppercase tracking-widest text-slate-400 hover:bg-slate-50 transition-all"
                >
                  Cancel
                </button>
                <button 
                  onClick={confirmDelete}
                  disabled={isDeleting}
                  className="flex-1 bg-red-600 text-white px-8 py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-red-700 transition-all shadow-xl shadow-red-100 flex items-center justify-center gap-2"
                >
                  {isDeleting ? <Loader2 size={18} className="animate-spin" /> : <Trash2 size={18} />}
                  <span>{isDeleting ? 'Deleting...' : 'Delete'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TasksView;