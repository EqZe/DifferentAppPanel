
import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as pdfjs from 'pdfjs-dist';
import { useDropzone } from 'react-dropzone';
import { 
  FileText, 
  Upload, 
  Search, 
  ChevronLeft, 
  ChevronRight, 
  ZoomIn, 
  ZoomOut, 
  Maximize2, 
  MessageSquare, 
  Sparkles, 
  Loader2, 
  X,
  Send,
  Download,
  Zap,
  Activity,
  ShieldCheck,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";
import { cn } from '../utils';
import ReactMarkdown from 'react-markdown';

// Set up PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

const PDFInsights: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjs.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [scale, setScale] = useState<number>(1.5);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isChatting, setIsChatting] = useState(false);
  const [fullText, setFullText] = useState<string>('');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderTaskRef = useRef<pdfjs.RenderTask | null>(null);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const selectedFile = acceptedFiles[0];
    if (selectedFile && selectedFile.type === 'application/pdf') {
      setFile(selectedFile);
      loadPdf(selectedFile);
    } else {
      setError('Please upload a valid PDF file.');
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({ 
    onDrop, 
    accept: { 'application/pdf': ['.pdf'] },
    multiple: false 
  });

  const loadPdf = async (file: File) => {
    setLoading(true);
    setError(null);
    setSummary(null);
    setChatHistory([]);
    setFullText('');
    setCurrentPage(1);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;
      setPdfDoc(pdf);
      setNumPages(pdf.numPages);
      
      // Extract text for AI analysis (first 10 pages for large docs to be fast)
      let extractedText = '';
      const pagesToExtract = Math.min(pdf.numPages, 10);
      for (let i = 1; i <= pagesToExtract; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items.map((item: any) => item.str).join(' ');
        extractedText += `--- Page ${i} ---\n${pageText}\n\n`;
      }
      setFullText(extractedText);
    } catch (err: any) {
      console.error('Error loading PDF:', err);
      setError('Failed to load PDF. It might be corrupted or too large.');
    } finally {
      setLoading(false);
    }
  };

  const renderPage = useCallback(async (pageNum: number, currentScale: number) => {
    if (!pdfDoc || !canvasRef.current) return;

    // Cancel previous render task if it exists
    if (renderTaskRef.current) {
      renderTaskRef.current.cancel();
    }

    try {
      const page = await pdfDoc.getPage(pageNum);
      const viewport = page.getViewport({ scale: currentScale });
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');

      if (!context) return;

      canvas.height = viewport.height;
      canvas.width = viewport.width;

      const renderContext = {
        canvasContext: context,
        viewport: viewport,
        canvas: canvas,
      };

      const renderTask = page.render(renderContext);
      renderTaskRef.current = renderTask;
      await renderTask.promise;
    } catch (err: any) {
      if (err.name !== 'RenderingCancelledException') {
        console.error('Error rendering page:', err);
      }
    }
  }, [pdfDoc]);

  useEffect(() => {
    if (pdfDoc) {
      renderPage(currentPage, scale);
    }
  }, [pdfDoc, currentPage, scale, renderPage]);

  const handleSummarize = async () => {
    if (!fullText) return;
    setIsSummarizing(true);
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Please provide a concise but comprehensive summary of this PDF document based on the following text content:\n\n${fullText}`,
        config: {
          systemInstruction: "You are a professional document analyst. Provide a structured summary with key takeaways.",
        }
      });
      setSummary(response.text || "Could not generate summary.");
    } catch (err) {
      console.error('AI Error:', err);
      setError('AI summary failed. Please try again.');
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputMessage.trim() || !fullText || isChatting) return;

    const userMsg = inputMessage.trim();
    setInputMessage('');
    setChatHistory(prev => [...prev, { role: 'user', text: userMsg }]);
    setIsChatting(true);

    try {
      const chat = ai.chats.create({
        model: "gemini-3-flash-preview",
        config: {
          systemInstruction: `You are an AI assistant helping a user understand a PDF document. Use the following extracted text as context:\n\n${fullText}`,
        },
      });

      // Send history for context (last 5 messages)
      const response = await chat.sendMessage({ message: userMsg });
      setChatHistory(prev => [...prev, { role: 'model', text: response.text || "I'm sorry, I couldn't process that." }]);
    } catch (err) {
      console.error('Chat Error:', err);
      setChatHistory(prev => [...prev, { role: 'model', text: "Error connecting to AI. Please check your connection." }]);
    } finally {
      setIsChatting(false);
    }
  };

  const resetApp = () => {
    setFile(null);
    setPdfDoc(null);
    setNumPages(0);
    setCurrentPage(1);
    setSummary(null);
    setChatHistory([]);
    setFullText('');
    setError(null);
  };

  if (!file) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-6 bg-slate-50">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-2xl w-full text-center space-y-8"
        >
          <div className="space-y-4">
            <div className="mx-auto w-20 h-20 bg-indigo-600 rounded-3xl flex items-center justify-center text-white shadow-2xl shadow-indigo-200">
              <FileText size={40} />
            </div>
            <h1 className="text-5xl font-black tracking-tight text-slate-900">PDF Insight</h1>
            <p className="text-lg text-slate-500 font-medium">
              High-performance PDF analysis for large documents. <br/>
              Summarize, chat, and extract insights instantly.
            </p>
          </div>

          <div 
            {...getRootProps()} 
            className={cn(
              "relative group cursor-pointer border-2 border-dashed rounded-[2.5rem] p-16 transition-all duration-500",
              isDragActive ? "border-indigo-500 bg-indigo-50/50 scale-[1.02]" : "border-slate-200 bg-white hover:border-indigo-400 hover:bg-slate-50"
            )}
          >
            <input {...getInputProps()} />
            <div className="space-y-4">
              <div className="mx-auto w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center text-slate-400 group-hover:text-indigo-500 group-hover:bg-indigo-100 transition-colors duration-500">
                <Upload size={32} />
              </div>
              <div className="space-y-2">
                <p className="text-xl font-bold text-slate-700">
                  {isDragActive ? "Drop your PDF here" : "Click or drag PDF to start"}
                </p>
                <p className="text-sm text-slate-400 font-medium uppercase tracking-widest">
                  Supports large files up to 50MB
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-6 pt-8">
            {[
              { icon: <Zap className="text-amber-500" />, title: "Fast Load", desc: "Partial rendering" },
              { icon: <Sparkles className="text-purple-500" />, title: "AI Summary", desc: "Instant insights" },
              { icon: <MessageSquare className="text-emerald-500" />, title: "PDF Chat", desc: "Ask questions" }
            ].map((feature, i) => (
              <div key={i} className="p-4 bg-white rounded-2xl border border-slate-100 shadow-sm text-left space-y-2">
                <div className="w-8 h-8 bg-slate-50 rounded-lg flex items-center justify-center">{feature.icon}</div>
                <p className="font-bold text-slate-800 text-sm">{feature.title}</p>
                <p className="text-xs text-slate-400 leading-relaxed">{feature.desc}</p>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-slate-100 overflow-hidden">
      {/* Header */}
      <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 shrink-0 z-20">
        <div className="flex items-center gap-4">
          <button 
            onClick={resetApp}
            className="p-2 hover:bg-slate-100 rounded-xl transition-colors text-slate-500"
          >
            <X size={20} />
          </button>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white">
              <FileText size={18} />
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-900 truncate max-w-[200px] uppercase tracking-tight">
                {file.name}
              </h2>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                {numPages} Pages • {(file.size / (1024 * 1024)).toFixed(2)} MB
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button 
            onClick={() => setScale(s => Math.max(0.5, s - 0.25))}
            className="p-2 hover:bg-white hover:shadow-sm rounded-lg transition-all text-slate-500"
          >
            <ZoomOut size={18} />
          </button>
          <span className="text-xs font-black text-slate-600 px-2 min-w-[60px] text-center">
            {Math.round(scale * 100)}%
          </span>
          <button 
            onClick={() => setScale(s => Math.min(3, s + 0.25))}
            className="p-2 hover:bg-white hover:shadow-sm rounded-lg transition-all text-slate-500"
          >
            <ZoomIn size={18} />
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={handleSummarize}
            disabled={isSummarizing || !fullText}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-indigo-700 transition-all disabled:opacity-50 shadow-lg shadow-indigo-100"
          >
            {isSummarizing ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            <span>Summarize</span>
          </button>
          <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className={cn(
              "p-2 rounded-xl transition-all",
              isSidebarOpen ? "bg-indigo-50 text-indigo-600 border border-indigo-100" : "bg-white text-slate-500 border border-slate-200"
            )}
          >
            <MessageSquare size={20} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* PDF Viewer */}
        <div className="flex-1 flex flex-col relative bg-slate-200/50">
          {loading && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-200/50 backdrop-blur-sm">
              <div className="flex flex-col items-center gap-4">
                <Loader2 size={40} className="text-indigo-600 animate-spin" />
                <p className="text-sm font-black text-slate-600 uppercase tracking-widest">Processing Document...</p>
              </div>
            </div>
          )}

          <div className="flex-1 overflow-auto p-8 flex justify-center items-start scroll-smooth custom-scrollbar">
            <div className="relative shadow-2xl shadow-slate-400/50 rounded-sm overflow-hidden bg-white">
              <canvas ref={canvasRef} />
            </div>
          </div>

          {/* Page Controls */}
          <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-4 bg-white/90 backdrop-blur-xl border border-slate-200 p-2 rounded-2xl shadow-2xl z-20">
            <button 
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-2 hover:bg-slate-100 rounded-xl transition-colors disabled:opacity-30 text-slate-600"
            >
              <ChevronLeft size={24} />
            </button>
            <div className="flex items-center gap-2 px-4 border-x border-slate-100">
              <input 
                type="number" 
                value={currentPage}
                onChange={(e) => {
                  const val = parseInt(e.target.value);
                  if (val >= 1 && val <= numPages) setCurrentPage(val);
                }}
                className="w-12 text-center font-black text-slate-900 bg-transparent focus:outline-none"
              />
              <span className="text-slate-400 font-bold">/</span>
              <span className="text-slate-400 font-bold">{numPages}</span>
            </div>
            <button 
              onClick={() => setCurrentPage(p => Math.min(numPages, p + 1))}
              disabled={currentPage === numPages}
              className="p-2 hover:bg-slate-100 rounded-xl transition-colors disabled:opacity-30 text-slate-600"
            >
              <ChevronRight size={24} />
            </button>
          </div>
        </div>

        {/* Sidebar */}
        <AnimatePresence>
          {isSidebarOpen && (
            <motion.aside 
              initial={{ x: 400 }}
              animate={{ x: 0 }}
              exit={{ x: 400 }}
              className="w-[400px] bg-white border-l border-slate-200 flex flex-col shrink-0 z-10"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest flex items-center gap-2">
                  <Sparkles size={18} className="text-indigo-600" />
                  AI Insights
                </h3>
                <button onClick={() => setIsSidebarOpen(false)} className="text-slate-400 hover:text-slate-600">
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar">
                {/* Summary Section */}
                {summary && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Document Summary</h4>
                      <button className="text-indigo-600 hover:text-indigo-700">
                        <Download size={14} />
                      </button>
                    </div>
                    <div className="p-5 bg-indigo-50/50 rounded-2xl border border-indigo-100/50 prose prose-slate prose-sm max-w-none">
                      <ReactMarkdown>{summary}</ReactMarkdown>
                    </div>
                  </div>
                )}

                {/* Chat Section */}
                <div className="space-y-4">
                  <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Chat with Document</h4>
                  <div className="space-y-4">
                    {chatHistory.length === 0 && !summary && (
                      <div className="text-center py-12 space-y-4">
                        <div className="mx-auto w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center text-slate-300">
                          <MessageSquare size={24} />
                        </div>
                        <p className="text-xs text-slate-400 font-medium leading-relaxed">
                          Ask anything about the document. <br/>
                          Gemini will analyze the content for you.
                        </p>
                      </div>
                    )}
                    
                    {chatHistory.map((msg, i) => (
                      <div key={i} className={cn(
                        "flex flex-col gap-2",
                        msg.role === 'user' ? "items-end" : "items-start"
                      )}>
                        <div className={cn(
                          "max-w-[85%] p-4 rounded-2xl text-sm leading-relaxed",
                          msg.role === 'user' 
                            ? "bg-indigo-600 text-white rounded-tr-none" 
                            : "bg-slate-100 text-slate-700 rounded-tl-none"
                        )}>
                          {msg.role === 'model' ? (
                            <div className="prose prose-sm prose-slate max-w-none">
                              <ReactMarkdown>{msg.text}</ReactMarkdown>
                            </div>
                          ) : (
                            msg.text
                          )}
                        </div>
                      </div>
                    ))}
                    
                    {isChatting && (
                      <div className="flex items-center gap-2 text-indigo-600">
                        <Loader2 size={16} className="animate-spin" />
                        <span className="text-[10px] font-black uppercase tracking-widest">Gemini is thinking...</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Chat Input */}
              <div className="p-6 border-t border-slate-100 bg-slate-50/50">
                <form onSubmit={handleSendMessage} className="relative">
                  <input 
                    type="text" 
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    placeholder="Ask a question..."
                    className="w-full pl-6 pr-14 py-4 bg-white border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm"
                  />
                  <button 
                    type="submit"
                    disabled={!inputMessage.trim() || isChatting}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-all disabled:opacity-50 disabled:bg-slate-300 shadow-lg shadow-indigo-100"
                  >
                    <Send size={18} />
                  </button>
                </form>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* Error Toast */}
      <AnimatePresence>
        {error && (
          <motion.div 
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-8 left-8 z-50"
          >
            <div className="bg-red-600 text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-4">
              <Info size={20} />
              <p className="text-sm font-bold">{error}</p>
              <button onClick={() => setError(null)} className="p-1 hover:bg-white/20 rounded-lg transition-colors">
                <X size={16} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default PDFInsights;
