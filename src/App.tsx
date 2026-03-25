import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { motion, AnimatePresence } from 'motion/react';
import { Upload, FileText, Image as ImageIcon, Loader2, CheckCircle2, AlertCircle, Download, Settings, Layers, ChevronRight } from 'lucide-react';
import { JoineryRules, Part } from './lib/joinery';

interface ExtractedData {
  element_types?: string[];
  layout?: string;
  dimensions?: Record<string, any>;
  design_intent?: string;
  shape_type?: 'rectilinear' | 'curved' | 'freeform';
  [key: string]: any;
}

export default function App() {
  const [files, setFiles] = useState<File[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<ExtractedData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    setFiles(prev => [...prev, ...acceptedFiles]);
    setError(null);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({ 
    onDrop,
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png'],
      'application/pdf': ['.pdf'],
    },
    multiple: true
  } as any);

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const processFiles = async () => {
    if (files.length === 0) return;
    
    setIsProcessing(true);
    setError(null);
    setResult(null);

    const formData = new FormData();
    files.forEach(file => formData.append('files', file));

    try {
      const response = await fetch('/api/process-files', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Failed to process files');
      }

      const data = await response.json();
      setResult(data.result);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const [rules, setRules] = useState<JoineryRules>({
    edgeOffset: 50,
    spacing: 150,
    holeDiameter: 4,
    materialThickness: 18,
  });

  const downloadDXF = async (partName: string) => {
    if (!result) return;

    // Create a mock part object based on extracted data
    // In a real app, we'd have more precise geometry
    const part: Part = {
      id: partName,
      name: partName,
      width: 1000, // Default for demo
      height: 600, // Default for demo
      type: result.shape_type === 'curved' ? 'curved' : 'rectilinear',
      points: result.shape_type === 'curved' ? [
        { x: 0, y: 0 }, { x: 200, y: 50 }, { x: 500, y: 100 }, { x: 800, y: 50 }, { x: 1000, y: 0 }
      ] : undefined
    };

    try {
      const response = await fetch('/api/generate-dxf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ part, rules }),
      });

      if (!response.ok) throw new Error('Failed to generate DXF');

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${partName}.dxf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-[#E4E3E0] text-[#141414] font-sans selection:bg-[#141414] selection:text-[#E4E3E0]">
      {/* Header */}
      <header className="border-b border-[#141414] p-6 flex justify-between items-center bg-white/50 backdrop-blur-sm sticky top-0 z-10">
        <div>
          <h1 className="text-2xl font-bold tracking-tight uppercase italic font-serif">CNC Furniture AI Pipeline</h1>
          <p className="text-xs opacity-60 uppercase tracking-widest mt-1">Automated Joinery & DXF Generation</p>
        </div>
        <div className="flex gap-4">
          <button className="p-2 hover:bg-[#141414] hover:text-[#E4E3E0] transition-colors border border-[#141414] rounded-sm">
            <Settings size={18} />
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Input */}
        <div className="lg:col-span-5 space-y-8">
          <section className="space-y-4">
            <div className="flex items-center gap-2 border-b border-[#141414] pb-2">
              <span className="font-serif italic text-sm opacity-50">01</span>
              <h2 className="text-sm font-bold uppercase tracking-wider">Input Ingestion</h2>
            </div>
            
            <div 
              {...getRootProps()} 
              className={`border-2 border-dashed border-[#141414] p-12 rounded-sm text-center cursor-pointer transition-all
                ${isDragActive ? 'bg-[#141414] text-[#E4E3E0]' : 'hover:bg-white/40'}`}
            >
              <input {...getInputProps()} />
              <Upload className="mx-auto mb-4 opacity-40" size={32} />
              <p className="text-sm font-medium">Drag & drop files here, or click to select</p>
              <p className="text-[10px] opacity-50 mt-2 uppercase tracking-tighter">Supports JPG, PNG, PDF (Max 50MB)</p>
            </div>

            <AnimatePresence>
              {files.length > 0 && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-2"
                >
                  {files.map((file, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 bg-white/60 border border-[#141414]/10 rounded-sm group">
                      <div className="flex items-center gap-3 overflow-hidden">
                        {file.type.startsWith('image/') ? <ImageIcon size={16} /> : <FileText size={16} />}
                        <span className="text-xs truncate font-mono">{file.name}</span>
                      </div>
                      <button 
                        onClick={() => removeFile(idx)}
                        className="text-[10px] uppercase font-bold opacity-0 group-hover:opacity-100 hover:text-red-600 transition-all"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  
                  <button
                    onClick={processFiles}
                    disabled={isProcessing}
                    className="w-full mt-4 bg-[#141414] text-[#E4E3E0] py-4 rounded-sm font-bold uppercase tracking-widest hover:bg-[#2a2a2a] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="animate-spin" size={18} />
                        Processing with Gemini...
                      </>
                    ) : (
                      <>
                        Analyze Design Intent
                        <CheckCircle2 size={18} />
                      </>
                    )}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {error && (
            <div className="p-4 bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-3 rounded-sm">
              <AlertCircle size={16} />
              {error}
            </div>
          )}
        </div>

        {/* Right Column: Analysis & Results */}
        <div className="lg:col-span-7 space-y-8">
          <section className="space-y-4 min-h-[400px]">
            <div className="flex items-center gap-2 border-b border-[#141414] pb-2">
              <span className="font-serif italic text-sm opacity-50">02</span>
              <h2 className="text-sm font-bold uppercase tracking-wider">Extraction & Geometry</h2>
            </div>

            {!result && !isProcessing && (
              <div className="h-full flex flex-col items-center justify-center opacity-20 py-20">
                <Layers size={48} className="mb-4" />
                <p className="text-sm italic font-serif">Awaiting input analysis...</p>
              </div>
            )}

            {isProcessing && (
              <div className="space-y-6 py-10">
                <div className="h-2 w-full bg-[#141414]/10 overflow-hidden rounded-full">
                  <motion.div 
                    initial={{ x: '-100%' }}
                    animate={{ x: '100%' }}
                    transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
                    className="h-full w-1/2 bg-[#141414]"
                  />
                </div>
                <div className="space-y-2">
                  <p className="text-[10px] uppercase tracking-widest font-bold animate-pulse">Running Gemini Vision OCR...</p>
                  <p className="text-[10px] uppercase tracking-widest font-bold opacity-40">Extracting parametric descriptors...</p>
                </div>
              </div>
            )}

            {result && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-6"
              >
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-white/80 border border-[#141414] rounded-sm">
                    <p className="text-[10px] uppercase opacity-50 font-bold mb-1">Shape Type</p>
                    <p className="text-lg font-serif italic capitalize">{result.shape_type || 'Unknown'}</p>
                  </div>
                  <div className="p-4 bg-white/80 border border-[#141414] rounded-sm">
                    <p className="text-[10px] uppercase opacity-50 font-bold mb-1">Elements Found</p>
                    <p className="text-lg font-serif italic">{result.element_types?.length || 0} Parts</p>
                  </div>
                </div>

                <div className="p-6 bg-white/80 border border-[#141414] rounded-sm space-y-6">
                  <div className="flex justify-between items-center border-b border-[#141414]/10 pb-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider">Joinery Configuration</h3>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-[10px] uppercase font-bold opacity-50">Edge Offset (mm)</label>
                      <input 
                        type="number" 
                        value={rules.edgeOffset} 
                        onChange={e => setRules({...rules, edgeOffset: Number(e.target.value)})}
                        className="w-full bg-transparent border-b border-[#141414] py-1 text-sm focus:outline-none"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] uppercase font-bold opacity-50">Spacing (mm)</label>
                      <input 
                        type="number" 
                        value={rules.spacing} 
                        onChange={e => setRules({...rules, spacing: Number(e.target.value)})}
                        className="w-full bg-transparent border-b border-[#141414] py-1 text-sm focus:outline-none"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] uppercase font-bold opacity-50">Hole Diameter (mm)</label>
                      <input 
                        type="number" 
                        value={rules.holeDiameter} 
                        onChange={e => setRules({...rules, holeDiameter: Number(e.target.value)})}
                        className="w-full bg-transparent border-b border-[#141414] py-1 text-sm focus:outline-none"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] uppercase font-bold opacity-50">Material Thickness (mm)</label>
                      <input 
                        type="number" 
                        value={rules.materialThickness} 
                        onChange={e => setRules({...rules, materialThickness: Number(e.target.value)})}
                        className="w-full bg-transparent border-b border-[#141414] py-1 text-sm focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="p-6 bg-white/80 border border-[#141414] rounded-sm space-y-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider border-b border-[#141414]/10 pb-2">Identified Parts</h3>
                  <div className="space-y-2">
                    {result.element_types?.map((partName, idx) => (
                      <div key={idx} className="flex items-center justify-between p-3 border border-[#141414]/10 hover:border-[#141414] transition-all group">
                        <div className="flex items-center gap-3">
                          <ChevronRight size={14} className="opacity-30" />
                          <span className="text-sm font-serif italic">{partName}</span>
                        </div>
                        <button 
                          onClick={() => downloadDXF(partName)}
                          className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest bg-[#141414] text-[#E4E3E0] px-4 py-2 opacity-0 group-hover:opacity-100 transition-all"
                        >
                          Generate DXF
                          <Download size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </section>
        </div>
      </main>

      {/* Footer Status Bar */}
      <footer className="fixed bottom-0 w-full border-t border-[#141414] bg-white/80 backdrop-blur-sm p-2 px-6 flex justify-between items-center">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]"></div>
            <span className="text-[10px] font-bold uppercase tracking-tighter">System Ready</span>
          </div>
          <span className="text-[10px] opacity-40 font-mono">v1.0.0-alpha</span>
        </div>
        <div className="text-[10px] font-mono opacity-40">
          Gemini 2.0 Flash • Node.js Engine
        </div>
      </footer>
    </div>
  );
}
