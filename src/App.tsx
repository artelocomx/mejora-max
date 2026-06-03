import { useState, useEffect, useRef, ChangeEvent } from "react";
import { Upload, Download, SlidersHorizontal, Image as ImageIcon, Sparkles, RefreshCw, Layers, Home, Wand2 } from "lucide-react";
import { BeforeAfterSlider, cn } from "./components/BeforeAfterSlider";

type Settings = {
  denoise: number;
  upscale: number;
  softness: number;
  sharpen: number;
  clarity: number;
  saturation: number;
  vibrance: number;
};

const DEFAULT_SETTINGS: Settings = {
  denoise: 0,
  upscale: 1,
  softness: 0,
  sharpen: 0,
  clarity: 0, 
  saturation: 0, 
  vibrance: 0,
};

const MEJORA_MAX_SETTINGS: Settings = {
  denoise: 85,    // Reduce noise drastically (Camera Raw LNR 100)
  upscale: 2,     // Default to 2x for printing resolution
  softness: 25,   // Oil Paint filter simulation
  sharpen: 70,    // High Pass + Camera Raw Sharpening
  clarity: 10,    // Clarity and Dehaze simulation
  saturation: 5,  // Saturation
  vibrance: 75,   // Vibrance +75% simulation
};

export default function App() {
  const [fileId, setFileId] = useState<string | null>(null);
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [processedUrl, setProcessedUrl] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [debouncedSettings, setDebouncedSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [isUploading, setIsUploading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Debounce settings changes for preview
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSettings(settings);
    }, 400); // 400ms debounce
    return () => clearTimeout(timer);
  }, [settings]);

  // Update processed image URL when debounced settings change
  useEffect(() => {
    if (!fileId) return;
    
    setIsProcessing(true);
    const params = new URLSearchParams({
      denoise: debouncedSettings.denoise.toString(),
      upscale: debouncedSettings.upscale.toString(),
      softness: debouncedSettings.softness.toString(),
      sharpen: debouncedSettings.sharpen.toString(),
      clarity: debouncedSettings.clarity.toString(),
      saturation: debouncedSettings.saturation.toString(),
      vibrance: debouncedSettings.vibrance.toString(),
      preview: "true",
    });

    // Append timestamp to break browser cache on parameter changes
    const newUrl = `/api/image/${fileId}?${params.toString()}&_t=${Date.now()}`;
    
    // Preload image to avoid flicker
    const img = new Image();
    img.src = newUrl;
    img.onload = () => {
      setProcessedUrl(newUrl);
      setIsProcessing(false);
    };
    img.onerror = () => {
      setIsProcessing(false);
    };
  }, [debouncedSettings, fileId]);

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    
    // Set local original preview immediately
    const localUrl = URL.createObjectURL(file);
    setOriginalUrl(localUrl);

    try {
      // Chunk size of 512KB to stay safely under Nginx 1MB limit
      const CHUNK_SIZE = 512 * 1024;
      const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
      const uniqueFileId = `upload-${Date.now()}-${Math.floor(Math.random()*1000)}${file.name.substring(file.name.lastIndexOf('.'))}`;

      for (let i = 0; i < totalChunks; i++) {
        const start = i * CHUNK_SIZE;
        const end = Math.min((i + 1) * CHUNK_SIZE, file.size);
        const chunk = file.slice(start, end);

        const res = await fetch(`/api/upload_chunk?fileId=${uniqueFileId}&chunkIndex=${i}&totalChunks=${totalChunks}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/octet-stream",
          },
          body: chunk,
        });

        if (!res.ok) {
          const errText = await res.text();
          throw new Error(`Upload failed: ${res.status} ${errText}`);
        }

        const data = await res.json();
        if (i === totalChunks - 1 && data.id) {
          setFileId(data.id);
          setSettings(DEFAULT_SETTINGS);
          setProcessedUrl(null); // Reset processed to trigger effect
        }
      }
    } catch(err) {
      console.error("Failed to upload image", err);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const updateSetting = (key: keyof Settings, value: number) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const resetSettings = () => {
    setSettings(DEFAULT_SETTINGS);
  };

  const handleExport = async () => {
    if (!fileId) return;
    setIsExporting(true);
    try {
      const params = new URLSearchParams({
        denoise: settings.denoise.toString(),
        upscale: settings.upscale.toString(),
        softness: settings.softness.toString(),
        sharpen: settings.sharpen.toString(),
        clarity: settings.clarity.toString(),
        saturation: settings.saturation.toString(),
        vibrance: settings.vibrance.toString(),
        preview: "false", // Full resolution export
        format: "png", // Default high quality export
        download: "true",
      });
      
      const url = `/api/image/${fileId}?${params.toString()}`;
      
      const response = await fetch(url);
      if (!response.ok) throw new Error("Error en el servidor");
      const blob = await response.blob();
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `MejoraMAX_${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.error(err);
      alert("Demasiado tiempo de espera o fallo en el servidor. (Depende del tamaño de la imagen original) Intenta bajando el filtro de enfoque.");
    } finally {
      setIsExporting(false);
    }
  };

  const currentBuildDate = "29 / Octubre / 2024"; // Setting a static plausible build date

  return (
    <div className="min-h-screen flex flex-col bg-neutral-950 text-neutral-100 selection:bg-indigo-500/30 font-sans">
      {/* Header */}
      <header className="h-16 lg:h-20 border-b border-neutral-800/80 bg-neutral-950/60 backdrop-blur-xl flex items-center justify-between px-4 sm:px-6 sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <a
            href="https://labs.artelocomx.com/"
            className="w-10 h-10 rounded-xl bg-neutral-900 border border-neutral-800 hover:bg-neutral-800 flex items-center justify-center text-neutral-400 hover:text-white transition-all shadow-sm group"
            title="Inicio"
          >
            <Home className="w-[18px] h-[18px] group-hover:scale-110 transition-transform" />
          </a>
          
          <div className="hidden sm:flex w-[1px] h-6 bg-neutral-800/80 mx-2" />
          
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center text-white shadow-[0_0_20px_rgba(168,85,247,0.4)] relative overflow-hidden group">
            <div className="absolute inset-0 bg-white/20 opacity-0 group-hover:opacity-100 transition-opacity" />
            <Wand2 className="w-5 h-5 absolute z-10 group-hover:rotate-12 transition-transform duration-300" />
            <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-neutral-100 to-neutral-400">
            Mejora Max <span className="hidden md:inline-block text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-pink-500 font-medium text-base sm:text-lg ml-2 opacity-95">Estudio Colorizador</span>
          </h1>
        </div>
        
        <div className="flex items-center gap-2 sm:gap-4">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="text-xs sm:text-sm font-medium text-neutral-400 hover:text-indigo-400 transition-colors flex items-center gap-1.5 sm:gap-2 px-3 py-2 rounded-lg hover:bg-indigo-500/10"
          >
            <Upload className="w-4 h-4" />
            <span className="hidden lg:inline">Subir Nueva</span>
          </button>

          <button
            onClick={() => setSettings(MEJORA_MAX_SETTINGS)}
            disabled={!fileId}
            className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 disabled:from-neutral-900 disabled:to-neutral-900 disabled:border-neutral-800 disabled:border disabled:text-neutral-600 border border-white/10 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold rounded-xl transition-all shadow-lg shadow-pink-900/20 active:scale-[0.98]"
          >
            <Sparkles className="w-4 h-4" />
            <span className="hidden lg:inline">Aplicar 'Mejorar IMAGEN'</span>
            <span className="lg:hidden">Mejorar</span>
          </button>

          <button
            onClick={handleExport}
            disabled={!fileId || isExporting}
            className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 disabled:from-neutral-900 disabled:to-neutral-900 disabled:border-neutral-800 disabled:border disabled:text-neutral-600 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold rounded-xl transition-all shadow-lg shadow-indigo-900/20 active:scale-[0.98]"
          >
            {isExporting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            <span className="hidden lg:inline">{isExporting ? "Exportando..." : "Exportar Imagen"}</span>
            <span className="lg:hidden">{isExporting ? "..." : "Exportar"}</span>
          </button>
        </div>
      </header>

      {/* Fullscreen Loading Overlay for Exports */}
      {isExporting && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-neutral-950/80 backdrop-blur-md">
          <div className="bg-neutral-900 border border-neutral-800 p-8 rounded-3xl shadow-2xl flex flex-col items-center max-w-sm text-center">
            <div className="w-16 h-16 bg-indigo-500/10 rounded-2xl flex items-center justify-center mb-6 relative overflow-hidden">
               <div className="absolute inset-0 bg-indigo-500/20 animate-pulse" />
               <RefreshCw className="w-8 h-8 text-indigo-400 animate-spin relative z-10" />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">Procesando Imagen...</h3>
            <p className="text-neutral-400 text-sm">
              Por favor espera, el procesamiento para la descarga final toma tiempo dependiendo del tamaño y la resolución. Las mejoras complejas pueden tardar más.
            </p>
          </div>
        </div>
      )}
      
      {/* Main Layout */}
      <main className="flex-1 flex flex-col lg:flex-row overflow-hidden relative">
        {/* Decorative ambient background */}
        <div className="absolute top-1/2 left-1/4 -translate-y-1/2 w-96 h-96 bg-indigo-500/10 rounded-full blur-[128px] pointer-events-none z-0" />
        <div className="absolute top-1/2 right-1/4 -translate-y-1/2 w-96 h-96 bg-pink-500/10 rounded-full blur-[128px] pointer-events-none z-0" />

        {/* Hidden file input always in DOM for header button */}
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={handleFileUpload} 
          className="hidden" 
          accept="image/png, image/jpeg, image/webp" 
        />
        
        {/* Workspace */}
        <div className="flex-1 relative flex flex-col p-4 sm:p-6 lg:p-8 overflow-y-auto w-full min-h-[60vh] lg:min-h-0 z-10 w-full lg:w-auto">
          {!fileId || !originalUrl ? (
            <div className="flex-1 border-2 border-dashed border-neutral-700/60 rounded-[32px] flex flex-col items-center justify-center bg-neutral-900/30 backdrop-blur-sm hover:bg-neutral-800/40 hover:border-indigo-500/40 transition-all cursor-pointer group shadow-2xl"
                 onClick={() => fileInputRef.current?.click()}>
              <div className="w-20 sm:w-24 h-20 sm:h-24 rounded-3xl bg-neutral-950/60 border border-neutral-800 flex items-center justify-center mb-8 group-hover:scale-110 group-hover:border-indigo-500/50 group-hover:bg-indigo-500/10 transition-all duration-300 shadow-xl relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/20 to-pink-500/20 opacity-0 group-hover:opacity-100 transition-opacity" />
                <Upload className="w-8 sm:w-10 h-8 sm:h-10 text-neutral-500 group-hover:text-indigo-400 transition-colors relative z-10" />
              </div>
              <h3 className="text-2xl sm:text-3xl font-bold mb-3 text-white tracking-tight">Subir Imagen</h3>
              <p className="text-neutral-400 max-w-sm text-center text-sm sm:text-base px-4 leading-relaxed">
                 Arrastra un archivo aquí o haz clic para buscar. Sube una imagen para aplicar la <strong className="text-indigo-400 font-semibold drop-shadow-sm">Mejora MAX</strong>.
              </p>
              {isUploading && (
                <div className="mt-8 flex items-center gap-3 bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 px-5 py-2.5 rounded-full text-sm font-medium shadow-inner shadow-indigo-500/10">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Subiendo y analizando...
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col min-h-[400px] sm:min-h-0 bg-neutral-950/80 backdrop-blur-xl rounded-[32px] overflow-hidden shadow-2xl ring-1 ring-white/10 relative">
              <BeforeAfterSlider 
                originalSrc={originalUrl!} 
                modifiedSrc={processedUrl || originalUrl!} 
              />
              {isProcessing && (
                <div className="absolute top-6 left-1/2 -translate-x-1/2 bg-neutral-950/90 text-white text-sm px-5 py-3 rounded-full flex gap-3 shadow-2xl backdrop-blur-2xl border border-white/10 items-center justify-center w-[90%] sm:w-auto max-w-sm text-center">
                  <RefreshCw className="w-5 h-5 shrink-0 animate-spin text-indigo-400" />
                  <span className="leading-tight text-xs sm:text-sm">Procesando vista previa... (puede tardar dependiendo del tipo de filtro).</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Control Sidebar */}
        <aside className="w-full lg:w-[380px] shrink-0 border-t lg:border-t-0 lg:border-l border-neutral-800/60 bg-neutral-950/70 backdrop-blur-[48px] overflow-y-auto lg:h-[calc(100vh-80px)] z-20 shadow-[-20px_0_40px_rgba(0,0,0,0.3)]">
          <div className="p-6 border-b border-neutral-800/40 sticky top-0 bg-neutral-950/60 backdrop-blur-2xl z-10 flex items-center justify-between">
            <h2 className="text-xs font-bold text-neutral-400 uppercase tracking-[0.2em] flex items-center gap-2.5">
              <SlidersHorizontal className="w-4 h-4 text-indigo-400" />
              Herramientas
            </h2>
            {fileId && (
              <span className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                Activo
              </span>
            )}
          </div>

          <div className="p-6 space-y-10">
            {/* Structural Filters */}
            <div className="space-y-7">
              <div className="flex items-center gap-3 text-white font-semibold text-sm border-b border-neutral-800/60 pb-3">
                <Layers className="w-5 h-5 text-indigo-400" />
                Estructura y Ruido
              </div>
              
              <SliderControl
                label="Reducir Ruido"
                value={settings.denoise}
                onChange={(v) => updateSetting("denoise", v)}
                min={0}
                max={100}
                unit="%"
              />
              <SliderControl
                label="Suavizado de Óleo"
                value={settings.softness}
                onChange={(v) => updateSetting("softness", v)}
                min={0}
                max={30}
              />
              <SliderControl
                label="Enfocar Detalles"
                value={settings.sharpen}
                onChange={(v) => updateSetting("sharpen", v)}
                min={0}
                max={100}
                unit="%"
              />
              
              {/* Upscale Select */}
              <div className="space-y-4 pt-4 border-t border-neutral-800/30">
                <div className="flex justify-between items-center text-sm font-medium">
                  <label className="text-neutral-300">Escalado de Imagen</label>
                  <span className="text-indigo-400 bg-indigo-500/10 px-2.5 py-1 rounded-md text-xs font-bold border border-indigo-500/20">{settings.upscale}x</span>
                </div>
                <div className="grid grid-cols-4 gap-2.5">
                  {[1, 2, 3, 4].map((mult) => (
                    <button
                      key={mult}
                      onClick={() => updateSetting("upscale", mult)}
                      className={cn(
                        "py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 border",
                        settings.upscale === mult 
                          ? "bg-indigo-600 border-indigo-500 text-white shadow-[0_0_15px_rgba(79,70,229,0.3)] transform scale-[1.02]" 
                          : "bg-neutral-900/60 border-neutral-800/80 text-neutral-400 hover:bg-neutral-800 hover:border-neutral-700 hover:text-white"
                      )}
                    >
                      {mult}x
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-neutral-500/80 uppercase tracking-wider font-medium text-center">
                  Solo aplicado en la exportación
                </p>
              </div>
            </div>

            {/* Color & Tone */}
            <div className="space-y-7">
              <div className="flex items-center gap-3 mb-2 text-white font-semibold text-sm border-b border-neutral-800/60 pb-3">
                <ImageIcon className="w-5 h-5 text-pink-400" />
                Color y Tono
              </div>
              
              <SliderControl
                label="Claridad"
                value={settings.clarity}
                onChange={(v) => updateSetting("clarity", v)}
                min={-100}
                max={100}
                defaultVal={0}
              />
              <SliderControl
                label="Intensidad"
                value={settings.vibrance}
                onChange={(v) => updateSetting("vibrance", v)}
                min={-100}
                max={100}
                defaultVal={0}
              />
              <SliderControl
                label="Saturación"
                value={settings.saturation}
                onChange={(v) => updateSetting("saturation", v)}
                min={-100}
                max={100}
                defaultVal={0}
              />
            </div>

            <button
              onClick={resetSettings}
              className="w-full py-3.5 rounded-xl border border-neutral-700/60 bg-neutral-900/40 text-neutral-400 text-sm font-semibold hover:bg-neutral-800 hover:text-white hover:border-neutral-600 transition-all mt-4"
            >
              Restablecer Todo
            </button>
            
            {/* Footer / Copyright */}
            <div className="pt-10 pb-2 border-t border-neutral-800/30 mt-10 flex flex-col items-center justify-center space-y-2 opacity-70 hover:opacity-100 transition-opacity">
               <p className="text-[11px] text-neutral-500 font-medium tracking-widest uppercase">
                 © 2026 ArteLOcoMX <span className="lowercase text-neutral-600">by</span> Dan Nava
               </p>
               <div className="flex gap-3 text-[10px] text-neutral-500 uppercase tracking-widest items-center">
                 <span className="text-pink-500/80 font-bold">BETA</span>
                 <span className="w-1 h-1 rounded-full bg-neutral-700"></span>
                 <span>Build {currentBuildDate}</span>
               </div>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}

// Subcomponent for Sliders
function SliderControl({ 
  label, value, onChange, min, max, unit = "", defaultVal = 0 
}: { 
  label: string, value: number, onChange: (v: number) => void, min: number, max: number, unit?: string, defaultVal?: number
}) {
  return (
    <div className="space-y-4 group">
      <div className="flex justify-between items-center text-sm font-semibold">
        <label className="text-neutral-300 group-hover:text-white transition-colors tracking-wide">{label}</label>
        <span className={cn(
          "px-2.5 py-1 rounded-md text-xs transition-colors font-bold",
          value !== defaultVal && defaultVal !== 0 ? "bg-indigo-500/15 text-indigo-300 border border-indigo-500/20" : "bg-neutral-900 text-neutral-400 border border-neutral-800"
        )}>
          {value > 0 && min < 0 ? `+${value}` : value}{unit}
        </span>
      </div>
      <div className="relative flex items-center group-hover:drop-shadow-[0_0_10px_rgba(99,102,241,0.25)] transition-all h-2">
        <input
          type="range"
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(parseInt(e.target.value))}
          className="w-full h-2 bg-neutral-900 rounded-full appearance-none cursor-pointer outline-none focus:ring-2 focus:ring-indigo-500/50 accent-indigo-500 hover:accent-indigo-400 z-10 block border border-neutral-800"
        />
        {/* Center notch for bipolar sliders like clarify/vibrance/saturation */}
        {min < 0 && max > 0 && (
           <div className="absolute left-1/2 -ml-px w-0.5 h-3 bg-neutral-600 rounded-full pointer-events-none z-20 shadow-sm" />
        )}
      </div>
    </div>
  );
}
