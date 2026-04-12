
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, Search, Loader2, Globe, Lock, Eye, EyeOff, Sparkles, X } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { Post, Category } from '../types';
import { usePosts, useCategories } from '../hooks';

const PostsView: React.FC = () => {
  const navigate = useNavigate();
  const { data: posts = [], loading: postsLoading, refresh: refreshPosts } = usePosts();
  const { data: categories = [] } = useCategories();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPostIds, setSelectedPostIds] = useState<string[]>([]);

  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [bulkActionLoading, setBulkActionLoading] = useState<string | null>(null);
  const [bulkActionError, setBulkActionError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [activeDropdown, setActiveDropdown] = useState<'visibility' | 'category' | null>(null);

  const toggleSelectAll = () => {
    if (selectedPostIds.length === filteredPosts.length && filteredPosts.length > 0) {
      setSelectedPostIds([]);
    } else {
      setSelectedPostIds(filteredPosts.map(p => p.id));
    }
  };

  const toggleSelectPost = (id: string) => {
    setSelectedPostIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleBulkDelete = async () => {
    if (selectedPostIds.length === 0) return;
    
    setBulkActionLoading('delete');
    setBulkActionError(null);
    try {
      const { error } = await supabase.from('posts').delete().in('id', selectedPostIds);
      if (error) throw error;
      refreshPosts();
      setSelectedPostIds([]);
      setIsBulkDeleting(false);
    } catch (err: any) {
      console.error('Bulk Delete Error:', err);
      setBulkActionError(err.message || "Failed to delete posts.");
    } finally {
      setBulkActionLoading(null);
    }
  };

  const handleBulkUpdate = async (updates: Partial<Post>) => {
    if (selectedPostIds.length === 0) return;
    
    setBulkActionLoading('update');
    setBulkActionError(null);
    try {
      const { error } = await supabase.from('posts').update(updates).in('id', selectedPostIds);
      if (error) throw error;
      refreshPosts();
      setSelectedPostIds([]);
      setActiveDropdown(null);
    } catch (err: any) {
      console.error('Bulk Update Error:', err);
      setBulkActionError(err.message || "Failed to update posts.");
    } finally {
      setBulkActionLoading(null);
    }
  };

  const handleDelete = (id: string) => {
    setDeletingPostId(id);
    setDeleteError(null);
  };

  const confirmDelete = async () => {
    if (!deletingPostId) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const { error } = await supabase.from('posts').delete().eq('id', deletingPostId);
      if (error) throw error;
      refreshPosts();
      setDeletingPostId(null);
    } catch (err: any) {
      console.error('Delete Error:', err);
      setDeleteError(err.message || "Failed to delete post.");
    } finally {
      setIsDeleting(false);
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
    <div className="p-24 flex flex-col items-center justify-center gap-6 text-slate-300 font-['Inter']">
      <Loader2 className="animate-spin text-indigo-600" size={48} />
      <p className="font-black uppercase text-xs tracking-[0.4em] animate-pulse">Loading posts...</p>
    </div>
  );

  return (
    <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-500 font-['Inter']">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Posts</h1>
          <p className="text-slate-500 text-sm">Manage all your content and posts here.</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => navigate('/posts/ai-generate')}
            className="flex items-center justify-center gap-3 bg-indigo-50 text-indigo-600 px-6 py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-indigo-100 transition-all border border-indigo-100 active:scale-95"
          >
            <Sparkles size={18} />
            <span>AI Generate</span>
          </button>
          <button 
            onClick={() => navigate('/posts/new')}
            className="flex items-center justify-center gap-3 bg-slate-900 text-white px-8 py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-indigo-600 transition-all shadow-xl shadow-slate-200 active:scale-95"
          >
            <Plus size={20} />
            <span>New Post</span>
          </button>
        </div>
      </div>

      <div className="bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4 items-center">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input 
            type="text" 
            dir="auto"
            placeholder="Search posts..." 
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
                <th className="px-10 py-6 w-10">
                  <input 
                    type="checkbox" 
                    checked={selectedPostIds.length === filteredPosts.length && filteredPosts.length > 0}
                    onChange={toggleSelectAll}
                    className="w-5 h-5 rounded-lg border-slate-300 text-indigo-600 focus:ring-indigo-500 transition-all cursor-pointer"
                  />
                </th>
                <th className="px-10 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Title</th>
                <th className="px-10 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Category</th>
                <th className="px-10 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Visibility</th>
                <th className="px-10 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                <th className="px-10 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {(filteredPosts || []).map((post) => (
                <tr key={post.id} className={`hover:bg-slate-50/50 transition-colors group ${selectedPostIds.includes(post.id) ? 'bg-indigo-50/30' : ''}`}>
                  <td className="px-10 py-8">
                    <input 
                      type="checkbox" 
                      checked={selectedPostIds.includes(post.id)}
                      onChange={() => toggleSelectPost(post.id)}
                      className="w-5 h-5 rounded-lg border-slate-300 text-indigo-600 focus:ring-indigo-500 transition-all cursor-pointer"
                    />
                  </td>
                  <td className="px-10 py-8">
                    <div className="flex items-center gap-4">
                      {post.cover_image ? (
                        <div className="w-12 h-12 rounded-xl overflow-hidden border border-slate-100 bg-slate-50 flex-shrink-0 shadow-sm">
                          <img 
                            src={post.cover_image} 
                            alt="" 
                            className="w-full h-full object-cover"
                            onError={(e) => (e.currentTarget.style.display = 'none')}
                          />
                        </div>
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-200 flex-shrink-0">
                          <Plus size={16} />
                        </div>
                      )}
                      <div>
                        <span dir="auto" className="font-bold text-slate-800 text-sm block line-clamp-1 group-hover:text-indigo-600 transition-colors">{post.title}</span>
                        <p className="text-[10px] text-slate-300 font-mono mt-1 uppercase tracking-tighter">ID: {post.id.slice(0, 8)} • {formatDate(post.created_at)}</p>
                      </div>
                    </div>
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
              <p className="font-black uppercase tracking-[0.2em] text-slate-300">No Posts Found</p>
            </div>
          )}
        </div>
      </div>

      {/* Bulk Actions Bar */}
      {selectedPostIds.length > 0 && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 animate-in slide-in-from-bottom-8 duration-500">
          <div className="bg-slate-900 text-white px-8 py-4 rounded-[2rem] shadow-2xl flex flex-col gap-4 border border-white/10 backdrop-blur-md">
            <div className="flex items-center gap-8">
              <div className="flex items-center gap-3 pr-8 border-r border-white/10">
                <div className="w-8 h-8 bg-indigo-500 rounded-xl flex items-center justify-center font-black text-xs">
                  {selectedPostIds.length}
                </div>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Selected</span>
              </div>

              <div className="flex items-center gap-2">
                <button 
                  onClick={() => handleBulkUpdate({ is_published: true })}
                  disabled={!!bulkActionLoading}
                  className="flex items-center gap-2 px-4 py-2 hover:bg-white/10 rounded-xl transition-all text-[10px] font-black uppercase tracking-widest disabled:opacity-50"
                >
                  {bulkActionLoading === 'update' ? <Loader2 size={14} className="animate-spin" /> : <Eye size={14} />}
                  <span>Publish</span>
                </button>
                <button 
                  onClick={() => handleBulkUpdate({ is_published: false })}
                  disabled={!!bulkActionLoading}
                  className="flex items-center gap-2 px-4 py-2 hover:bg-white/10 rounded-xl transition-all text-[10px] font-black uppercase tracking-widest disabled:opacity-50"
                >
                  {bulkActionLoading === 'update' ? <Loader2 size={14} className="animate-spin" /> : <EyeOff size={14} />}
                  <span>Unpublish</span>
                </button>
                
                <div className="relative">
                  <button 
                    onClick={() => setActiveDropdown(activeDropdown === 'visibility' ? null : 'visibility')}
                    className={`flex items-center gap-2 px-4 py-2 hover:bg-white/10 rounded-xl transition-all text-[10px] font-black uppercase tracking-widest ${activeDropdown === 'visibility' ? 'bg-white/10' : ''}`}
                  >
                    <Lock size={14} />
                    <span>Visibility</span>
                  </button>
                  {activeDropdown === 'visibility' && (
                    <div className="absolute bottom-full left-0 mb-4 bg-slate-800 border border-white/10 rounded-2xl p-2 shadow-2xl min-w-[160px] animate-in fade-in slide-in-from-bottom-2">
                      {['public', 'contract_only', 'private'].map(v => (
                        <button
                          key={v}
                          onClick={() => handleBulkUpdate({ visibility: v })}
                          className="w-full text-left px-4 py-2 hover:bg-white/5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                        >
                          {v.replace('_', ' ')}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="relative">
                  <button 
                    onClick={() => setActiveDropdown(activeDropdown === 'category' ? null : 'category')}
                    className={`flex items-center gap-2 px-4 py-2 hover:bg-white/10 rounded-xl transition-all text-[10px] font-black uppercase tracking-widest ${activeDropdown === 'category' ? 'bg-white/10' : ''}`}
                  >
                    <Plus size={14} />
                    <span>Category</span>
                  </button>
                  {activeDropdown === 'category' && (
                    <div className="absolute bottom-full left-0 mb-4 bg-slate-800 border border-white/10 rounded-2xl p-2 shadow-2xl min-w-[200px] max-h-[300px] overflow-y-auto scrollbar-hide animate-in fade-in slide-in-from-bottom-2">
                      {categories.map(c => (
                        <button
                          key={c.id}
                          onClick={() => handleBulkUpdate({ category_id: c.id })}
                          className="w-full text-left px-4 py-2 hover:bg-white/5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all truncate"
                        >
                          {c.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button 
                  onClick={() => setIsBulkDeleting(true)}
                  disabled={!!bulkActionLoading}
                  className="flex items-center gap-2 px-4 py-2 hover:bg-red-500/20 text-red-400 rounded-xl transition-all text-[10px] font-black uppercase tracking-widest disabled:opacity-50"
                >
                  <Trash2 size={14} />
                  <span>Delete</span>
                </button>
              </div>

              <button 
                onClick={() => {
                  setSelectedPostIds([]);
                  setActiveDropdown(null);
                  setBulkActionError(null);
                }}
                className="p-2 hover:bg-white/10 rounded-xl transition-all text-slate-500 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
            
            {bulkActionError && (
              <div className="px-4 py-2 bg-red-500/20 border border-red-500/30 rounded-xl text-red-400 text-[10px] font-black uppercase tracking-widest text-center">
                {bulkActionError}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bulk Delete Confirmation Modal */}
      {isBulkDeleting && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 font-['Inter']">
          <div className="bg-white rounded-[2.5rem] w-full max-w-md shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 border border-white/20">
            <div className="p-8 text-center">
              <div className="w-20 h-20 bg-red-50 text-red-500 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <Trash2 size={40} />
              </div>
              <h3 className="text-xl font-black text-slate-800 uppercase tracking-widest mb-2">Delete {selectedPostIds.length} Posts?</h3>
              <p className="text-slate-500 text-sm mb-8">This action cannot be undone. All content associated with these posts will be permanently removed.</p>
              
              {bulkActionError && (
                <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl text-red-600 text-[10px] font-black uppercase tracking-widest">
                  {bulkActionError}
                </div>
              )}

              <div className="flex gap-4">
                <button 
                  onClick={() => {
                    setIsBulkDeleting(false);
                    setBulkActionError(null);
                  }}
                  className="flex-1 px-8 py-4 rounded-2xl font-black uppercase tracking-widest text-slate-400 hover:bg-slate-50 transition-all"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleBulkDelete}
                  disabled={bulkActionLoading === 'delete'}
                  className="flex-1 bg-red-600 text-white px-8 py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-red-700 transition-all shadow-xl shadow-red-100 flex items-center justify-center gap-2"
                >
                  {bulkActionLoading === 'delete' ? <Loader2 size={18} className="animate-spin" /> : <Trash2 size={18} />}
                  <span>{bulkActionLoading === 'delete' ? 'Deleting...' : 'Delete All'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingPostId && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 font-['Inter']">
          <div className="bg-white rounded-[2.5rem] w-full max-w-md shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 border border-white/20">
            <div className="p-8 text-center">
              <div className="w-20 h-20 bg-red-50 text-red-500 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <Trash2 size={40} />
              </div>
              <h3 className="text-xl font-black text-slate-800 uppercase tracking-widest mb-2">Delete Post?</h3>
              <p className="text-slate-500 text-sm mb-8">This action cannot be undone. All content associated with this post will be permanently removed.</p>
              
              {deleteError && (
                <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl text-red-600 text-[10px] font-black uppercase tracking-widest">
                  {deleteError}
                </div>
              )}

              <div className="flex gap-4">
                <button 
                  onClick={() => setDeletingPostId(null)}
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

export default PostsView;
