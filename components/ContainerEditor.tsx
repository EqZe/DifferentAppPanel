
import React, { useState, useEffect } from 'react';
import { 
  Loader2, 
  RefreshCw, 
  Plus, 
  Pencil, 
  Trash2, 
  X, 
  Save, 
  Box,
  Truck,
  Ship,
  CheckCircle2,
  AlertCircle,
  ArrowRight
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import { UserContainer } from '../types';

interface ContainerEditorProps {
  userId: string;
  userName: string;
}

const ContainerEditor: React.FC<ContainerEditorProps> = ({ userId, userName }) => {
  const [containers, setContainers] = useState<UserContainer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingContainer, setEditingContainer] = useState<UserContainer | null>(null);
  const [formData, setFormData] = useState<Partial<UserContainer>>({});

  useEffect(() => {
    fetchContainers();
  }, [userId]);

  const fetchContainers = async () => {
    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('user_containers')
        .select('*')
        .eq('user', userName) // Or use userId if the schema allows, but request said 'user' column
        .order('created_at', { ascending: false });

      if (error) throw error;
      setContainers(data || []);
    } catch (err) {
      console.error('Error fetching containers:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenAdd = () => {
    setEditingContainer(null);
    setFormData({
      user: userName,
      container_id_per_user: '',
      items_ready: null,
      items_paid: null,
      items_in_garage: null,
      items_on_container: null,
      container_sent: null,
      container_arrive: null
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (container: UserContainer) => {
    setEditingContainer(container);
    setFormData({ ...container });
    setIsModalOpen(true);
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this container record?')) return;
    
    try {
      const { error } = await supabase
        .from('user_containers')
        .delete()
        .eq('id', id);

      if (error) throw error;
      setContainers(containers.filter(c => c.id !== id));
    } catch (err: any) {
      alert('Delete failed: ' + err.message);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    try {
      if (editingContainer) {
        const { data, error } = await supabase
          .from('user_containers')
          .update(formData)
          .eq('id', editingContainer.id)
          .select()
          .single();

        if (error) throw error;
        setContainers(containers.map(c => c.id === editingContainer.id ? data : c));
      } else {
        const { data, error } = await supabase
          .from('user_containers')
          .insert([formData])
          .select()
          .single();

        if (error) throw error;
        setContainers([data, ...containers]);
      }
      setIsModalOpen(false);
    } catch (err: any) {
      alert('Save failed: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('en-GB');
  };

  const StepBadge: React.FC<{ label: string, date: string | null, icon: React.ReactNode }> = ({ label, date, icon }) => (
    <div className={`flex flex-col gap-1 p-2 rounded-xl border transition-all ${date ? 'bg-emerald-50 border-emerald-100 text-emerald-700' : 'bg-slate-50 border-slate-100 text-slate-400'}`}>
      <div className="flex items-center gap-1.5">
        {icon}
        <span className="text-[8px] font-black uppercase tracking-widest">{label}</span>
      </div>
      <span className="text-[9px] font-bold">{date ? formatDate(date) : 'Pending'}</span>
    </div>
  );

  if (isLoading) return (
    <div className="py-12 flex flex-col items-center justify-center gap-4 text-slate-400">
      <Loader2 className="animate-spin text-indigo-600" size={32} />
      <p className="font-bold uppercase text-[9px] tracking-[0.2em]">Loading Logistics...</p>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Active Containers</h4>
        <button onClick={handleOpenAdd} className="flex items-center gap-2 text-indigo-600 bg-indigo-50 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-600 hover:text-white transition-all">
          <Plus size={14} />
          Add Container
        </button>
      </div>

      <div className="space-y-4">
        {containers.map((container) => (
          <div key={container.id} className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm hover:border-indigo-200 transition-all group">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-slate-900 text-white rounded-xl">
                  <Box size={16} />
                </div>
                <div>
                  <p className="text-xs font-black text-slate-800 uppercase tracking-tight">ID: {container.container_id_per_user}</p>
                  <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">Created: {formatDate(container.created_at || null)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={() => handleOpenEdit(container)} className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all">
                  <Pencil size={14} />
                </button>
                <button onClick={() => handleDelete(container.id)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              <StepBadge label="Ready" date={container.items_ready} icon={<CheckCircle2 size={10} />} />
              <StepBadge label="Paid" date={container.items_paid} icon={<RefreshCw size={10} />} />
              <StepBadge label="Garage" date={container.items_in_garage} icon={<Box size={10} />} />
              <StepBadge label="Loaded" date={container.items_on_container} icon={<Truck size={10} />} />
              <StepBadge label="Sent" date={container.container_sent} icon={<Ship size={10} />} />
              <StepBadge label="Arrived" date={container.container_arrive} icon={<ArrowRight size={10} />} />
            </div>
          </div>
        ))}

        {containers.length === 0 && (
          <div className="py-12 border-2 border-dashed border-slate-100 rounded-[2rem] flex flex-col items-center justify-center gap-3 text-slate-300">
            <Box size={32} />
            <p className="text-[10px] font-black uppercase tracking-widest">No containers assigned</p>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[120] flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] w-full max-w-lg shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 border border-white/20">
            <div className="p-6 border-b border-slate-50 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest">
                {editingContainer ? 'Update Container' : 'New Container'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Container ID</label>
                <input 
                  required 
                  type="text" 
                  value={formData.container_id_per_user || ''} 
                  onChange={e => setFormData({...formData, container_id_per_user: e.target.value})} 
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all" 
                  placeholder="e.g. CONT-001"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Items Ready</label>
                  <input type="date" value={formData.items_ready || ''} onChange={e => setFormData({...formData, items_ready: e.target.value || null})} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs outline-none transition-all" />
                </div>
                <div>
                  <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Items Paid</label>
                  <input type="date" value={formData.items_paid || ''} onChange={e => setFormData({...formData, items_paid: e.target.value || null})} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs outline-none transition-all" />
                </div>
                <div>
                  <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5">In Garage</label>
                  <input type="date" value={formData.items_in_garage || ''} onChange={e => setFormData({...formData, items_in_garage: e.target.value || null})} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs outline-none transition-all" />
                </div>
                <div>
                  <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5">On Container</label>
                  <input type="date" value={formData.items_on_container || ''} onChange={e => setFormData({...formData, items_on_container: e.target.value || null})} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs outline-none transition-all" />
                </div>
                <div>
                  <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Sent</label>
                  <input type="date" value={formData.container_sent || ''} onChange={e => setFormData({...formData, container_sent: e.target.value || null})} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs outline-none transition-all" />
                </div>
                <div>
                  <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Arrived</label>
                  <input type="date" value={formData.container_arrive || ''} onChange={e => setFormData({...formData, container_arrive: e.target.value || null})} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs outline-none transition-all" />
                </div>
              </div>

              <button 
                disabled={isSaving} 
                type="submit" 
                className="w-full bg-slate-900 text-white py-3.5 rounded-xl font-black uppercase tracking-widest hover:bg-indigo-600 transition-all shadow-xl shadow-slate-200 disabled:opacity-50 flex items-center justify-center gap-2 text-[10px]"
              >
                {isSaving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                {isSaving ? 'Saving...' : editingContainer ? 'Update Record' : 'Create Record'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ContainerEditor;
