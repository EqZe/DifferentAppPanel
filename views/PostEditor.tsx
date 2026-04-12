
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Save, ChevronLeft, Trash2, Image as ImageIcon, Type, Code, Loader2, Heading, ArrowUp, ArrowDown, AlertCircle, CheckCircle, Globe, Lock, Eye, EyeOff, LayoutPanelTop, Images, Plus, GripVertical, Link as LinkIcon, AlignLeft, Sparkles } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { Post, PostBlock, Category } from '../types';
import { useCategories } from '../hooks';
import { reconstructPostContent } from '../geminiService';

const PostEditorView: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id;
  const { data: categories = [] } = useCategories();

  // Primary State
  const [post, setPost] = useState<Partial<Post>>({
    title: '',
    is_published: false,
    visibility: 'public',
    category_id: undefined,
    cover_image: ''
  });
  const [blocks, setBlocks] = useState<Partial<PostBlock>[]>([]);
  
  // UI State
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isReconstructing, setIsReconstructing] = useState(false);
  const [message, setMessage] = useState<{ text: string, type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    fetchPostData();
  }, [id]);

  const fetchPostData = async () => {
    if (isNew) {
      setIsLoading(false);
      setBlocks([{ type: 'text', data: { html: '<h3></h3><p></p>' }, order: 0 }]);
      return;
    }

    setIsLoading(true);
    try {
      const { data: postData, error: postError } = await supabase
        .from('posts')
        .select('*')
        .eq('id', id)
        .single();
      
      if (postError) throw postError;
      
      const { data: blocksData, error: blocksError } = await supabase
        .from('post_blocks')
        .select('*')
        .eq('post_id', id)
        .order('order', { ascending: true });
      
      if (blocksError) throw blocksError;

      if (postData) setPost(postData);
      if (blocksData) setBlocks(blocksData);
    } catch (err: any) {
      setMessage({ text: 'Critical Error: ' + err.message, type: 'error' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    if (!post.title) {
      setMessage({ text: "Identification title required.", type: 'error' });
      return;
    }

    setIsSaving(true);
    setMessage(null);
    
    try {
      const headerPayload = {
        title: post.title,
        is_published: post.is_published,
        visibility: post.visibility,
        category_id: post.category_id && post.category_id !== "" ? post.category_id : null,
        cover_image: post.cover_image || null,
      };

      let activePostId = id;

      // 1. Save Post Header
      if (isNew) {
        const { data, error } = await supabase
          .from('posts')
          .insert([headerPayload])
          .select('id')
          .single();
        if (error) throw error;
        activePostId = data.id;
      } else {
        const { error } = await supabase
          .from('posts')
          .update(headerPayload)
          .eq('id', id);
        if (error) throw error;
      }

      // 2. Clear and Replace Blocks (Atomic Sync)
      await supabase.from('post_blocks').delete().eq('post_id', activePostId);
      
      if (blocks.length > 0) {
        const blocksToInsert = blocks.map((b, index) => ({
          post_id: activePostId,
          type: b.type,
          data: b.data || {},
          order: index
        }));
        
        const { error: insertError } = await supabase
          .from('post_blocks')
          .insert(blocksToInsert);
        
        if (insertError) throw insertError;
      }

      setMessage({ text: "Operational Data Synced Successfully", type: 'success' });
      
      if (isNew) {
        setTimeout(() => navigate(`/posts/edit/${activePostId}`, { replace: true }), 800);
      } else {
        await fetchPostData();
      }
    } catch (err: any) {
      console.error('[Editor] Commit Error:', err);
      setMessage({ text: `Sync Failure: ${err.message}`, type: 'error' });
    } finally {
      setIsSaving(false);
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const handleCopywriterMode = async () => {
    if (blocks.length === 0) {
      setMessage({ text: "No content to reconstruct.", type: 'error' });
      return;
    }

    setIsReconstructing(true);
    setMessage(null);

    try {
      const result = await reconstructPostContent(post.title || '', blocks);
      
      if (result.title) {
        setPost(prev => ({ ...prev, title: result.title }));
      }
      
      if (result.blocks && Array.isArray(result.blocks)) {
        setBlocks(result.blocks);
      }

      setMessage({ text: "Content Reconstructed Successfully", type: 'success' });
    } catch (err: any) {
      console.error('[Editor] Reconstruction Error:', err);
      setMessage({ text: `AI Error: ${err.message}`, type: 'error' });
    } finally {
      setIsReconstructing(false);
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const addBlock = (type: string) => {
    let initialData = {};
    if (type === 'text') initialData = { html: '<h3></h3><p></p>' };
    else if (type === 'image') initialData = { url: '' };
    else if (type === 'html') initialData = { content: '' };

    setBlocks([...blocks, { type, data: initialData, order: blocks.length }]);
  };

  const updateBlockData = (idx: number, newData: any) => {
    const newBlocks = [...blocks];
    if (newBlocks[idx]) {
      newBlocks[idx] = { ...newBlocks[idx], data: newData };
      setBlocks(newBlocks);
    }
  };

  // Resilient HTML parsing for the H3/P Text Block
  const parseTextBlock = (html: string = '') => {
    const h3Match = html.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i);
    const heading = h3Match ? h3Match[1].trim() : '';
    
    let body = html;
    if (h3Match) {
      body = html.replace(h3Match[0], '');
    }
    
    const pMatches = [...body.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)];
    let paragraph = '';
    
    if (pMatches.length > 0) {
      paragraph = pMatches.map(m => m[1].trim()).join('\n\n');
    } else {
      paragraph = body.replace(/<[^>]*>/g, '').trim();
    }
    
    return { heading, paragraph };
  };

  const formatTextBlock = (heading: string, paragraph: string) => {
    const pTags = paragraph.split('\n').filter(p => p.trim()).map(p => `<p>${p.trim()}</p>`).join('');
    return `<h3>${heading}</h3>${pTags}`;
  };

  const moveBlock = (idx: number, direction: 'up' | 'down') => {
    const newBlocks = [...blocks];
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= newBlocks.length) return;
    [newBlocks[idx], newBlocks[targetIdx]] = [newBlocks[targetIdx], newBlocks[idx]];
    setBlocks(newBlocks);
  };

  const removeBlock = (idx: number) => {
    setBlocks(blocks.filter((_, i) => i !== idx));
  };

  if (isLoading) return (
    <div className="h-full flex flex-col items-center justify-center p-20 text-slate-400">
      <Loader2 className="animate-spin text-indigo-600 mb-4" size={48} />
      <p className="font-black uppercase text-[10px] tracking-widest">Loading Post...</p>
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500 pb-40 px-4">
      {/* Dashboard Sticky Bar */}
      <div className="flex items-center justify-between sticky top-4 z-[100] bg-white/95 backdrop-blur-xl p-4 rounded-3xl border border-slate-200 shadow-2xl shadow-slate-200/50">
        <button onClick={() => navigate('/posts')} className="flex items-center gap-2 text-slate-500 hover:text-slate-900 font-bold px-4 py-2 hover:bg-slate-50 rounded-2xl transition-all">
          <ChevronLeft size={20} />
          Library
        </button>
        
        <div className="flex items-center gap-4">
          {message && (
            <div className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-[10px] font-black uppercase tracking-widest animate-in slide-in-from-right-2 ${
              message.type === 'success' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-red-50 text-red-600 border border-red-100'
            }`}>
              {message.type === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
              {message.text}
            </div>
          )}
          <button 
            onClick={handleCopywriterMode} 
            disabled={isReconstructing || isSaving}
            className="flex items-center gap-3 bg-indigo-50 text-indigo-600 px-6 py-3 rounded-2xl font-black uppercase tracking-widest hover:bg-indigo-100 disabled:opacity-50 transition-all border border-indigo-100 active:scale-95"
          >
            {isReconstructing ? <Loader2 className="animate-spin" size={18} /> : <Sparkles size={18} />}
            {isReconstructing ? 'Reconstructing...' : 'Copywriter Mode'}
          </button>
          <button 
            onClick={handleSave} 
            disabled={isSaving || isReconstructing} 
            className="flex items-center gap-3 bg-slate-900 text-white px-8 py-3 rounded-2xl font-black uppercase tracking-widest hover:bg-indigo-600 disabled:opacity-50 transition-all shadow-xl shadow-indigo-200/50 active:scale-95"
          >
            {isSaving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
            {isSaving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      {/* Meta Configuration Module */}
      <div className="bg-white p-10 rounded-[3rem] border border-slate-200 shadow-sm space-y-10">
        <div className="space-y-3">
          <label className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em] ml-1">Title Specification</label>
          <input 
            type="text"
            dir="auto"
            value={post.title}
            onChange={e => setPost(prev => ({ ...prev, title: e.target.value }))}
            placeholder="Post Title..."
            className="text-4xl lg:text-5xl font-black w-full border-none focus:ring-0 p-0 text-slate-900 leading-tight outline-none placeholder:text-slate-100 transition-all focus:placeholder:text-transparent"
          />
        </div>

        <div className="space-y-6 pt-10 border-t border-slate-50">
          <div className="flex flex-col md:flex-row gap-10">
            <div className="flex-1 space-y-4">
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Cover Asset Deployment</label>
              <div className="flex items-center gap-4 bg-slate-50 p-6 rounded-3xl border border-slate-100 shadow-inner group focus-within:ring-4 focus-within:ring-indigo-500/5 transition-all">
                <LinkIcon size={18} className="text-slate-300 group-focus-within:text-indigo-400 transition-colors" />
                <input 
                  type="text" 
                  value={post.cover_image || ''}
                  onChange={e => setPost(prev => ({ ...prev, cover_image: e.target.value }))}
                  className="flex-1 bg-transparent border-none focus:ring-0 text-sm font-mono text-indigo-600 outline-none placeholder:text-slate-200"
                  placeholder="Primary Cover URL..."
                />
              </div>
            </div>
            
            {post.cover_image && (
              <div className="w-full md:w-64 h-40 rounded-3xl overflow-hidden border border-slate-200 bg-slate-50 shadow-inner p-2 animate-in zoom-in-95">
                <img 
                  src={post.cover_image} 
                  alt="cover preview" 
                  className="w-full h-full object-cover rounded-2xl" 
                  onError={(e) => (e.currentTarget.style.display = 'none')} 
                />
              </div>
            )}
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-10 border-t border-slate-50">
          <div>
            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">Taxonomy Cluster</label>
            <select 
              value={post.category_id || ''} 
              onChange={e => setPost(prev => ({ ...prev, category_id: e.target.value }))} 
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-4 text-xs font-bold text-slate-700 outline-none hover:bg-white focus:ring-4 focus:ring-indigo-500/5 transition-all appearance-none cursor-pointer shadow-inner"
            >
              <option value="">General Hierarchy</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">Visibility Rules</label>
            <div className="flex bg-slate-50 p-1.5 rounded-2xl border border-slate-200 shadow-inner">
              <button 
                onClick={() => setPost(prev => ({ ...prev, visibility: 'public' }))} 
                className={`flex-1 py-3 rounded-xl text-[9px] font-black uppercase tracking-[0.1em] transition-all flex items-center justify-center gap-2 ${post.visibility === 'public' ? 'bg-white text-indigo-600 shadow-md border border-indigo-100' : 'text-slate-400'}`}
              >
                <Globe size={14} /> Public
              </button>
              <button 
                onClick={() => setPost(prev => ({ ...prev, visibility: 'contract_only' }))} 
                className={`flex-1 py-3 rounded-xl text-[9px] font-black uppercase tracking-[0.1em] transition-all flex items-center justify-center gap-2 ${post.visibility === 'contract_only' ? 'bg-white text-indigo-600 shadow-md border border-indigo-100' : 'text-slate-400'}`}
              >
                <Lock size={14} /> Contract
              </button>
            </div>
          </div>
          <div>
            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">Deployment Pipeline</label>
            <button 
              onClick={() => setPost(prev => ({ ...prev, is_published: !prev.is_published }))} 
              className={`w-full py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all border flex items-center justify-center gap-2 ${post.is_published ? 'bg-emerald-50 text-emerald-600 border-emerald-100 shadow-inner' : 'bg-slate-50 text-slate-400 border-slate-200'}`}
            >
              {post.is_published ? <Eye size={16} /> : <EyeOff size={16} />}
              {post.is_published ? 'Published' : 'Draft'}
            </button>
          </div>
        </div>
      </div>

      {/* Content Modular Stack */}
      <div className="space-y-6">
        <div className="flex items-center justify-between px-6 pt-4">
          <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Operational Modules</h3>
          <span className="text-[10px] font-black text-slate-300 bg-slate-50 px-4 py-1.5 rounded-full border border-slate-100 uppercase tracking-widest">{blocks.length} Units Active</span>
        </div>

        <div className="space-y-8">
          {blocks.map((block, idx) => {
            const { heading, paragraph } = block.type === 'text' ? parseTextBlock(block.data?.html) : { heading: '', paragraph: '' };

            return (
              <div key={idx} className="group relative bg-white border border-slate-200 rounded-[2.5rem] p-10 shadow-sm hover:shadow-2xl transition-all duration-500 overflow-hidden">
                {/* Lateral Module Controls */}
                <div className="absolute left-4 top-1/2 -translate-y-1/2 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-all translate-x-4 group-hover:translate-x-0 z-10">
                  <button onClick={() => moveBlock(idx, 'up')} className="p-3 bg-white border border-slate-200 rounded-2xl text-slate-400 hover:text-indigo-600 shadow-xl hover:scale-110 transition-all"><ArrowUp size={16} /></button>
                  <button onClick={() => moveBlock(idx, 'down')} className="p-3 bg-white border border-slate-200 rounded-2xl text-slate-400 hover:text-indigo-600 shadow-xl hover:scale-110 transition-all"><ArrowDown size={16} /></button>
                  <button onClick={() => removeBlock(idx)} className="p-3 bg-white border border-slate-200 rounded-2xl text-slate-400 hover:text-red-500 shadow-xl hover:scale-110 transition-all"><Trash2 size={16} /></button>
                </div>

                <div className="flex items-center gap-4 mb-10">
                  <div className={`p-4 rounded-2xl shadow-sm ${
                    block.type === 'text' ? 'bg-indigo-50 text-indigo-600' :
                    block.type === 'image' ? 'bg-orange-50 text-orange-600' :
                    block.type === 'html' ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-50 text-slate-600'
                  }`}>
                    {block.type === 'text' ? <Type size={20} /> :
                     block.type === 'image' ? <ImageIcon size={20} /> :
                     block.type === 'html' ? <Code size={20} /> : <LayoutPanelTop size={20} />}
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-300 block">Element Index: {idx + 1}</span>
                    <span className="text-xs font-black uppercase tracking-widest text-slate-600">{block.type} Data Unit</span>
                  </div>
                  <div className="ml-auto opacity-10 group-hover:opacity-100 transition-opacity">
                    <GripVertical size={24} className="text-slate-200" />
                  </div>
                </div>

                {/* Module-Specific Editors */}
                {block.type === 'text' && (
                  <div className="grid grid-cols-1 gap-10">
                    <div className="space-y-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Heading size={14} className="text-indigo-400" />
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Section Header (H3)</label>
                      </div>
                      <input 
                        type="text" 
                        dir="auto"
                        value={heading}
                        onChange={(e) => updateBlockData(idx, { html: formatTextBlock(e.target.value, paragraph) })}
                        className="w-full text-2xl font-black bg-slate-50/30 border border-slate-100 rounded-2xl px-6 py-5 text-slate-800 outline-none focus:bg-white focus:ring-8 focus:ring-indigo-500/5 transition-all placeholder:text-slate-100 shadow-inner"
                        placeholder="Automatic Section Title..."
                      />
                    </div>
                    <div className="space-y-4">
                      <div className="flex items-center gap-2 mb-2">
                        <AlignLeft size={14} className="text-slate-300" />
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Paragraph Stream (P)</label>
                      </div>
                      <textarea 
                        rows={6}
                        dir="auto"
                        value={paragraph}
                        onChange={(e) => updateBlockData(idx, { html: formatTextBlock(heading, e.target.value) })}
                        className="w-full text-lg font-medium bg-slate-50/30 border border-slate-100 rounded-3xl px-8 py-8 text-slate-600 outline-none focus:bg-white focus:ring-8 focus:ring-indigo-500/5 transition-all resize-none leading-relaxed placeholder:text-slate-100 shadow-inner"
                        placeholder="Compose content payload..."
                      />
                    </div>
                  </div>
                )}

                {block.type === 'image' && (
                  <div className="space-y-6">
                    <div className="flex items-center gap-4 bg-slate-50 p-6 rounded-2xl border border-slate-100 shadow-inner">
                      <LinkIcon size={18} className="text-slate-300" />
                      <input 
                        type="text" 
                        value={block.data?.url || ''}
                        onChange={(e) => updateBlockData(idx, { url: e.target.value })}
                        className="flex-1 bg-transparent border-none focus:ring-0 text-sm font-mono text-indigo-600 outline-none placeholder:text-slate-200"
                        placeholder="Asset Deployment URL..."
                      />
                    </div>
                    {block.data?.url && (
                      <div className="rounded-[2.5rem] overflow-hidden border border-slate-200 bg-slate-50 shadow-inner p-4 animate-in zoom-in-95">
                        <img 
                          src={block.data.url} 
                          alt="preview" 
                          className="max-h-[30rem] w-full object-contain mx-auto rounded-3xl" 
                          onError={(e) => (e.currentTarget.style.display = 'none')} 
                        />
                      </div>
                    )}
                  </div>
                )}

                {block.type === 'html' && (
                  <div className="space-y-4">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2 ml-2">Binary Content Injection</label>
                    <textarea 
                      rows={10}
                      value={block.data?.content || block.data?.html || ''}
                      onChange={(e) => updateBlockData(idx, { content: e.target.value })}
                      className="w-full font-mono text-xs bg-slate-900 text-emerald-400 p-10 rounded-[2.5rem] border-none focus:ring-8 focus:ring-indigo-500/10 outline-none resize-none shadow-2xl"
                      placeholder="<!-- Custom Element Logic -->"
                    />
                  </div>
                )}
              </div>
            );
          })}

          {blocks.length === 0 && (
            <div className="py-32 border-4 border-dashed border-slate-100 rounded-[4rem] flex flex-col items-center justify-center text-slate-100">
              <Type size={80} className="mb-8 opacity-5" />
              <p className="font-black uppercase text-[14px] tracking-[0.4em] text-slate-200">Module Stack Depleted</p>
            </div>
          )}
        </div>
      </div>

      {/* Persistent Logic Control Strip */}
      <div className="fixed bottom-12 left-1/2 -translate-x-1/2 z-[100] animate-in slide-in-from-bottom-20">
        <div className="bg-slate-900/90 backdrop-blur-3xl px-10 py-6 rounded-[3rem] flex items-center gap-10 shadow-[0_40px_80px_-20px_rgba(0,0,0,0.4)] border border-white/10 ring-1 ring-white/20">
          <button onClick={() => addBlock('text')} className="flex flex-col items-center gap-2 group outline-none">
            <div className="p-4 bg-slate-800 text-white rounded-2xl group-hover:bg-indigo-600 group-hover:-translate-y-2 transition-all duration-500"><Type size={22} /></div>
            <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest group-hover:text-white transition-colors">Text Unit</span>
          </button>
          <button onClick={() => addBlock('image')} className="flex flex-col items-center gap-2 group outline-none">
            <div className="p-4 bg-slate-800 text-white rounded-2xl group-hover:bg-indigo-600 group-hover:-translate-y-2 transition-all duration-500"><ImageIcon size={22} /></div>
            <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest group-hover:text-white transition-colors">Asset</span>
          </button>
          <button onClick={() => addBlock('html')} className="flex flex-col items-center gap-2 group outline-none">
            <div className="p-4 bg-slate-800 text-white rounded-2xl group-hover:bg-indigo-600 group-hover:-translate-y-2 transition-all duration-500"><Code size={22} /></div>
            <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest group-hover:text-white transition-colors">Logic</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default PostEditorView;
