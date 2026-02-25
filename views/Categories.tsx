
import React, { useState, useEffect } from 'react';
import { Plus, FolderPlus, Trash2, Pencil, Tags, Loader2, X, Circle, CheckCircle2, ListOrdered, Link2, Hash } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { Category } from '../types';

const CategoriesView: React.FC = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Partial<Category> | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    const { data } = await supabase.from('categories').select('*').order('display_order');
    if (data) setCategories(data);
    setIsLoading(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory?.name) return;
    
    setIsSaving(true);
    const payload = {
      ...editingCategory,
      display_order: editingCategory.display_order || 0,
      is_active: editingCategory.is_active ?? true,
      icon_name: editingCategory.icon_name || 'folder'
    };

    const { data, error } = editingCategory.id 
      ? await supabase.from('categories').update(payload).eq('id', editingCategory.id).select().single()
      : await supabase.from('categories').insert([payload]).select().single();

    if (!error) {
      if (editingCategory.id) {
        setCategories((categories || []).map(c => c.id === data.id ? data : c).sort((a,b) => a.display_order - b.display_order));
      } else {
        setCategories([...(categories || []), data].sort((a,b) => a.display_order - b.display_order));
      }
      setIsModalOpen(false);
      setEditingCategory(null);
    } else {
      alert(error.message);
    }
    setIsSaving(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this category?')) return;
    const { error } = await supabase.from('categories').delete().eq('id', id);
    if (!error) setCategories((categories || []).filter(c => c.id !== id));
  };

  if (isLoading) return (
    <div className="p-20 flex flex-col items-center justify-center gap-4 font-['Heebo']">
      <Loader2 className="animate-spin text-indigo-600" size={40} />
      <p className="text-slate-400 font-bold uppercase text-[10px] tracking-[0.2em]">Resolving Taxonomy Nodes...</p>
    </div>
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500 font-['Heebo']">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">System Taxonomy</h1>
          <p className="text-slate-500 text-sm">Organize posts into hierarchical clusters.</p>
        </div>
        <button 
          onClick={() => { setEditingCategory({ name: '', description: '', display_order: 0, icon_name: 'folder', is_active: true }); setIsModalOpen(true); }}
          className="flex items-center justify-center gap-2 bg-slate-900 text-white px-6 py-3 rounded-2xl font-bold hover:bg-indigo-600 transition-all shadow-xl shadow-slate-200"
        >
          <FolderPlus size={20} />
          <span>Add Category</span>
        </button>
      </header>

      <div className="bg-white rounded-[2rem] border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest w-16">Ord.</th>
                <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Category Identifier</th>
                <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">System Icon</th>
                <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {(categories || []).map((category) => (
                <tr key={category.id} className={`group transition-colors ${!category.is_active ? 'bg-slate-50/50 opacity-60' : 'hover:bg-slate-50/50'}`}>
                  <td className="px-8 py-6 text-[11px] font-black text-slate-300">
                    {category.display_order}
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex flex-col">
                      <span dir="auto" className="font-bold text-slate-800 text-sm">{category.name}</span>
                      <p dir="auto" className="text-xs text-slate-400 line-clamp-1 italic">{category.description || 'No description provided.'}</p>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 rounded-lg text-indigo-600 font-mono text-xs w-fit">
                      <Hash size={12} className="text-slate-300" />
                      {category.icon_name}
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-1.5">
                      {category.is_active ? <CheckCircle2 size={14} className="text-emerald-500" /> : <Circle size={14} className="text-slate-300" />}
                      <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">{category.is_active ? 'Active' : 'Disabled'}</span>
                    </div>
                  </td>
                  <td className="px-8 py-6 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button 
                        onClick={() => { setEditingCategory(category); setIsModalOpen(true); }}
                        className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all"
                      >
                        <Pencil size={18} />
                      </button>
                      <button onClick={() => handleDelete(category.id)} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all">
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 font-['Heebo']">
          <div className="bg-white rounded-[2.5rem] w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 border border-white/20">
            <div className="p-8 border-b border-slate-50 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-xl font-black text-slate-800 uppercase tracking-widest">{editingCategory?.id ? 'Edit' : 'New'} Category</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors"><X size={24} /></button>
            </div>
            <form onSubmit={handleSave} className="p-8 space-y-6">
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Category Name</label>
                <input required type="text" dir="auto" value={editingCategory?.name || ''} onChange={e => setEditingCategory({...editingCategory, name: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 text-sm outline-none transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Icon Name</label>
                  <input type="text" value={editingCategory?.icon_name || ''} onChange={e => setEditingCategory({...editingCategory, icon_name: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 text-sm outline-none transition-all" placeholder="folder, user..." />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Display Order</label>
                  <input type="number" value={editingCategory?.display_order || 0} onChange={e => setEditingCategory({...editingCategory, display_order: parseInt(e.target.value)})} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 text-sm outline-none transition-all" />
                </div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer group">
                <input type="checkbox" checked={editingCategory?.is_active ?? true} onChange={e => setEditingCategory({...editingCategory, is_active: e.target.checked})} className="w-4 h-4 rounded border-slate-300 text-indigo-600" />
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Category is Active</span>
              </label>
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Metadata Description</label>
                <textarea rows={3} dir="auto" value={editingCategory?.description || ''} onChange={e => setEditingCategory({...editingCategory, description: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 text-sm outline-none resize-none transition-all" />
              </div>
              <button disabled={isSaving} type="submit" className="w-full bg-slate-900 text-white py-4.5 rounded-2xl font-black uppercase tracking-widest hover:bg-indigo-600 transition-all shadow-2xl shadow-slate-200">
                {isSaving ? 'Saving...' : 'Save Category'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CategoriesView;