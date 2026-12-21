import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ShieldCheck,
  Sparkles,
  Lock,
  Layers,
  Zap,
  CheckCircle2,
  RefreshCw,
  Image as ImageIcon,
  Scissors,
  FileText,
} from 'lucide-react';
import { ProcessedImage, SanitizationConfig } from './types';
import { analyzeImageMetadata } from './lib/metadataParser';
import { sanitizeImage } from './lib/sanitizer';
import { DropZone } from './components/DropZone';
import { SettingsBar } from './components/SettingsBar';
import { ImageCard } from './components/ImageCard';
import { MetadataModal } from './components/MetadataModal';
import { ThemeToggle } from './components/ThemeToggle';
import { SeoKnowledgeSection } from './components/SeoKnowledgeSection';
import { HyphenRemover } from './components/HyphenRemover';
import { PdfRemover } from './components/PdfRemover';
import { AdBanner } from './components/AdBanner';
import { useRouter, Link } from './lib/router';
import { getSeoConfigForPath, type RouteSeoConfig } from './lib/seoConfig';
import { useSeoHead } from './lib/useSeoHead';

function detectImageType(bytes: Uint8Array) {
  const png = [137, 80, 78, 71, 13, 10, 26, 10];
  if (png.every((value, index) => bytes[index] === value)) return 'image/png';
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
  const header = String.fromCharCode(...bytes);
  if (header.startsWith('RIFF') && header.slice(8, 12) === 'WEBP') return 'image/webp';
  if (header.slice(4, 8) === 'ftyp' && ['avif', 'avis'].includes(header.slice(8, 12))) return 'image/avif';
  return undefined;
}

export function NotFound() {
  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-16">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p>The requested page may have moved. Find the image, PDF and text tools on the AIremover homepage.</p>
      <a href="/" className="underline">Return to AIremover</a>
    </main>
  );
}

export default function App() {
  const { pathname } = useRouter();
  const routeConfig = getSeoConfigForPath(pathname);
  useSeoHead(routeConfig);

  if (!routeConfig) return <NotFound />;
  if (routeConfig.activeTool === 'info') return <InformationPage config={routeConfig} />;
  return <Tools routeConfig={routeConfig} />;
}

function InformationPage({ config }: { config: RouteSeoConfig }) {
  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 py-12">
      <nav aria-label="Site information" className="flex flex-wrap gap-4 text-sm underline">
        <Link to="/">AIremover</Link>
        <Link to="/metadata-cleaning-examples">Examples</Link>
        <Link to="/about">About</Link>
        <Link to="/privacy">Privacy</Link>
      </nav>
      <header className="space-y-3">
        <h1 className="text-3xl font-bold">{config.h1}</h1>
        <p>{config.subtitle}</p>
      </header>
      {config.contentSections.map(({ heading, body, links }) => (
        <section key={heading} className="space-y-2">
          <h2 className="text-xl font-semibold">{heading}</h2>
          {body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          {links && (
            <ul className="flex flex-wrap gap-x-4 gap-y-2 pt-1 text-sm font-medium underline">
              {links.map(({ path, label, download }) => (
                <li key={path}>
                  {download ? <a href={path} download>{label}</a> : <Link to={path}>{label}</Link>}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Contact</h2>
        <p>Report a bug or request a feature through the public repository. Keep private files and metadata out of reports.</p>
        <a className="underline" href="https://github.com/mihardik9/AI-MetaData-Remover/issues">AIremover on GitHub</a>
      </section>
    </main>
  );
}

function Tools({ routeConfig }: { routeConfig: RouteSeoConfig }) {
  const { pathname, navigate } = useRouter();

  const [activeTool, setActiveTool] = useState(routeConfig.activeTool);
  const [images, setImages] = useState<ProcessedImage[]>([]);
  const [selectedImage, setSelectedImage] = useState(0);
  const [batchErrors, setBatchErrors] = useState<string[]>([]);
  const [progress, setProgress] = useState('');
  const [isZipping, setIsZipping] = useState(false);
  const currentImage = images[selectedImage];
  const readyImages = images.filter((image) => image.status === 'ready' && image.cleanedBlob);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingError, setProcessingError] = useState('');
  const imageBusy = useRef(false);
  const inTools = useRef(true);
  const [inspectImage, setInspectImage] = useState<ProcessedImage | null>(null);

  // Sync active tool state with route changes
  useEffect(() => {
    setActiveTool(routeConfig.activeTool);
  }, [routeConfig.activeTool, pathname]);

  const [config, setConfig] = useState<SanitizationConfig>({
    format: 'auto',
    engine: 'binary',
    jpegQuality: 1.0, // 100% maximum quality
    prefixCleanName: false,
  });

  useEffect(() => {
    inTools.current = true;
    return () => { inTools.current = false; };
  }, []);

  // Clean up object URLs when replacing or unmounting
  useEffect(() => {
    return () => {
      for (const image of images) {
        URL.revokeObjectURL(image.originalUrl);
        if (image.cleanedUrl) URL.revokeObjectURL(image.cleanedUrl);
      }
    };
  }, [images]);

  const processFile = async (file: File, currentConfig: SanitizationConfig): Promise<ProcessedImage> => {
    if (file.size > 25 * 1024 * 1024) throw new Error('Choose an image of 25 MB or less.');
    const signature = new Uint8Array(await file.slice(0, 64).arrayBuffer());
    const type = detectImageType(signature);
    if (!type) throw new Error('Choose a valid PNG, JPEG, WebP or AVIF image.');
    if (file.type !== type) file = new File([file], file.name, { type, lastModified: file.lastModified });
    const id = Math.random().toString(36).substring(2, 9) + '_' + Date.now();
    const originalUrl = URL.createObjectURL(file);
    const startTime = performance.now();

    const img = new Image();
    img.src = originalUrl;
    let analysis;
    try {
      await img.decode();
      if (img.naturalWidth * img.naturalHeight > 40_000_000) {
        throw new Error('Choose an image with at most 40 megapixels.');
      }
      analysis = await analyzeImageMetadata(await file.arrayBuffer());
    } catch (error) {
      URL.revokeObjectURL(originalUrl);
      throw error;
    }
    const originalWidth = img.naturalWidth;
    const originalHeight = img.naturalHeight;

    // 3. Sanitization (lossless binary surgery or 100% quality canvas re-encode)
    let cleanedBlob: Blob | undefined;
    let cleanedUrl: string | undefined;
    let cleanedFormat = file.type || 'image/png';
    let cleanedWidth = originalWidth;
    let cleanedHeight = originalHeight;
    let postAnalysis;
    let reencoded = false;

    try {
      const result = await sanitizeImage(file, currentConfig);
      cleanedBlob = result.blob;
      cleanedUrl = URL.createObjectURL(result.blob);
      cleanedFormat = result.mimeType;
      reencoded = result.reencoded;
      cleanedWidth = result.width;
      cleanedHeight = result.height;

      // Post verification: verify that all AI tags are completely purged
      const postBuffer = await result.blob.arrayBuffer();
      postAnalysis = await analyzeImageMetadata(postBuffer);
    } catch (err: any) {
      if (cleanedUrl) URL.revokeObjectURL(cleanedUrl);
      return {
        id,
        file,
        name: file.name,
        originalSize: file.size,
        originalUrl,
        originalWidth,
        originalHeight,
        originalFormat: file.type,
        analysis,
        cleanedFormat,
        status: 'error',
        errorMessage: err?.message || 'Failed to sanitize image',
      };
    }

    const endTime = performance.now();
    const processingTimeMs = Math.round(endTime - startTime);

    return {
      id,
      file,
      name: file.name,
      originalSize: file.size,
      originalUrl,
      originalWidth,
      originalHeight,
      originalFormat: file.type,
      analysis,
      cleanedBlob,
      cleanedUrl,
      cleanedSize: cleanedBlob.size,
      cleanedFormat,
      cleanedWidth,
      cleanedHeight,
      reencoded,
      postAnalysis,
      status: 'ready',
      processingTimeMs,
    };
  };

  const handleFilesSelected = useCallback(
    async (files: File[]) => {
      if (!files.length || imageBusy.current) return;
      if (files.length > 10 || files.reduce((bytes, file) => bytes + file.size, 0) > 50 * 1024 * 1024) {
        setProcessingError('Select at most 10 images and 50 MB total.');
        return;
      }
      imageBusy.current = true;
      setIsProcessing(true);
      setProcessingError('');
      setBatchErrors([]);
      const results: ProcessedImage[] = [];
      const failures: string[] = [];
      let outputBytes = 0;
      try {
        for (const [index, file] of files.entries()) {
          setProgress(`Processing image ${index + 1} of ${files.length}`);
          try {
            const image = await processFile(file, config);
            if (image.status === 'error') {
              URL.revokeObjectURL(image.originalUrl);
              failures.push(`${file.name}: ${image.errorMessage || 'Unable to process the image.'}`);
            } else if (outputBytes + (image.cleanedSize ?? 0) > 100 * 1024 * 1024) {
              URL.revokeObjectURL(image.originalUrl);
              if (image.cleanedUrl) URL.revokeObjectURL(image.cleanedUrl);
              failures.push(`${file.name}: Total cleaned output exceeds 100 MB.`);
            } else {
              outputBytes += image.cleanedSize ?? 0;
              results.push(image);
            }
          } catch (error) {
            const message = error instanceof Error ? error.message : 'Unable to process the image.';
            failures.push(`${file.name}: ${message}`);
          }
        }
        if (!inTools.current) {
          for (const image of results) {
            URL.revokeObjectURL(image.originalUrl);
            if (image.cleanedUrl) URL.revokeObjectURL(image.cleanedUrl);
          }
          return;
        }
        if (results.length) {
          setSelectedImage(0);
          setImages(results);
        }
        setBatchErrors(failures);
      } finally {
        imageBusy.current = false;
        setIsProcessing(false);
        setProgress('');
      }
    },
    [config]
  );

  const getCleanFileName = (img: ProcessedImage): string => {
    let baseName = img.name.replace(/\.[^/.]+$/, '');
    
    // Remove common AI keywords from filename if present
    baseName = baseName
      .replace(/(_|\b)(midjourney|dall-?e|stable_diffusion|sdxl|flux|ai_generated|comfyui)(_|\b)/gi, '')
      .replace(/__+/g, '_')
      .replace(/^_+|_+$/g, '');

    if (!baseName) baseName = 'image';

    const ext = img.cleanedFormat.includes('png')
      ? '.png'
      : img.cleanedFormat.includes('webp')
      ? '.webp'
      : '.jpg';

    if (config.prefixCleanName) {
      return `clean_${baseName}${ext}`;
    }
    return `${baseName}${ext}`;
  };

  const handleDownload = (img: ProcessedImage) => {
    if (!img.cleanedBlob || !img.cleanedUrl) return;

    const fileName = getCleanFileName(img);
    const link = document.createElement('a');
    link.href = img.cleanedUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadZip = async () => {
    setIsZipping(true);
    setProcessingError('');
    try {
      const { default: JSZip } = await import('jszip');
      const archive = new JSZip();
      const filenames = new Set<string>();
      for (const image of readyImages) {
        if (!image.cleanedBlob) continue;
        const filename = getCleanFileName(image).replace(/[\/\\\x00-\x1f]/g, '_');
        const extensionAt = filename.lastIndexOf('.');
        let unique = filename;
        for (let i = 2; filenames.has(unique.toLowerCase()); i++) {
          unique = `${filename.slice(0, extensionAt)}-${i}${filename.slice(extensionAt)}`;
        }
        filenames.add(unique.toLowerCase());
        archive.file(unique, await image.cleanedBlob.arrayBuffer());
      }
      const zipUrl = URL.createObjectURL(await archive.generateAsync({ type: 'blob' }));
      const link = document.createElement('a');
      link.href = zipUrl;
      link.download = 'airemover-cleaned-images.zip';
      link.click();
      setTimeout(() => URL.revokeObjectURL(zipUrl), 1000);
    } catch {
      setProcessingError('Unable to create the ZIP. Individual downloads are still available.');
    } finally {
      setIsZipping(false);
    }
  };

  const handleReset = () => {
    setProcessingError('');
    setBatchErrors([]);
    setInspectImage(null);
    setImages([]);
  };

  const handleTabSwitch = (tool: 'image' | 'pdf' | 'hyphen') => {
    setActiveTool(tool);
    if (tool === 'hyphen') {
      navigate('/ai-hyphen-remover');
    } else if (tool === 'pdf') {
      navigate('/pdf-metadata-remover');
    } else {
      if (pathname === '/ai-hyphen-remover' || pathname === '/pdf-metadata-remover') {
        navigate('/');
      }
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 flex flex-col font-sans selection:bg-neutral-900 dark:selection:bg-neutral-100 selection:text-white dark:selection:text-neutral-950 transition-colors duration-200">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-white/90 dark:bg-neutral-900/90 backdrop-blur-md border-b border-neutral-200 dark:border-neutral-800 transition-colors">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 group focus:outline-none" aria-label="AIremover Homepage">
            <div className="w-9 h-9 rounded-xl bg-neutral-900 dark:bg-neutral-100 flex items-center justify-center text-white dark:text-neutral-900 shadow-xs group-hover:scale-105 transition-transform">
              <ShieldCheck className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <span className="font-extrabold text-neutral-900 dark:text-neutral-100 text-base tracking-tight block leading-tight">
                AIremover
              </span>
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">
                AI Tag &amp; Metadata Remover
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* 100% Client-Side Privacy Badge */}
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60 rounded-lg text-xs font-semibold">
              <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>100% Private (No Upload)</span>
            </div>

            {/* Day and Night Mode Toggle */}
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {/* Tool Switcher Tabs */}
        <div className="flex justify-center mb-6 sm:mb-8">
          <nav
            aria-label="Tool selection"
            className="inline-flex flex-wrap justify-center gap-1 p-1 rounded-xl bg-neutral-200/80 dark:bg-neutral-800/80 border border-neutral-300/60 dark:border-neutral-700/60 shadow-2xs"
          >
            <button
              type="button"
              id="tab-image-metadata"
              onClick={() => handleTabSwitch('image')}
              className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-1.5 sm:gap-2 transition-all cursor-pointer ${
                activeTool === 'image'
                  ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-50 shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
              }`}
            >
              <ImageIcon className="w-4 h-4 shrink-0" />
              <span>Image Metadata Remover</span>
            </button>

            <button
              type="button"
              id="tab-pdf-metadata"
              onClick={() => handleTabSwitch('pdf')}
              className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-1.5 sm:gap-2 transition-all cursor-pointer ${
                activeTool === 'pdf'
                  ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-50 shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
              }`}
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>PDF Metadata Remover</span>
            </button>

            <button
              type="button"
              id="tab-hyphen-remover"
              onClick={() => handleTabSwitch('hyphen')}
              className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-1.5 sm:gap-2 transition-all cursor-pointer ${
                activeTool === 'hyphen'
                  ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-50 shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
              }`}
            >
              <Scissors className="w-4 h-4 shrink-0" />
              <span>AI Hyphen Remover</span>
            </button>
          </nav>
        </div>

        {activeTool === 'image' ? (
          <>
            {/* Title & Introduction */}
            <section aria-labelledby="main-heading" className="text-center max-w-2xl mx-auto mb-8 sm:mb-10">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-neutral-200/70 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 rounded-full text-xs font-semibold mb-3">
                <Sparkles className="w-3.5 h-3.5 text-neutral-900 dark:text-neutral-100" />
                <span>{routeConfig.badgeText}</span>
              </div>
              <h1 id="main-heading" className="text-3xl sm:text-4xl font-extrabold text-neutral-900 dark:text-neutral-50 tracking-tight leading-tight">
                {routeConfig.h1}
              </h1>
              <p className="mt-3 text-sm sm:text-base text-neutral-600 dark:text-neutral-400 leading-relaxed">
                {routeConfig.subtitle}
              </p>
            </section>

            {/* Output Settings */}
            <SettingsBar
              config={config}
              onChangeConfig={setConfig}
            />

            {/* Ad Slot */}
            <AdBanner slot="3517457575" />

            {processingError && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{processingError}</p>}
            <p role="status" className="text-sm">{progress}</p>
            {batchErrors.length > 0 && (
              <ul role="alert" className="list-disc space-y-1 pl-5 text-sm text-red-700 dark:text-red-300">
                {batchErrors.map((message, index) => <li key={index}>{message}</li>)}
              </ul>
            )}

            {/* Active Cleaned Image OR Upload DropZone */}
            {currentImage ? (
              <section aria-label="Cleaned Image Output" className="space-y-4">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider">
                    Cleaned Image
                  </h2>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Upload New Image</span>
                  </button>
                </div>

                {images.length > 1 && (
                  <div className="flex flex-wrap items-center gap-3">
                    <label htmlFor="batch-image" className="text-sm font-semibold">Inspect image</label>
                    <select id="batch-image" value={selectedImage} onChange={(event) => setSelectedImage(Number(event.target.value))} className="max-w-full rounded border border-neutral-300 bg-white px-2 py-1 text-sm dark:border-neutral-700 dark:bg-neutral-900">
                      {images.map((image, index) => <option key={image.id} value={index}>{index + 1}. {image.name}</option>)}
                    </select>
                    <button type="button" disabled={isZipping} onClick={handleDownloadZip} className="rounded bg-neutral-900 px-3 py-2 text-sm font-semibold text-white dark:bg-neutral-100 dark:text-neutral-900">
                      {isZipping ? 'Creating ZIP…' : `Download ${readyImages.length} images as ZIP`}
                    </button>
                  </div>
                )}
                <ImageCard
                  key={currentImage.id}
                  image={currentImage}
                  onDownload={handleDownload}
                  onReset={handleReset}
                  onInspectMetadata={(target) => setInspectImage(target)}
                  prefixCleanName={config.prefixCleanName}
                />
              </section>
            ) : (
              <section aria-label="Upload Area" className="space-y-8">
                <DropZone onFilesSelected={handleFilesSelected} isProcessing={isProcessing} />

                {/* Feature Highlights */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xs">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center mb-3">
                      <ShieldCheck className="w-5 h-5 stroke-[2]" />
                    </div>
                    <h3 className="font-bold text-neutral-900 dark:text-neutral-100 text-sm mb-1">
                      Erase Prompts &amp; Seeds
                    </h3>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                      Strips embedded positive/negative prompts, seed numbers, sampler settings, and ComfyUI workflow graphs from PNG text chunks and EXIF.
                    </p>
                  </div>

                  <div className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xs">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center mb-3">
                      <CheckCircle2 className="w-5 h-5 stroke-[2]" />
                    </div>
                    <h3 className="font-bold text-neutral-900 dark:text-neutral-100 text-sm mb-1">
                      Original image data when supported
                    </h3>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                      Maintains identical image pixels with zero compression loss. The visual image is completely indistinguishable from the original.
                    </p>
                  </div>

                  <div className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xs">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mb-3">
                      <Lock className="w-5 h-5 stroke-[2]" />
                    </div>
                    <h3 className="font-bold text-neutral-900 dark:text-neutral-100 text-sm mb-1">
                      100% Private &amp; Browser-Based
                    </h3>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                      Processes locally in your device memory. No photos, prompts, or data are ever uploaded to any external server.
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* Dedicated SEO Knowledge & FAQ Section - Rendered only on dedicated landing pages, never on homepage */}
            {routeConfig.contentSections.length > 0 && (
              <SeoKnowledgeSection routeConfig={routeConfig} />
            )}
          </>
        ) : activeTool === 'pdf' ? (
          <>
            <PdfRemover routeConfig={routeConfig} />
            {routeConfig.contentSections.length > 0 && (
              <SeoKnowledgeSection routeConfig={routeConfig} />
            )}
          </>
        ) : (
          <>
            <HyphenRemover />
            {/* Dedicated SEO Knowledge & FAQ Section for Hyphen Remover page */}
            {routeConfig.contentSections.length > 0 && (
              <SeoKnowledgeSection routeConfig={routeConfig} />
            )}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 py-8 transition-colors">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-neutral-500 dark:text-neutral-400">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-neutral-800 dark:text-neutral-200">AIremover</span>
              <span>•</span>
              <span>Online AI Tag Remover &amp; Metadata Cleaner</span>
            </div>

            <div className="text-center md:text-right text-neutral-500 dark:text-neutral-400">
              Image, PDF and text tools
            </div>
          </div>

          {/* Crawlable Footer Navigation */}
          <div className="pt-4 border-t border-neutral-100 dark:border-neutral-800/80 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-neutral-600 dark:text-neutral-400">
            <Link to="/" className="hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors">
              Home
            </Link>
            <Link to="/ai-metadata-remover" className="hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors">
              AI Metadata Remover
            </Link>
            <Link to="/image-metadata-remover" className="hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors">
              Image Metadata Remover
            </Link>
            <Link to="/exif-remover" className="hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors">
              EXIF Remover
            </Link>
            <Link to="/ai-tag-remover" className="hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors">
              AI Tag Remover
            </Link>
            <Link to="/pdf-metadata-remover" className="hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors">
              PDF Metadata Remover
            </Link>
            <Link to="/ai-hyphen-remover" className="hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors">
              AI Hyphen Remover
            </Link>
            <Link to="/remove-ai-metadata" className="hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors">
              Remove AI Metadata
            </Link>
            <Link to="/metadata-cleaning-examples" className="hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors">Metadata cleanup examples</Link>
            <Link to="/about" className="hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors">About</Link>
            <Link to="/privacy" className="hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors">Privacy</Link>
            <Link to="/remove-ai-metadata-from-images" className="hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors">
              Remove AI Metadata from Images
            </Link>
          </div>
        </div>
      </footer>

      {/* Metadata Detail Inspection Modal */}
      <MetadataModal
        image={inspectImage}
        onClose={() => setInspectImage(null)}
      />
    </div>
  );
}
