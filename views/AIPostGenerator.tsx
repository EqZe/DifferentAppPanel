
import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  FileUp, 
  Loader2, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight, 
  Image as ImageIcon, 
  Type, 
  Layout, 
  Save, 
  X,
  Sparkles,
  RefreshCw,
  ChevronLeft
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import * as pdfjs from 'pdfjs-dist';
import { supabase } from '../supabaseClient';
import { useCategories } from '../hooks';
import { generateAIPosts, verifyAndCompletePosts } from '../geminiService';

// Set up PDF.js worker using a reliable CDN link to avoid module resolution issues in the browser
const PDFJS_VERSION = '5.5.207';
pdfjs.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/build/pdf.worker.min.mjs`;

interface AIPostData {
  title: string;
  category_id: string;
  blocks: {
    type: string;
    data: any;
  }[];
  cover_image?: string;
}

const AIPostGenerator: React.FC = () => {
  const navigate = useNavigate();
  const { data: categories = [] } = useCategories();
  const [step, setStep] = useState<'upload' | 'processing' | 'review'>('upload');
  const [files, setFiles] = useState<File[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [generationMode, setGenerationMode] = useState<'standard'>('standard');
  const [error, setError] = useState<string | null>(null);
  const [aiPosts, setAiPosts] = useState<AIPostData[]>([]);
  const [extractedText, setExtractedText] = useState<string>('');
  const [selectedPostIndex, setSelectedPostIndex] = useState(0);
  const [extractedImages, setExtractedImages] = useState<string[]>([]);
  const [pendingMode, setPendingMode] = useState<'standard' | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const processPDFData = async (file: File): Promise<{ text: string, images: string[] }> => {
    return new Promise(async (resolve, reject) => {
      const timeout = setTimeout(() => {
        console.warn(`PDF processing timed out for ${file.name}`);
        resolve({ text: `[Processing timed out for ${file.name}]`, images: [] });
      }, 60000); // 60s total timeout per PDF

      try {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
        let fullText = '';
        const images: string[] = [];
        
        // Limit pages to process to avoid infinite loading on massive PDFs
        const maxPages = Math.min(pdf.numPages, 30); // Reduced from 50 to 30 for better performance
        
        for (let i = 1; i <= maxPages; i++) {
          const page = await pdf.getPage(i);
          
          // Text extraction
          const textContent = await page.getTextContent();
          const items = textContent?.items || [];
          const pageText = items.map((item: any) => item.str).join(' ');
          fullText += pageText + '\n';

          // Optimized Image extraction - only take first few images per page
          if (images.length < 10) {
            try {
              const ops = await page.getOperatorList();
              const OPS = (pdfjs as any).OPS || {};
              
              let imagesOnPage = 0;
              for (let j = 0; j < ops.fnArray.length && imagesOnPage < 2; j++) {
                if (ops.fnArray[j] === OPS.paintImageXObject || ops.fnArray[j] === OPS.paintInlineImageXObject) {
                  const name = ops.argsArray[j][0];
                  const img = await new Promise<any>((res) => {
                    const imgTimeout = setTimeout(() => res(null), 1000); // 1s timeout per image
                    page.objs.get(name, (obj: any) => {
                      clearTimeout(imgTimeout);
                      res(obj);
                    });
                  });
                  
                  if (img && img.data && img.width && img.height) {
                    const canvas = document.createElement('canvas');
                    // Scale down large images to save memory and time
                    const scale = Math.min(1, 600 / Math.max(img.width, img.height)); // Reduced from 800 to 600
                    canvas.width = img.width * scale;
                    canvas.height = img.height * scale;
                    
                    const ctx = canvas.getContext('2d');
                    if (ctx) {
                      const tempCanvas = document.createElement('canvas');
                      tempCanvas.width = img.width;
                      tempCanvas.height = img.height;
                      const tempCtx = tempCanvas.getContext('2d');
                      
                      if (tempCtx) {
                        const imageData = tempCtx.createImageData(img.width, img.height);
                        const data = img.data;
                        const len = data.length;
                        const pixels = img.width * img.height;
                        
                        if (len === pixels * 3) {
                          for (let k = 0, l = 0; k < len; k += 3, l += 4) {
                            imageData.data[l] = data[k];
                            imageData.data[l+1] = data[k+1];
                            imageData.data[l+2] = data[k+2];
                            imageData.data[l+3] = 255;
                          }
                        } else if (len === pixels * 4) {
                          imageData.data.set(data);
                        } else if (len === pixels) {
                          for (let k = 0, l = 0; k < len; k++, l += 4) {
                            imageData.data[l] = data[k];
                            imageData.data[l+1] = data[k+1];
                            imageData.data[l+2] = data[k+2];
                            imageData.data[l+3] = 255;
                          }
                        }
                        
                        tempCtx.putImageData(imageData, 0, 0);
                        ctx.drawImage(tempCanvas, 0, 0, canvas.width, canvas.height);
                        images.push(canvas.toDataURL('image/jpeg', 0.6)); // Lower quality to save space
                        imagesOnPage++;
                      }
                    }
                  }
                }
              }
            } catch (e) {
              console.warn("Failed to extract images from page", i, e);
            }
          }
        }
        
        clearTimeout(timeout);
        resolve({ text: fullText, images });
      } catch (error) {
        clearTimeout(timeout);
        console.error(`Error processing PDF ${file.name}:`, error);
        resolve({ text: `[Error processing ${file.name}]`, images: [] });
      }
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    const pdfFiles = selectedFiles.filter(f => f.type === 'application/pdf');
    
    if (pdfFiles.length > 0) {
      setFiles(pdfFiles);
      setError(null);
      processPDFs(pdfFiles, pendingMode || 'standard');
      setPendingMode(null);
    } else {
      setError('Please upload at least one valid PDF file.');
    }
  };

  const [processingMessage, setProcessingMessage] = useState('');

  const processPDFs = async (pdfFiles: File[], mode: 'standard' = 'standard') => {
    setStep('processing');
    setIsExtracting(true);
    setError(null);
    setProcessingMessage('Initializing PDF engine...');
    setGenerationMode(mode);
    
    try {
      const results: { text: string, images: string[] }[] = [];
      
      // Process PDFs one by one to provide better feedback and avoid memory spikes
      for (let i = 0; i < pdfFiles.length; i++) {
        const file = pdfFiles[i];
        setProcessingMessage(`Extracting content from ${file.name} (${i + 1}/${pdfFiles.length})...`);
        const result = await processPDFData(file);
        results.push(result);
      }
      
      setProcessingMessage('Synthesizing content and preparing AI prompt...');
      let combinedText = '';
      let combinedImages: string[] = [];

      results.forEach((result, index) => {
        combinedText += `\n--- SOURCE: ${pdfFiles[index].name} ---\n${result.text}\n`;
        combinedImages = [...combinedImages, ...result.images];
      });

      // Limit total images to avoid UI lag and payload issues
      const limitedImages = combinedImages.slice(0, 20);

      setExtractedText(combinedText);
      setExtractedImages(limitedImages);
      setIsExtracting(false);
      setIsGenerating(true);
      setProcessingMessage('AI is designing your posts. This may take a moment...');
      
      const aiPromise = generateAIPosts(combinedText, categories);

      // Add a 90s timeout for AI generation
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error("AI generation timed out. The content might be too large or complex.")), 90000)
      );

      const { posts } = await Promise.race([aiPromise, timeoutPromise]) as any;
      
      if (!posts || !Array.isArray(posts)) {
        throw new Error("AI failed to generate a valid list of posts. Please try again.");
      }

      // Map extracted images to posts
      const postsWithImages = posts.map((post: AIPostData, index: number) => ({
        ...post,
        cover_image: limitedImages[index % limitedImages.length] || undefined
      }));

      setAiPosts(postsWithImages);
      setSelectedPostIndex(0);
      setStep('review');
    } catch (err: any) {
      console.error("PDF Processing Error:", err);
      setError(err.message || "Failed to process PDFs. One or more files might be corrupted or too large.");
      setStep('upload');
    } finally {
      setIsExtracting(false);
      setIsGenerating(false);
      setProcessingMessage('');
    }
  };

  const handleSavePost = async () => {
    if (aiPosts.length === 0) return;
    setIsSaving(true);
    setError(null);

    try {
      for (const postData of aiPosts) {
        // 1. Create the post
        const { data: post, error: postError } = await supabase
          .from('posts')
          .insert([{
            title: postData.title,
            category_id: postData.category_id,
            cover_image: postData.cover_image,
            visibility: 'public',
            is_published: false
          }])
          .select()
          .single();

        if (postError) throw postError;

        // 2. Create the content blocks
        const blocksToInsert = postData.blocks.map((block, index) => ({
          post_id: post.id,
          type: block.type,
          data: block.data,
          order: index
        }));

        const { error: blocksError } = await supabase
          .from('post_blocks')
          .insert(blocksToInsert);

        if (blocksError) throw blocksError;
      }

      navigate('/posts');
    } catch (err: any) {
      console.error("Save Error:", err);
      setError(err.message || "Failed to save posts.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleVerifyAndComplete = async () => {
    if (!extractedText || aiPosts.length === 0) return;
    setIsVerifying(true);
    setError(null);

    try {
      const result = await verifyAndCompletePosts(extractedText, aiPosts, categories);
      const posts = result?.posts;
      
      if (!posts || !Array.isArray(posts)) {
        console.error("Invalid AI Response Structure:", result);
        throw new Error("The AI returned an invalid response format. Please try again.");
      }

      // Re-map images if needed (optional, but good for consistency)
      const postsWithImages = posts.map((post: any, index: number) => ({
        ...post,
        cover_image: aiPosts[index]?.cover_image || post.cover_image
      }));

      setAiPosts(postsWithImages);
      setSelectedPostIndex(0);
    } catch (err: any) {
      console.error("Verification Error:", err);
      setError(err.message || "Failed to verify content.");
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500 font-['Inter']">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => navigate('/posts')}
            className="p-3 hover:bg-slate-100 rounded-2xl transition-all text-slate-400 hover:text-slate-800"
          >
            <ChevronLeft size={24} />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-slate-800 tracking-tight flex items-center gap-3">
              <Sparkles className="text-indigo-600" size={24} />
              AI Post Designer
            </h1>
            <p className="text-slate-500 text-sm">Transform PDF documents into beautiful blog posts instantly.</p>
          </div>
        </div>
      </header>

      <AnimatePresence mode="wait">
        {step === 'upload' && (
          <motion.div 
            key="upload"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="bg-white border-2 border-dashed border-slate-200 rounded-[3rem] p-16 flex flex-col items-center justify-center text-center space-y-8 hover:border-indigo-300 transition-colors group cursor-pointer"
            onClick={() => fileInputRef.current?.click()}
          >
            <div className="flex flex-col items-center gap-4 w-full max-w-md">
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  setPendingMode('standard');
                  if (files.length > 0) processPDFs(files, 'standard');
                  else fileInputRef.current?.click();
                }}
                className="w-full py-6 bg-indigo-600 text-white rounded-3xl font-black uppercase tracking-widest hover:bg-indigo-500 transition-all shadow-xl shadow-indigo-200/50 flex items-center justify-center gap-3 active:scale-95"
              >
                <FileUp size={24} />
                Standard Generation
              </button>
            </div>
            <input 
              type="file" 
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept="application/pdf"
              multiple
              className="hidden"
            />
            {error && (
              <div className="flex items-center gap-2 text-red-500 bg-red-50 px-6 py-3 rounded-2xl border border-red-100">
                <AlertCircle size={18} />
                <span className="text-sm font-bold">{error}</span>
              </div>
            )}
          </motion.div>
        )}

        {step === 'processing' && (
          <motion.div 
            key="processing"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="bg-white rounded-[3rem] p-24 border border-slate-100 shadow-2xl shadow-slate-200/50 flex flex-col items-center justify-center space-y-12"
          >
            <div className="relative">
              <div className="w-32 h-32 border-8 border-slate-50 rounded-full"></div>
              <div className="absolute inset-0 w-32 h-32 border-8 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
              <div className="absolute inset-0 flex items-center justify-center">
                <Sparkles className="text-indigo-600 animate-pulse" size={32} />
              </div>
            </div>
            
            <div className="text-center space-y-4">
              <h2 className="text-2xl font-bold text-slate-800 tracking-tight">
                {isExtracting ? 'Extracting Wisdom' : 'Designing Posts'}
              </h2>
              <div className="flex flex-col gap-2 max-w-xs mx-auto">
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <motion.div 
                    className="h-full bg-indigo-600"
                    initial={{ width: "0%" }}
                    animate={{ width: isExtracting ? "40%" : "90%" }}
                    transition={{ duration: 10, ease: "easeOut" }}
                  />
                </div>
                <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest">
                  {processingMessage || (isExtracting ? 'Reading PDF Structure' : 'Generating Content & Images')}
                </p>
              </div>
            </div>
          </motion.div>
        )}

        {step === 'review' && aiPosts.length > 0 && (
          <motion.div 
            key="review"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="grid grid-cols-1 lg:grid-cols-3 gap-8"
          >
            <div className="lg:col-span-2 space-y-8">
              <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-hide">
                {aiPosts.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedPostIndex(idx)}
                    className={`px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${
                      selectedPostIndex === idx 
                        ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' 
                        : 'bg-white text-slate-400 hover:text-slate-600 border border-slate-100'
                    }`}
                  >
                    Post {idx + 1}
                  </button>
                ))}
              </div>

              <div className="bg-white rounded-[3rem] border border-slate-200 overflow-hidden shadow-sm">
                <div className="relative aspect-video bg-slate-100 group">
                  {aiPosts[selectedPostIndex].cover_image ? (
                    <img 
                      src={aiPosts[selectedPostIndex].cover_image} 
                      alt="Cover" 
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-300 gap-4">
                      <ImageIcon size={48} />
                      <p className="text-[10px] font-black uppercase tracking-widest">
                        No Image Extracted from PDF
                      </p>
                    </div>
                  )}
                </div>
                
                <div className="p-12 space-y-8">
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      <span className="px-4 py-1.5 bg-indigo-50 text-indigo-600 rounded-xl text-[10px] font-black uppercase tracking-widest border border-indigo-100">
                        {categories.find(c => c.id === aiPosts[selectedPostIndex].category_id)?.name || 'Auto-Assigned'}
                      </span>
                    </div>
                    <h1 className="text-4xl font-bold text-slate-900 tracking-tight leading-[1.1]">{aiPosts[selectedPostIndex].title}</h1>
                  </div>
                  
                  <div className="space-y-12">
                    {aiPosts[selectedPostIndex].blocks.map((block, bIdx) => {
                      if (block.type === 'text') {
                        return (
                          <div 
                            key={bIdx} 
                            className="html-content"
                            dangerouslySetInnerHTML={{ __html: block.data.html || block.data.content }} 
                          />
                        );
                      }
                      if (block.type === 'html') {
                        return (
                          <div 
                            key={bIdx} 
                            className="html-content overflow-x-auto"
                            dangerouslySetInnerHTML={{ __html: block.data.html || block.data.content }} 
                          />
                        );
                      }
                      return null;
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="bg-slate-900 text-white p-10 rounded-[2.5rem] shadow-2xl shadow-indigo-200 space-y-8 sticky top-8">
                <div className="space-y-2">
                  <h3 className="text-xl font-bold tracking-tight">Review & Approve</h3>
                  <p className="text-slate-400 text-sm">Verify the {aiPosts.length} AI-generated posts. Use "Verify & Complete" to ensure 100% content preservation from your PDF.</p>
                </div>

                <div className="space-y-4">
                  <div className="flex items-start gap-4 p-4 bg-white/5 rounded-2xl border border-white/10">
                    <div className="p-2 bg-indigo-500/20 rounded-xl text-indigo-400">
                      <Layout size={18} />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Total Posts</p>
                      <p className="text-sm font-bold">{aiPosts.length} Separate Posts</p>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-4 p-4 bg-white/5 rounded-2xl border border-white/10">
                    <div className="p-2 bg-emerald-500/20 rounded-xl text-emerald-400">
                      <CheckCircle2 size={18} />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Status</p>
                      <p className="text-sm font-bold">Drafts (Private)</p>
                    </div>
                  </div>
                </div>

                <div className="pt-4 space-y-3">
                  <button 
                    onClick={handleVerifyAndComplete}
                    disabled={isVerifying || isSaving}
                    className="w-full bg-white/10 text-white py-5 rounded-2xl font-black uppercase tracking-widest hover:bg-white/20 transition-all flex items-center justify-center gap-3 disabled:opacity-50 border border-white/10"
                  >
                    {isVerifying ? <Loader2 className="animate-spin" size={20} /> : <RefreshCw size={20} />}
                    <span>{isVerifying ? 'Verifying...' : 'Verify & Complete'}</span>
                  </button>
                  <button 
                    onClick={handleSavePost}
                    disabled={isSaving || isVerifying}
                    className="w-full bg-indigo-600 text-white py-5 rounded-2xl font-black uppercase tracking-widest hover:bg-indigo-500 transition-all shadow-xl shadow-indigo-900/20 flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50"
                  >
                    {isSaving ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />}
                    <span>{isSaving ? 'Saving All...' : `Approve ${aiPosts.length} Posts`}</span>
                  </button>
                  <button 
                    onClick={() => setStep('upload')}
                    disabled={isSaving}
                    className="w-full bg-white/10 text-white py-5 rounded-2xl font-black uppercase tracking-widest hover:bg-white/20 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                  >
                    <X size={20} />
                    <span>Discard All</span>
                  </button>
                </div>

                {error && (
                  <div className="p-4 bg-red-500/20 border border-red-500/30 rounded-2xl flex items-center gap-3 text-red-200">
                    <AlertCircle size={18} />
                    <p className="text-xs font-bold">{error}</p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AIPostGenerator;
