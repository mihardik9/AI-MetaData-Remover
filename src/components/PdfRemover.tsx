import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  FileText,
  Upload,
  Sparkles,
  ShieldCheck,
  ShieldAlert,
  Lock,
  Zap,
  Sliders,
  Download,
  Eye,
  RefreshCw,
  CheckCircle2,
  X,
  AlertCircle,
  Code2,
} from 'lucide-react';
import type {
  PdfCleanOptions,
  ProcessedPdf,
  PdfTagCategory,
} from '../lib/pdfMetadata';
import { RouteSeoConfig } from '../lib/seoConfig';
import { AdBanner } from './AdBanner';

interface PdfRemoverProps {
  routeConfig: RouteSeoConfig;
}

const DEFAULT_OPTIONS: PdfCleanOptions = {
  stripInfo: true,
  stripDates: true,
  stripXmp: true,
  stripPieceInfo: true,
  prefixCleanName: false,
};

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

function getCategoryMeta(category: PdfTagCategory): { label: string; className: string } {
  switch (category) {
    case 'info':
      return {
        label: 'Info Dict',
        className:
          'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200/80 dark:border-blue-800/60',
      };
    case 'date':
      return {
        label: 'Timestamp',
        className:
          'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/60',
      };
    case 'xmp':
      return {
        label: 'XMP XML',
        className:
          'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200/80 dark:border-purple-800/60',
      };
    case 'piece_info':
      return {
        label: 'PieceInfo',
        className:
          'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200/80 dark:border-rose-800/60',
      };
    case 'custom':
    default:
      return {
        label: 'Custom Key',
        className:
          'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700',
      };
  }
}

export const PdfRemover: React.FC<PdfRemoverProps> = ({ routeConfig }) => {
  const [options, setOptions] = useState<PdfCleanOptions>(DEFAULT_OPTIONS);
  const [processingError, setProcessingError] = useState('');
  const [currentPdf, setCurrentPdf] = useState<ProcessedPdf | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [showInspectModal, setShowInspectModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (currentPdf?.cleanedUrl) {
        URL.revokeObjectURL(currentPdf.cleanedUrl);
      }
    };
  }, [currentPdf]);

  const processPdf = useCallback(
    async (file: File, activeOptions: PdfCleanOptions) => {
      setIsProcessing(true);
      setProcessingError('');
      try {
        if (file.size > 50 * 1024 * 1024) throw new Error('Choose a PDF of 50 MB or less.');
        const { sanitizePdfFile } = await import('../lib/pdfMetadata');
        const result = await sanitizePdfFile(file, activeOptions);
        setCurrentPdf((prev) => {
          if (prev?.cleanedUrl) URL.revokeObjectURL(prev.cleanedUrl);
          return result;
        });
      } catch (err) {
        setProcessingError(err instanceof Error ? err.message : 'Unable to process the PDF.');
      } finally {
        setIsProcessing(false);
      }
    },
    []
  );

  const handleToggleOption = (key: keyof PdfCleanOptions) => {
    const nextOptions: PdfCleanOptions = {
      ...options,
      [key]: !options[key],
    };
    setOptions(nextOptions);

    if (key !== 'prefixCleanName' && currentPdf && currentPdf.status === 'ready') {
      processPdf(currentPdf.file, nextOptions);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const pdfFile = Array.from(e.dataTransfer.files).find(
        (file: File) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
      );
      if (pdfFile) {
        processPdf(pdfFile, options);
      }
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      processPdf(file, options);
      e.target.value = '';
    }
  };

  const handleLoadDemoPdf = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsProcessing(true);
    try {
      const { createDemoPdfFile } = await import('../lib/pdfMetadata');
      const demoFile = await createDemoPdfFile();
      await processPdf(demoFile, options);
    } catch (err) {
      setProcessingError('Unable to load the demo PDF.');
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    if (currentPdf?.cleanedUrl) {
      URL.revokeObjectURL(currentPdf.cleanedUrl);
    }
    setCurrentPdf(null);
    setShowInspectModal(false);
  };

  const getCleanFileName = (pdf: ProcessedPdf): string => {
    const baseName = pdf.name.replace(/\.pdf$/i, '') || 'document';
    return options.prefixCleanName ? `clean_${baseName}.pdf` : `${baseName}.pdf`;
  };

  const handleDownload = (pdf: ProcessedPdf) => {
    if (!pdf.cleanedUrl || pdf.status !== 'ready') return;
    const link = document.createElement('a');
    link.href = pdf.cleanedUrl;
    link.download = getCleanFileName(pdf);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const remainingTagsCount = currentPdf?.postAnalysis?.tagsFound.length ?? 0;
  const originalTagsCount = currentPdf?.analysis.tagsFound.length ?? 0;
  const removedTagsCount = Math.max(0, originalTagsCount - remainingTagsCount);

  return (
    <div id="pdf-metadata-remover-root" className="w-full">
      {processingError && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{processingError}</p>}
      {/* Intro Header */}
      <section aria-labelledby="pdf-tool-heading" className="text-center max-w-2xl mx-auto mb-8 sm:mb-10">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-neutral-200/70 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 rounded-full text-xs font-semibold mb-3">
          <Sparkles className="w-3.5 h-3.5 text-neutral-900 dark:text-neutral-100" />
          <span>{routeConfig.badgeText}</span>
        </div>
        <h1
          id="pdf-tool-heading"
          className="text-3xl sm:text-4xl font-extrabold text-neutral-900 dark:text-neutral-50 tracking-tight leading-tight"
        >
          {routeConfig.h1}
        </h1>
        <p className="mt-3 text-sm sm:text-base text-neutral-600 dark:text-neutral-400 leading-relaxed">
          {routeConfig.subtitle}
        </p>
      </section>

      {/* PDF Cleaning Options Bar */}
      <div
        id="pdf-settings-bar"
        className="w-full bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200 dark:border-neutral-800 p-3.5 shadow-2xs mb-6 transition-colors"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
            <div className="flex items-center gap-1.5 text-neutral-800 dark:text-neutral-200 font-semibold">
              <Sliders className="w-3.5 h-3.5 text-neutral-500" />
              <span>Strip Options:</span>
            </div>

            <label className="flex items-center gap-1.5 cursor-pointer text-neutral-600 dark:text-neutral-400 select-none">
              <input
                type="checkbox"
                id="pdf-opt-info"
                checked={options.stripInfo}
                onChange={() => handleToggleOption('stripInfo')}
                className="rounded border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 focus:ring-neutral-900 w-3.5 h-3.5"
              />
              <span>Document Info (Author, Title, Creator)</span>
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer text-neutral-600 dark:text-neutral-400 select-none">
              <input
                type="checkbox"
                id="pdf-opt-dates"
                checked={options.stripDates}
                onChange={() => handleToggleOption('stripDates')}
                className="rounded border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 focus:ring-neutral-900 w-3.5 h-3.5"
              />
              <span>Dates</span>
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer text-neutral-600 dark:text-neutral-400 select-none">
              <input
                type="checkbox"
                id="pdf-opt-xmp"
                checked={options.stripXmp}
                onChange={() => handleToggleOption('stripXmp')}
                className="rounded border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 focus:ring-neutral-900 w-3.5 h-3.5"
              />
              <span>XMP XML</span>
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer text-neutral-600 dark:text-neutral-400 select-none">
              <input
                type="checkbox"
                id="pdf-opt-pieceinfo"
                checked={options.stripPieceInfo}
                onChange={() => handleToggleOption('stripPieceInfo')}
                className="rounded border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 focus:ring-neutral-900 w-3.5 h-3.5"
              />
              <span>App Data (PieceInfo)</span>
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer text-neutral-600 dark:text-neutral-400 select-none">
              <input
                type="checkbox"
                id="pdf-opt-prefix"
                checked={options.prefixCleanName}
                onChange={() => handleToggleOption('prefixCleanName')}
                className="rounded border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 focus:ring-neutral-900 w-3.5 h-3.5"
              />
              <span>
                Add{' '}
                <code className="bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded font-mono text-[11px] text-neutral-800 dark:text-neutral-300">
                  clean_
                </code>{' '}
                prefix
              </span>
            </label>
          </div>
        </div>
      </div>

      {/* Ad Slot */}
      <AdBanner slot="3517457575" />

      {/* Active Result OR Upload DropZone */}
      {currentPdf ? (
        currentPdf.status === 'error' ? (
          <section aria-label="PDF Error" className="space-y-4">
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-rose-200 dark:border-rose-900/70 p-6 sm:p-8 text-center shadow-sm">
              <div className="w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto mb-3">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-neutral-900 dark:text-neutral-100 mb-1">
                Could Not Process PDF
              </h2>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 max-w-md mx-auto mb-5">
                {currentPdf.errorMessage}
              </p>
              <button
                type="button"
                onClick={handleReset}
                className="px-5 py-2.5 bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-white text-white dark:text-neutral-900 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Try Another PDF</span>
              </button>
            </div>
          </section>
        ) : (
          <section aria-label="Cleaned PDF Output" className="space-y-4">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider">
                Cleaned PDF
              </h2>
              <button
                type="button"
                onClick={handleReset}
                className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Upload New PDF</span>
              </button>
            </div>

            <div
              id="cleaned-pdf-card"
              className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-sm overflow-hidden flex flex-col md:flex-row transition-all duration-200"
            >
              {/* Document Summary Panel */}
              <div className="md:w-72 lg:w-80 shrink-0 bg-neutral-100/70 dark:bg-neutral-950/70 p-6 flex flex-col items-center justify-center border-b md:border-b-0 md:border-r border-neutral-200 dark:border-neutral-800 relative">
                <div className="w-full max-w-[200px] aspect-[3/4] rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200/90 dark:border-neutral-700/80 shadow-sm flex flex-col items-center justify-between p-5 relative">
                  <div className="w-full flex items-center justify-between text-[10px] font-mono text-neutral-400 uppercase">
                    <span>PDF {currentPdf.analysis.pdfVersion}</span>
                    <span>
                      {currentPdf.analysis.pageCount}{' '}
                      {currentPdf.analysis.pageCount === 1 ? 'page' : 'pages'}
                    </span>
                  </div>

                  <div className="flex flex-col items-center text-center my-4">
                    <div className="w-14 h-14 rounded-2xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-800 dark:text-neutral-100 mb-3">
                      <FileText className="w-7 h-7 stroke-[1.75]" />
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 text-[10px] font-bold uppercase tracking-wide">
                      <CheckCircle2 className="w-3 h-3" />
                      Verified
                    </span>
                  </div>

                  <div className="w-full space-y-1.5 opacity-60">
                    <div className="h-1.5 rounded bg-neutral-200 dark:bg-neutral-700 w-full" />
                    <div className="h-1.5 rounded bg-neutral-200 dark:bg-neutral-700 w-5/6" />
                    <div className="h-1.5 rounded bg-neutral-200 dark:bg-neutral-700 w-2/3" />
                  </div>

                  {isProcessing && (
                    <div className="absolute inset-0 rounded-xl bg-white/85 dark:bg-neutral-900/85 backdrop-blur-xs flex flex-col items-center justify-center p-4">
                      <div className="w-6 h-6 border-2 border-neutral-900 dark:border-neutral-100 border-t-transparent rounded-full animate-spin mb-2" />
                      <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                        Updating PDF...
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-3 flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 font-mono">
                  <span>{currentPdf.analysis.pageCount} pg</span>
                  <span>•</span>
                  <span>PDF v{currentPdf.analysis.pdfVersion}</span>
                  <span>•</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                    {currentPdf.processingTimeMs} ms
                  </span>
                </div>
              </div>

              {/* Details & Actions */}
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                    <h4
                      className="font-bold text-neutral-900 dark:text-neutral-100 text-lg truncate tracking-tight"
                      title={currentPdf.name}
                    >
                      {currentPdf.name}
                    </h4>

                    <button
                      type="button"
                      onClick={handleReset}
                      className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 inline-flex items-center gap-1 self-start sm:self-auto py-1 px-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Clean Another PDF</span>
                    </button>
                  </div>

                  {/* Status Badges */}
                  <div className="flex flex-wrap items-center gap-2 mb-4">
                    {currentPdf.analysis.hasAIMarkers ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                        <ShieldAlert className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        <span>AI / Tool Tags Detected</span>
                      </span>
                    ) : originalTagsCount > 0 ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                        <ShieldAlert className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        <span>{originalTagsCount} Metadata Fields Found</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
                        <FileText className="w-3.5 h-3.5 text-neutral-500" />
                        <span>Already Clean PDF</span>
                      </span>
                    )}

                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>
                        Verified: {remainingTagsCount}{' '}
                        {remainingTagsCount === 1 ? 'Tag' : 'Tags'} Remaining
                      </span>
                    </span>

                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 border border-neutral-200 dark:border-neutral-700">
                      <Sparkles className="w-3 h-3 text-neutral-500" />
                      <span>Pages &amp; Layout Intact</span>
                    </span>
                  </div>

                  {/* Preview of Removed Tags */}
                  {currentPdf.analysis.tagsFound.length > 0 && (
                    <div className="my-3 p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200/80 dark:border-neutral-700/80 text-xs space-y-2">
                      <span className="font-semibold text-neutral-800 dark:text-neutral-200 text-[11px] uppercase tracking-wider block">
                        Discovered Metadata Preview:
                      </span>
                      <div className="space-y-1.5">
                        {currentPdf.analysis.tagsFound.slice(0, 4).map((tag, idx) => (
                          <div
                            key={`${tag.label}-${idx}`}
                            className="flex items-start justify-between gap-3 text-[11px]"
                          >
                            <span className="font-semibold text-neutral-500 dark:text-neutral-400 shrink-0">
                              {tag.label}:
                            </span>
                            <span className="font-mono text-neutral-700 dark:text-neutral-300 truncate text-right">
                              {tag.value}
                            </span>
                          </div>
                        ))}
                        {currentPdf.analysis.tagsFound.length > 4 && (
                          <div className="text-[11px] text-neutral-400 pt-1">
                            +{currentPdf.analysis.tagsFound.length - 4} more metadata entries (click
                            Inspect below to view all)
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Metrics summary */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 py-2.5 px-3.5 bg-neutral-50/70 dark:bg-neutral-800/40 rounded-xl border border-neutral-200/60 dark:border-neutral-800 text-xs">
                    <div>
                      <span className="text-neutral-400 text-[10px] uppercase font-bold block">
                        Original Size
                      </span>
                      <span className="font-semibold text-neutral-800 dark:text-neutral-200 font-mono">
                        {formatBytes(currentPdf.originalSize)}
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-400 text-[10px] uppercase font-bold block">
                        Cleaned Size
                      </span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400 font-mono">
                        {currentPdf.cleanedSize ? formatBytes(currentPdf.cleanedSize) : '—'}
                      </span>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <span className="text-neutral-400 text-[10px] uppercase font-bold block">
                        Removed Entries
                      </span>
                      <span className="font-semibold text-neutral-700 dark:text-neutral-300 font-mono">
                        {removedTagsCount} of {originalTagsCount} stripped
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="mt-6 pt-4 border-t border-neutral-100 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    id="inspect-pdf-meta-btn"
                    onClick={() => setShowInspectModal(true)}
                    className="text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white inline-flex items-center gap-1.5 px-3 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Inspect Metadata ({originalTagsCount})</span>
                  </button>

                  <button
                    type="button"
                    id="download-clean-pdf-btn"
                    disabled={currentPdf.status !== 'ready' || isProcessing}
                    onClick={() => handleDownload(currentPdf)}
                    className="px-6 py-2.5 bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-white text-white dark:text-neutral-900 disabled:bg-neutral-300 dark:disabled:bg-neutral-700 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors shadow-sm cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Clean PDF</span>
                  </button>
                </div>
              </div>
            </div>
          </section>
        )
      ) : (
        <section aria-label="Upload PDF Area" className="space-y-8">
          <div id="pdf-drop-zone-container" className="w-full">
            <div
              id="pdf-drop-zone-card"
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`relative group cursor-pointer rounded-2xl border-2 border-dashed transition-all duration-200 p-8 sm:p-12 text-center flex flex-col items-center justify-center bg-white dark:bg-neutral-900 ${
                isDragOver
                  ? 'border-neutral-900 dark:border-neutral-100 bg-neutral-100/70 dark:bg-neutral-800/80 scale-[1.005]'
                  : 'border-neutral-300 dark:border-neutral-700 hover:border-neutral-400 dark:hover:border-neutral-600 hover:bg-neutral-50/50 dark:hover:bg-neutral-850/50 shadow-sm'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                id="pdf-upload-input"
                accept="application/pdf,.pdf"
                onChange={handleFileInputChange}
                className="hidden"
              />

              <div className="w-16 h-16 rounded-2xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-800 dark:text-neutral-200 mb-4 group-hover:scale-105 transition-transform duration-200 shadow-xs">
                {isProcessing ? (
                  <div className="w-7 h-7 border-2 border-neutral-900 dark:border-neutral-100 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Upload className="w-8 h-8 stroke-[1.75]" />
                )}
              </div>

              <h3 className="text-xl font-bold text-neutral-900 dark:text-neutral-100 tracking-tight mb-2">
                Drop your PDF document here
              </h3>

              <p className="text-sm text-neutral-500 dark:text-neutral-400 max-w-md mx-auto mb-6">
                Instantly strips Author, Title, Subject, Keywords, Creator, Producer, timestamps,
                XMP XML streams, and hidden app data without altering text, fonts, or layout.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  id="browse-pdf-button"
                  disabled={isProcessing}
                  className="px-5 py-2.5 bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-white text-white dark:text-neutral-900 rounded-xl text-sm font-semibold tracking-tight transition-colors shadow-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  <span>{isProcessing ? 'Processing PDF...' : 'Browse PDF'}</span>
                </button>
              </div>

              {/* Feature badges row */}
              <div className="mt-8 pt-6 border-t border-neutral-100 dark:border-neutral-800 flex flex-wrap items-center justify-center gap-6 text-xs text-neutral-500 dark:text-neutral-400">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>100% Client-Side (No Upload)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                  <span>Post-Clean Verification</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-neutral-700 dark:text-neutral-300" />
                  <span>Info Dict, XMP &amp; PieceInfo</span>
                </div>
              </div>
            </div>

            {/* Demo sample PDF trigger */}
            <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3 px-2">
              <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-neutral-400 dark:text-neutral-500" />
                Test with a sample PDF containing hidden metadata:
              </span>
              <button
                type="button"
                id="load-demo-pdf-btn"
                disabled={isProcessing}
                onClick={handleLoadDemoPdf}
                className="px-3 py-1.5 bg-white dark:bg-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
              >
                <span className="w-2 h-2 rounded-full bg-neutral-900 dark:bg-neutral-100" />
                <span>Load Demo Confidential PDF</span>
              </button>
            </div>
          </div>

          {/* 3 Feature Highlights */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xs">
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center mb-3">
                <ShieldCheck className="w-5 h-5 stroke-[2]" />
              </div>
              <h3 className="font-bold text-neutral-900 dark:text-neutral-100 text-sm mb-1">
                Erase Info &amp; XMP Streams
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                Removes Author, Title, Subject, Keywords, Creator, Producer, custom keys, timestamps,
                and embedded Adobe XMP XML packets from your PDF.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xs">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center mb-3">
                <CheckCircle2 className="w-5 h-5 stroke-[2]" />
              </div>
              <h3 className="font-bold text-neutral-900 dark:text-neutral-100 text-sm mb-1">
                Layout &amp; Text Preserved
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                Only non-visual metadata dictionaries and XML packets are purged. All pages, vector
                text, fonts, images, and hyperlinks stay intact.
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
                Confidential contracts, invoices, resumes, and drafts never leave your device.
                Sanitization executes strictly inside local browser memory.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* PDF Metadata Inspection Modal */}
      {showInspectModal && currentPdf && (
        <div
          id="pdf-metadata-modal-backdrop"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/60 dark:bg-black/70 backdrop-blur-xs"
          onClick={() => setShowInspectModal(false)}
        >
          <div
            id="pdf-metadata-modal-content"
            className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden text-neutral-900 dark:text-neutral-100"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/50">
              <div className="flex items-center gap-2.5">
                <div
                  className={`p-1.5 rounded-lg ${
                    originalTagsCount > 0
                      ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                      : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-neutral-900 dark:text-neutral-100 text-base">
                    PDF Metadata Inspection
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate max-w-xs sm:max-w-md">
                    {currentPdf.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowInspectModal(false)}
                className="p-2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-6 text-sm">
              {/* Before vs After Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-800/80 bg-amber-50/40 dark:bg-amber-950/30">
                  <div className="flex items-center gap-2 text-amber-900 dark:text-amber-300 font-semibold text-xs mb-1">
                    <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span>Original State (Detected)</span>
                  </div>
                  <p className="text-xs text-neutral-700 dark:text-neutral-300 font-semibold">
                    {originalTagsCount > 0
                      ? `${originalTagsCount} metadata ${originalTagsCount === 1 ? 'entry' : 'entries'} found`
                      : 'No embedded metadata entries found'}
                  </p>
                  <div className="mt-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                    {currentPdf.analysis.pageCount} pages • PDF v{currentPdf.analysis.pdfVersion}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/40 dark:bg-emerald-950/30">
                  <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-300 font-semibold text-xs mb-1">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Cleaned Output (Verified)</span>
                  </div>
                  <p className="text-xs text-emerald-800 dark:text-emerald-300 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {remainingTagsCount} metadata {remainingTagsCount === 1 ? 'entry' : 'entries'}{' '}
                      remaining
                    </span>
                  </p>
                  <div className="mt-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                    Re-parsed and verified in browser memory
                  </div>
                </div>
              </div>

              {/* All Discovered Tags */}
              <div>
                <h4 className="text-xs font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-2.5">
                  Original Metadata Entries ({originalTagsCount})
                </h4>
                {currentPdf.analysis.tagsFound.length === 0 ? (
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800">
                    No Info Dictionary entries, XMP streams, or PieceInfo blocks were found in this
                    PDF.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {currentPdf.analysis.tagsFound.map((tag, idx) => {
                      const badge = getCategoryMeta(tag.category);
                      return (
                        <div
                          key={`${tag.label}-${idx}`}
                          className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200/80 dark:border-neutral-700/80 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200">
                              {tag.label}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {tag.isAIOrTool && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                                  AI / Tool
                                </span>
                              )}
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                            </div>
                          </div>
                          <p className="text-xs font-mono text-neutral-600 dark:text-neutral-400 break-all leading-relaxed">
                            {tag.value}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Raw XMP Preview */}
              {currentPdf.analysis.rawXmpPreview && (
                <div>
                  <h4 className="text-xs font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <Code2 className="w-3.5 h-3.5" />
                    <span>Original XMP XML Stream (Stripped)</span>
                  </h4>
                  <pre className="p-3.5 rounded-xl bg-neutral-950 text-neutral-200 text-[11px] font-mono overflow-x-auto max-h-56 leading-relaxed border border-neutral-800">
                    {currentPdf.analysis.rawXmpPreview}
                  </pre>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-3.5 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowInspectModal(false)}
                className="px-4 py-2 text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  handleDownload(currentPdf);
                  setShowInspectModal(false);
                }}
                className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-white text-white dark:text-neutral-900 text-xs font-bold rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Clean PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
