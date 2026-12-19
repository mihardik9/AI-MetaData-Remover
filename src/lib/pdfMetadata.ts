import {
  PDFDocument,
  PDFName,
  PDFDict,
  PDFRef,
  PDFRawStream,
  PDFString,
  PDFHexString,
  decodePDFRawStream,
  StandardFonts,
  rgb,
} from 'pdf-lib';

export type PdfTagCategory = 'info' | 'date' | 'xmp' | 'custom' | 'piece_info';

export interface PdfMetadataTag {
  category: PdfTagCategory;
  label: string;
  value: string;
  isAIOrTool: boolean;
}

export interface PdfAnalysisResult {
  pageCount: number;
  pdfVersion: string;
  fileSize: number;
  hasInfoDict: boolean;
  hasXmpMetadata: boolean;
  hasPieceInfo: boolean;
  hasDates: boolean;
  hasAIMarkers: boolean;
  detectedTools: string[];
  rawXmpPreview?: string;
  tagsFound: PdfMetadataTag[];
}

export interface PdfCleanOptions {
  stripInfo: boolean;
  stripDates: boolean;
  stripXmp: boolean;
  stripPieceInfo: boolean;
  prefixCleanName: boolean;
}

export interface ProcessedPdf {
  id: string;
  file: File;
  name: string;
  originalSize: number;
  analysis: PdfAnalysisResult;
  cleanedBlob?: Blob;
  cleanedUrl?: string;
  cleanedSize?: number;
  postAnalysis?: PdfAnalysisResult;
  status: 'ready' | 'error';
  errorMessage?: string;
  processingTimeMs: number;
  appliedOptions: PdfCleanOptions;
}

const DATE_KEYS = new Set(['CreationDate', 'ModDate']);
const STANDARD_INFO_KEYS = new Set([
  'Title',
  'Author',
  'Subject',
  'Keywords',
  'Creator',
  'Producer',
  'CreationDate',
  'ModDate',
  'Trapped',
]);

const AI_TOOL_PATTERNS = [
  /chatgpt/i,
  /openai/i,
  /claude/i,
  /anthropic/i,
  /gemini/i,
  /bard/i,
  /copilot/i,
  /midjourney/i,
  /stable\s*diffusion/i,
  /dall[·\-\s]*e/i,
  /firefly/i,
  /jasper/i,
  /perplexity/i,
  /notion\s*ai/i,
  /gamma/i,
  /canva\s*ai/i,
  /c2pa/i,
  /content\s*credentials/i,
];

function isAiRelated(text: string): boolean {
  return AI_TOOL_PATTERNS.some((pattern) => pattern.test(text));
}

function detectPdfVersion(bytes: Uint8Array): string {
  const headerSlice = bytes.subarray(0, 16);
  const header = new TextDecoder('ascii').decode(headerSlice);
  const match = header.match(/%PDF-(\d+\.\d+)/);
  return match ? match[1] : '1.4';
}

function decodePdfValue(raw: unknown): string {
  if (!raw) return '';
  try {
    if (raw instanceof PDFString || raw instanceof PDFHexString) {
      return raw.decodeText().trim();
    }
    const obj = raw as { decodeText?: () => string; asString?: () => string; toString?: () => string };
    if (typeof obj.decodeText === 'function') {
      return obj.decodeText().trim();
    }
    if (typeof obj.asString === 'function') {
      return obj.asString().trim();
    }
    if (typeof obj.toString === 'function') {
      return obj.toString().replace(/^\(|\)$/g, '').trim();
    }
  } catch {
    // Fallback below
  }
  return String(raw).trim();
}

function formatPdfDate(raw: string): string {
  // Format PDF date string like D:20261219120000Z or D:20261219120000+05'30'
  const match = raw.match(
    /^D:(\d{4})(\d{2})(\d{2})(\d{2})?(\d{2})?(\d{2})?([Zz+\-])?(\d{2})?'?(\d{2})?'?/
  );
  if (!match) return raw;
  const [, year, month, day, hour = '00', min = '00', sec = '00', tz = '', tzH = '', tzM = ''] =
    match;
  const iso = `${year}-${month}-${day} ${hour}:${min}:${sec}`;
  if (tz === 'Z' || tz === 'z') return `${iso} UTC`;
  if (tz && tzH) return `${iso} (${tz}${tzH}:${tzM || '00'})`;
  return iso;
}

function extractStreamText(stream: PDFRawStream): string {
  try {
    const decoded = decodePDFRawStream(stream).decode();
    return new TextDecoder('utf-8', { fatal: false }).decode(decoded);
  } catch {
    try {
      return new TextDecoder('utf-8', { fatal: false }).decode(stream.getContents());
    } catch {
      return '';
    }
  }
}

function extractXmpTags(xml: string): { label: string; value: string }[] {
  const results: { label: string; value: string }[] = [];
  const seen = new Set<string>();

  const interestingElements = [
    { key: 'dc:title', label: 'XMP Title' },
    { key: 'dc:creator', label: 'XMP Creator / Author' },
    { key: 'dc:description', label: 'XMP Description' },
    { key: 'dc:subject', label: 'XMP Keywords / Subject' },
    { key: 'dc:rights', label: 'XMP Copyright / Rights' },
    { key: 'xmp:CreatorTool', label: 'XMP Creator Tool' },
    { key: 'xmp:CreateDate', label: 'XMP Create Date' },
    { key: 'xmp:ModifyDate', label: 'XMP Modify Date' },
    { key: 'xmp:MetadataDate', label: 'XMP Metadata Date' },
    { key: 'pdf:Producer', label: 'XMP PDF Producer' },
    { key: 'pdf:Keywords', label: 'XMP PDF Keywords' },
    { key: 'pdfaid:part', label: 'XMP PDF/A Part' },
    { key: 'xmpMM:DocumentID', label: 'XMP Document ID' },
    { key: 'xmpMM:InstanceID', label: 'XMP Instance ID' },
    { key: 'photoshop:AuthorsPosition', label: 'XMP Author Position' },
    { key: 'photoshop:Credit', label: 'XMP Credit' },
  ];

  for (const { key, label } of interestingElements) {
    // Check element form: <dc:creator>...<rdf:li>Value</rdf:li>...</dc:creator> or <xmp:CreatorTool>Value</xmp:CreatorTool>
    const elemRegex = new RegExp(`<${key}[^>]*>([\\s\\S]*?)</${key}>`, 'i');
    const elemMatch = xml.match(elemRegex);
    if (elemMatch) {
      const inner = elemMatch[1];
      const liMatches = Array.from(inner.matchAll(/<rdf:li[^>]*>([\s\S]*?)<\/rdf:li>/gi)).map(
        (m) => m[1].replace(/<[^>]+>/g, '').trim()
      );
      const val = (liMatches.length > 0 ? liMatches.join(', ') : inner.replace(/<[^>]+>/g, '')).trim();
      if (val && !seen.has(`${label}:${val}`)) {
        seen.add(`${label}:${val}`);
        results.push({ label, value: val });
        continue;
      }
    }

    // Check attribute form: xmp:CreatorTool="Adobe InDesign"
    const attrRegex = new RegExp(`${key}\\s*=\\s*["']([^"']+)["']`, 'i');
    const attrMatch = xml.match(attrRegex);
    if (attrMatch && attrMatch[1].trim()) {
      const val = attrMatch[1].trim();
      if (!seen.has(`${label}:${val}`)) {
        seen.add(`${label}:${val}`);
        results.push({ label, value: val });
      }
    }
  }

  return results;
}

export function analyzeLoadedPdf(
  pdfDoc: PDFDocument,
  bytes: Uint8Array
): PdfAnalysisResult {
  const tagsFound: PdfMetadataTag[] = [];
  const detectedToolsSet = new Set<string>();
  let hasInfoDict = false;
  let hasDates = false;
  let hasXmpMetadata = false;
  let hasPieceInfo = false;
  let rawXmpPreview: string | undefined;

  const pdfVersion = detectPdfVersion(bytes);
  const pageCount = pdfDoc.getPageCount();

  // 1. Inspect Trailer Info Dictionary (captures standard + custom keys)
  const infoEntry = pdfDoc.context.trailerInfo.Info;
  if (infoEntry) {
    const infoDict = pdfDoc.context.lookupMaybe(infoEntry, PDFDict);
    if (infoDict) {
      const entries = infoDict.entries();
      for (const [keyObj, valRef] of entries) {
        const keyName = keyObj.decodeText();
        const resolved = pdfDoc.context.lookup(valRef);
        const rawValue = decodePdfValue(resolved);
        if (!rawValue) continue;

        hasInfoDict = true;
        const isDate = DATE_KEYS.has(keyName);
        if (isDate) hasDates = true;

        const isStandard = STANDARD_INFO_KEYS.has(keyName);
        const displayValue = isDate ? formatPdfDate(rawValue) : rawValue;
        const aiFlag = isAiRelated(`${keyName} ${rawValue}`);

        if (keyName === 'Creator' || keyName === 'Producer' || aiFlag) {
          detectedToolsSet.add(displayValue);
        }

        tagsFound.push({
          category: isDate ? 'date' : isStandard ? 'info' : 'custom',
          label: keyName === 'ModDate' ? 'Modified Date' : keyName === 'CreationDate' ? 'Creation Date' : keyName,
          value: displayValue,
          isAIOrTool: aiFlag,
        });
      }
    }
  }

  // 2. Inspect Catalog XMP Metadata Stream
  const metadataRef = pdfDoc.catalog.get(PDFName.of('Metadata'));
  if (metadataRef) {
    hasXmpMetadata = true;
    const lookedUpStream = pdfDoc.context.lookup(metadataRef);
    const rawStream = lookedUpStream instanceof PDFRawStream ? lookedUpStream : undefined;
    if (rawStream) {
      const xmlText = extractStreamText(rawStream).trim();
      if (xmlText) {
        rawXmpPreview = xmlText.slice(0, 4000);
        const xmpTags = extractXmpTags(xmlText);
        if (xmpTags.length > 0) {
          for (const xt of xmpTags) {
            const aiFlag = isAiRelated(`${xt.label} ${xt.value}`);
            if (xt.label.includes('Tool') || xt.label.includes('Producer') || aiFlag) {
              detectedToolsSet.add(xt.value);
            }
            tagsFound.push({
              category: 'xmp',
              label: xt.label,
              value: xt.value,
              isAIOrTool: aiFlag,
            });
          }
        } else {
          tagsFound.push({
            category: 'xmp',
            label: 'XMP Metadata Stream',
            value: `${xmlText.length} bytes of embedded XML metadata`,
            isAIOrTool: isAiRelated(xmlText),
          });
        }
      } else {
        tagsFound.push({
          category: 'xmp',
          label: 'XMP Metadata Stream',
          value: 'Embedded XML metadata stream detected',
          isAIOrTool: false,
        });
      }
    } else {
      tagsFound.push({
        category: 'xmp',
        label: 'XMP Metadata Stream',
        value: 'Embedded catalog metadata object detected',
        isAIOrTool: false,
      });
    }
  }

  // 3. Check page-level XMP Metadata streams & PieceInfo (document + pages)
  let pageXmpCount = 0;
  let pieceInfoLocations: string[] = [];

  if (pdfDoc.catalog.has(PDFName.of('PieceInfo'))) {
    hasPieceInfo = true;
    pieceInfoLocations.push('Document Catalog');
  }

  const pages = pdfDoc.getPages();
  pages.forEach((page, idx) => {
    if (page.node.has(PDFName.of('Metadata'))) {
      hasXmpMetadata = true;
      pageXmpCount++;
    }
    if (page.node.has(PDFName.of('PieceInfo'))) {
      hasPieceInfo = true;
      pieceInfoLocations.push(`Page ${idx + 1}`);
    }
  });

  if (pageXmpCount > 0) {
    tagsFound.push({
      category: 'xmp',
      label: 'Page-Level Metadata Streams',
      value: `${pageXmpCount} page${pageXmpCount > 1 ? 's' : ''} contain embedded XMP metadata`,
      isAIOrTool: false,
    });
  }

  if (hasPieceInfo) {
    tagsFound.push({
      category: 'piece_info',
      label: 'Application PieceInfo',
      value: `Private app data in ${pieceInfoLocations.slice(0, 4).join(', ')}${
        pieceInfoLocations.length > 4 ? ` (+${pieceInfoLocations.length - 4} more)` : ''
      }`,
      isAIOrTool: false,
    });
  }

  const hasAIMarkers = tagsFound.some((t) => t.isAIOrTool);

  return {
    pageCount,
    pdfVersion,
    fileSize: bytes.byteLength,
    hasInfoDict,
    hasXmpMetadata,
    hasPieceInfo,
    hasDates,
    hasAIMarkers,
    detectedTools: Array.from(detectedToolsSet).slice(0, 5),
    rawXmpPreview,
    tagsFound,
  };
}

export async function sanitizePdfFile(
  file: File,
  options: PdfCleanOptions
): Promise<ProcessedPdf> {
  const id = `pdf_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`;
  const startTime = performance.now();

  const arrayBuffer = await file.arrayBuffer();
  const originalBytes = new Uint8Array(arrayBuffer);

  // Quick magic-bytes sanity check
  const headerCheck = new TextDecoder('ascii').decode(originalBytes.subarray(0, 1024));
  if (!headerCheck.includes('%PDF-')) {
    return {
      id,
      file,
      name: file.name,
      originalSize: file.size,
      analysis: {
        pageCount: 0,
        pdfVersion: '—',
        fileSize: file.size,
        hasInfoDict: false,
        hasXmpMetadata: false,
        hasPieceInfo: false,
        hasDates: false,
        hasAIMarkers: false,
        detectedTools: [],
        tagsFound: [],
      },
      status: 'error',
      errorMessage: 'This file does not appear to be a valid PDF document.',
      processingTimeMs: Math.round(performance.now() - startTime),
      appliedOptions: options,
    };
  }

  let pdfDoc: PDFDocument;
  try {
    pdfDoc = await PDFDocument.load(originalBytes, {
      updateMetadata: false,
      ignoreEncryption: false,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    const isEncrypted = /encrypt|password/i.test(message);
    return {
      id,
      file,
      name: file.name,
      originalSize: file.size,
      analysis: {
        pageCount: 0,
        pdfVersion: detectPdfVersion(originalBytes),
        fileSize: file.size,
        hasInfoDict: false,
        hasXmpMetadata: false,
        hasPieceInfo: false,
        hasDates: false,
        hasAIMarkers: false,
        detectedTools: [],
        tagsFound: [],
      },
      status: 'error',
      errorMessage: isEncrypted
        ? 'This PDF is password-protected or encrypted. Please unlock it first before removing metadata.'
        : 'Unable to parse this PDF file. It may be corrupted or use an unsupported structure.',
      processingTimeMs: Math.round(performance.now() - startTime),
      appliedOptions: options,
    };
  }

  const analysis = analyzeLoadedPdf(pdfDoc, originalBytes);

  // 1. Clean Trailer Info Dictionary
  const infoEntry = pdfDoc.context.trailerInfo.Info;
  if (infoEntry) {
    const infoDict = pdfDoc.context.lookupMaybe(infoEntry, PDFDict);
    if (infoDict) {
      if (options.stripInfo && options.stripDates) {
        for (const [key] of infoDict.entries()) {
          infoDict.delete(key);
        }
        delete pdfDoc.context.trailerInfo.Info;
        if (infoEntry instanceof PDFRef) {
          pdfDoc.context.delete(infoEntry);
        }
      } else if (options.stripInfo) {
        for (const [key] of infoDict.entries()) {
          if (!DATE_KEYS.has(key.decodeText())) {
            infoDict.delete(key);
          }
        }
        if (infoDict.entries().length === 0) {
          delete pdfDoc.context.trailerInfo.Info;
          if (infoEntry instanceof PDFRef) {
            pdfDoc.context.delete(infoEntry);
          }
        }
      } else if (options.stripDates) {
        infoDict.delete(PDFName.of('CreationDate'));
        infoDict.delete(PDFName.of('ModDate'));
        if (infoDict.entries().length === 0) {
          delete pdfDoc.context.trailerInfo.Info;
          if (infoEntry instanceof PDFRef) {
            pdfDoc.context.delete(infoEntry);
          }
        }
      }
    } else if (options.stripInfo && options.stripDates) {
      delete pdfDoc.context.trailerInfo.Info;
    }
  }

  // 2. Clean XMP Metadata streams (Catalog + every Page)
  if (options.stripXmp) {
    const catalogMeta = pdfDoc.catalog.get(PDFName.of('Metadata'));
    if (catalogMeta) {
      pdfDoc.catalog.delete(PDFName.of('Metadata'));
      if (catalogMeta instanceof PDFRef) {
        pdfDoc.context.delete(catalogMeta);
      }
    }

    for (const page of pdfDoc.getPages()) {
      const pageMeta = page.node.get(PDFName.of('Metadata'));
      if (pageMeta) {
        page.node.delete(PDFName.of('Metadata'));
        if (pageMeta instanceof PDFRef) {
          pdfDoc.context.delete(pageMeta);
        }
      }
    }
  }

  // 3. Clean Application PieceInfo (Illustrator, InDesign, Photoshop, Acrobat private blocks)
  if (options.stripPieceInfo) {
    const catalogPieceInfo = pdfDoc.catalog.get(PDFName.of('PieceInfo'));
    if (catalogPieceInfo) {
      pdfDoc.catalog.delete(PDFName.of('PieceInfo'));
      if (catalogPieceInfo instanceof PDFRef) {
        pdfDoc.context.delete(catalogPieceInfo);
      }
    }

    for (const page of pdfDoc.getPages()) {
      const pagePieceInfo = page.node.get(PDFName.of('PieceInfo'));
      if (pagePieceInfo) {
        page.node.delete(PDFName.of('PieceInfo'));
        if (pagePieceInfo instanceof PDFRef) {
          pdfDoc.context.delete(pagePieceInfo);
        }
      }
    }
  }

  // Save cleaned PDF without regenerating field appearances or writing new metadata
  const cleanedBytes = await pdfDoc.save({
    updateFieldAppearances: false,
  });

  // Post-verification pass: re-open cleaned bytes to verify what actually remains
  let postAnalysis: PdfAnalysisResult | undefined;
  try {
    const verifyDoc = await PDFDocument.load(cleanedBytes, {
      updateMetadata: false,
      ignoreEncryption: true,
    });
    postAnalysis = analyzeLoadedPdf(verifyDoc, cleanedBytes);
  } catch {
    // Skip if verification parse fails unexpectedly
  }

  const cleanedBlob = new Blob([new Uint8Array(cleanedBytes)], { type: 'application/pdf' });
  const cleanedUrl = URL.createObjectURL(cleanedBlob);

  return {
    id,
    file,
    name: file.name,
    originalSize: file.size,
    analysis,
    cleanedBlob,
    cleanedUrl,
    cleanedSize: cleanedBlob.size,
    postAnalysis,
    status: 'ready',
    processingTimeMs: Math.round(performance.now() - startTime),
    appliedOptions: options,
  };
}

export async function createDemoPdfFile(): Promise<File> {
  const doc = await PDFDocument.create({ updateMetadata: false });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);

  const page = doc.addPage([612, 792]);
  page.drawText('Sample Confidential Report', {
    x: 60,
    y: 710,
    size: 24,
    font: boldFont,
    color: rgb(0.1, 0.1, 0.12),
  });
  page.drawText('This demo PDF contains embedded Document Info and XMP metadata', {
    x: 60,
    y: 676,
    size: 12,
    font,
    color: rgb(0.35, 0.35, 0.4),
  });
  page.drawText('so you can verify AIremover strips every hidden tag client-side.', {
    x: 60,
    y: 658,
    size: 12,
    font,
    color: rgb(0.35, 0.35, 0.4),
  });

  page.drawRectangle({
    x: 60,
    y: 520,
    width: 492,
    height: 108,
    color: rgb(0.95, 0.96, 0.97),
    borderColor: rgb(0.82, 0.84, 0.87),
    borderWidth: 1,
  });

  page.drawText('Embedded Metadata Included in This Original Demo File:', {
    x: 78,
    y: 600,
    size: 11,
    font: boldFont,
    color: rgb(0.15, 0.15, 0.18),
  });
  const lines = [
    '• Author: Jordan Mercer (jordan.mercer@example.com)',
    '• Creator: Microsoft Word for Mac / ChatGPT Export Assistant',
    '• Producer: macOS Quartz PDFContext (Acrobat Distiller 24.0)',
    '• Keywords: confidential, internal-draft, ai-assisted, q4-roadmap',
    '• XMP XML Stream: dc:creator, xmp:CreatorTool, pdf:Producer, DocumentID',
  ];
  lines.forEach((line, idx) => {
    page.drawText(line, {
      x: 78,
      y: 580 - idx * 14,
      size: 10,
      font,
      color: rgb(0.28, 0.3, 0.34),
    });
  });

  // Set rich Info Dictionary metadata
  doc.setTitle('Q4 Strategy Draft - Confidential');
  doc.setAuthor('Jordan Mercer (jordan.mercer@example.com)');
  doc.setSubject('Internal Roadmap & AI-Assisted Planning Notes');
  doc.setKeywords(['confidential', 'internal-draft', 'ai-assisted', 'q4-roadmap']);
  doc.setCreator('Microsoft Word for Mac / ChatGPT Export Assistant');
  doc.setProducer('macOS Quartz PDFContext');
  doc.setCreationDate(new Date('2026-11-14T09:30:00Z'));
  doc.setModificationDate(new Date('2026-12-01T16:45:00Z'));

  // Add a custom Info key
  const infoEntry = doc.context.trailerInfo.Info;
  if (infoEntry) {
    const infoDict = doc.context.lookupMaybe(infoEntry, PDFDict);
    infoDict?.set(PDFName.of('Company'), PDFString.of('Northstar Labs Internal'));
  }

  // Embed a realistic XMP metadata stream in the Catalog
  const xmpXml = `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about=""
      xmlns:dc="http://purl.org/dc/elements/1.1/"
      xmlns:xmp="http://ns.adobe.com/xap/1.0/"
      xmlns:pdf="http://ns.adobe.com/pdf/1.3/"
      xmlns:xmpMM="http://ns.adobe.com/xap/1.0/mm/">
      <dc:title><rdf:Alt><rdf:li xml:lang="x-default">Q4 Strategy Draft - Confidential</rdf:li></rdf:Alt></dc:title>
      <dc:creator><rdf:Seq><rdf:li>Jordan Mercer</rdf:li></rdf:Seq></dc:creator>
      <dc:description><rdf:Alt><rdf:li xml:lang="x-default">Internal draft assisted by ChatGPT</rdf:li></rdf:Alt></dc:description>
      <xmp:CreatorTool>ChatGPT PDF Export Plugin v2.1</xmp:CreatorTool>
      <pdf:Producer>macOS Quartz PDFContext</pdf:Producer>
      <pdf:Keywords>confidential, ai-assisted, draft</pdf:Keywords>
      <xmpMM:DocumentID>uuid:demo-8a1f2c90-44d3-4b11-9e2a-airemover</xmpMM:DocumentID>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;

  const xmpStream = doc.context.stream(xmpXml, {
    Type: 'Metadata',
    Subtype: 'XML',
  });
  const xmpRef = doc.context.register(xmpStream);
  doc.catalog.set(PDFName.of('Metadata'), xmpRef);

  const pdfBytes = await doc.save({ updateFieldAppearances: false });
  return new File([new Uint8Array(pdfBytes)], 'sample_confidential_report.pdf', {
    type: 'application/pdf',
  });
}
