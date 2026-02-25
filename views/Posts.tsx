
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, Search, Loader2, Globe, Lock, Eye, EyeOff } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { Post, Category } from '../types';
import { usePosts, useCategories } from '../hooks';

const PostsView: React.FC = () => {
  const navigate = useNavigate();
  const { data: posts = [], loading: postsLoading, refresh: refreshPosts } = usePosts();
  const { data: categories = [] } = useCategories();
  const [searchQuery, setSearchQuery] = useState('');

  const handleDelete = async (id: string) => {
    if (!confirm('Permanently decommission this content node?')) return;
    const { error } = await supabase.from('posts').delete().eq('id', id);
    if (!error) {
      refreshPosts();
    } else {
      alert('Operational Failure: ' + error.message);
    }
  };

  const filteredPosts = posts.filter(p => 
    p.title?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getVisibilityBadge = (v: string) => {
    switch (v?.toLowerCase()) {
      case 'public':
        return <div className="flex items-center gap-2 text-indigo-500 bg-indigo-50 px-3 py-1.5 rounded-xl border border-indigo-100 w-fit"><Globe size={14} /><span className="text-[10px] font-black uppercase tracking-widest">Public</span></div>;
      case 'contract_only':
        return <div className="flex items-center gap-2 text-amber-500 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-100 w-fit"><Lock size={14} /><span className="text-[10px] font-black uppercase tracking-widest">Contract</span></div>;
      default:
        return <div className="flex items-center gap-2 text-slate-400 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-100 w-fit"><EyeOff size={14} /><span className="text-[10px] font-black uppercase tracking-widest">{v || 'Private'}</span></div>;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-GB');
  };

  if (postsLoading) return (
    <div className="p-24 flex flex-col items-center justify-center gap-6 text-slate-300 font-['Heebo']">
      <Loader2 className="animate-spin text-indigo-600" size={48} />
      <p className="font-black uppercase text-xs tracking-[0.4em] animate-pulse">Synchronizing Nodes...</p>
    </div>
  );

  return (
    <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-500 font-['Heebo']">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Intelligence Library</h1>
          <p className="text-slate-500 text-sm">Centralized node for all operational content and data clusters.</p>
        </div>
        <button 
          onClick={() => navigate('/posts/new')}
          className="flex items-center justify-center gap-3 bg-slate-900 text-white px-8 py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-indigo-600 transition-all shadow-xl shadow-slate-200 active:scale-95"
        >
          <Plus size={20} />
          <span>Add Node</span>
        </button>
      </div>

      <div className="bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4 items-center">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input 
            type="text" 
            dir="auto"
            placeholder="Search operational clusters..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-50 border border-slate-100 rounded-2xl pl-14 pr-6 py-4 text-sm focus:outline-none focus:ring-8 focus:ring-indigo-500/5 transition-all shadow-inner"
          />
        </div>
      </div>

      <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden min-h-[400px]">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="px-10 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Protocol Title</th>
                <th className="px-10 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Taxonomy</th>
                <th className="px-10 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Access Level</th>
                <th className="px-10 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">State</th>
                <th className="px-10 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {(filteredPosts || []).map((post) => (
                <tr key={post.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-10 py-8">
                    <span dir="auto" className="font-bold text-slate-800 text-sm block line-clamp-1 group-hover:text-indigo-600 transition-colors">{post.title}</span>
                    <p className="text-[10px] text-slate-300 font-mono mt-1 uppercase tracking-tighter">ID: {post.id.slice(0, 8)} • {formatDate(post.created_at)}</p>
                  </td>
                  <td className="px-10 py-8">
                    <span dir="auto" className="inline-flex items-center px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest bg-slate-100 text-slate-500 border border-slate-200/50">
                      {categories.find(c => c.id === post.category_id)?.name || 'General'}
                    </span>
                  </td>
                  <td className="px-10 py-8">
                    {getVisibilityBadge(post.visibility)}
                  </td>
                  <td className="px-10 py-8">
                    <span className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest border ${
                      post.is_published ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-slate-50 text-slate-400 border-slate-200'
                    }`}>
                      {post.is_published ? <Eye size={12} /> : <EyeOff size={12} />}
                      {post.is_published ? 'Live' : 'Staging'}
                    </span>
                  </td>
                  <td className="px-10 py-8 text-right">
                    <div className="flex items-center justify-end gap-3">
                      <button 
                        onClick={() => navigate(`/posts/edit/${post.id}`)}
                        className="p-3 text-slate-300 hover:text-slate-800 hover:bg-slate-100 rounded-2xl transition-all"
                      >
                        <Pencil size={20} />
                      </button>
                      <button 
                        onClick={() => handleDelete(post.id)}
                        className="p-3 text-slate-300 hover:text-red-600 hover:bg-red-50 rounded-2xl transition-all"
                      >
                        <Trash2 size={20} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          {filteredPosts.length === 0 && (
            <div className="py-32 flex flex-col items-center justify-center text-slate-200">
              <Search size={64} className="mb-6 opacity-5" />
              <p className="font-black uppercase tracking-[0.2em] text-slate-300">Protocol Not Found</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PostsView;
