import { extractText } from "unpdf";
import { generateWithGeminiMultimodal, isGeminiAvailable } from "@/services/ai/gemini";

export interface ParsedPDFResult {
  text: string;
  pageCount: number;
  method: "unpdf" | "canva_tagged" | "gemini_multimodal" | "plain_text";
}

/**
 * Checks if a string contains raw PDF syntax instead of human-readable text.
 * Prevents raw PDF binary dictionaries from polluting the transcript.
 */
export function isRawPdfJunk(text: string): boolean {
  if (!text) return true;
  const junkSignatures = [
    /^\s*%PDF-1\./,
    /\d+\s+0\s+obj/,
    /\/Type\s*\/(?:Catalog|Pages|Annot|Outlines|StructTreeRoot|XObject)/,
    /\/Subtype\s*\/Link/,
    /\/MediaBox\s*\[/,
    /\/Length\s+\d+/,
    /endobj/,
    /endstream/,
    /FlateDecode/,
    /startxref/,
    /trailer\s*<<\s*\/Size/,
  ];

  let matchCount = 0;
  for (const sig of junkSignatures) {
    if (sig.test(text)) {
      matchCount++;
      if (matchCount >= 2) return true;
    }
  }

  // Also check proportion of PDF keywords in the text
  const pdfKeywords = ["/Type", "/Subtype", "/Annots", "/Contents", "/MediaBox", "/Parent", "/Resources", "endobj", "endstream"];
  let keywordHits = 0;
  for (const kw of pdfKeywords) {
    if (text.includes(kw)) keywordHits++;
  }
  return keywordHits >= 3;
}

/**
 * Extracts human-readable text from Canva and tagged PDF structure elements (/E, /T, /Alt, /Title).
 * Canva PDFs encode text in accessibility structure elements when using custom fonts.
 */
export function extractCanvaTaggedText(pdfRawString: string): string {
  if (!pdfRawString) return "";
  const extractedLines: string[] = [];

  // Match /E (...) or /T (...) or /Alt (...) or /Title (...)
  const tagRegex = /\/(?:E|T|Alt|Title)\s*(?:\(((?:[^()\\]|\\.)*)\)|<([0-9A-Fa-f]+)>)/g;
  let match;
  const seen = new Set<string>();

  while ((match = tagRegex.exec(pdfRawString)) !== null) {
    let text = match[1];
    if (text) {
      text = text
        .replace(/\\([()\\])/g, "$1")
        .replace(/\\n/g, "\n")
        .replace(/\\r/g, "\r")
        .replace(/\\t/g, "\t")
        .trim();
    } else if (match[2]) {
      const hex = match[2];
      try {
        const decoded = Buffer.from(hex, "hex").toString("utf8").trim();
        // Discard binary gibberish from hex strings
        if (/^[\x20-\x7E\r\n\t]+$/.test(decoded)) {
          text = decoded;
        }
      } catch {
        // ignore malformed hex
      }
    }

    if (text && text.length > 1 && !isRawPdfJunk(text)) {
      if (!seen.has(text)) {
        seen.add(text);
        extractedLines.push(text);
      }
    }
  }

  return cleanPdfText(extractedLines.join("\n"));
}

/**
 * Normalizes and cleans extracted PDF text:
 * - Removes non-printable control characters
 * - Unifies line endings
 * - Collapses redundant whitespace
 */
export function cleanPdfText(text: string): string {
  if (!text) return "";
  return text
    .replace(/\0/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
}

/**
 * Production-ready PDF text extractor for Node.js / Next.js server runtime.
 * Implements a 3-tier cascade:
 *  1. unpdf (Mozilla PDF.js engine - fast, zero worker threads)
 *  2. Canva & Tagged PDF AST element extractor (/E, /T tags)
 *  3. Gemini Document AI (reads scanned images & graphic PDFs)
 */
export async function parsePdfBuffer(
  buffer: Buffer | ArrayBuffer | Uint8Array,
  fileName: string = "resume.pdf"
): Promise<ParsedPDFResult> {
  let uint8: Uint8Array;
  let rawBinaryString = "";

  if (Buffer.isBuffer(buffer)) {
    uint8 = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    rawBinaryString = buffer.toString("binary");
  } else if (buffer instanceof Uint8Array) {
    uint8 = buffer;
    rawBinaryString = Buffer.from(buffer.buffer, buffer.byteOffset, buffer.byteLength).toString("binary");
  } else if (buffer instanceof ArrayBuffer) {
    uint8 = new Uint8Array(buffer);
    rawBinaryString = Buffer.from(buffer).toString("binary");
  } else {
    uint8 = new Uint8Array(buffer);
  }

  // --- TIER 1: unpdf (Standard Text Layer) ---
  try {
    const unpdfResult = await extractText(uint8, { mergePages: true });
    const cleaned = cleanPdfText(unpdfResult.text);

    if (cleaned && cleaned.length >= 40 && !isRawPdfJunk(cleaned)) {
      return {
        text: cleaned,
        pageCount: unpdfResult.totalPages || 1,
        method: "unpdf",
      };
    }
  } catch (err) {
    console.warn(`[PDF Parser] unpdf extraction warning for ${fileName}:`, err instanceof Error ? err.message : err);
  }

  // --- TIER 2: Canva & Tagged Structure Elements ---
  if (rawBinaryString) {
    const taggedText = extractCanvaTaggedText(rawBinaryString);
    if (taggedText && taggedText.length >= 50 && !isRawPdfJunk(taggedText)) {
      return {
        text: taggedText,
        pageCount: 1,
        method: "canva_tagged",
      };
    }
  }

  // --- TIER 3: Gemini Multimodal Document Vision (For Scanned / Image PDFs) ---
  if (isGeminiAvailable()) {
    try {
      console.log(`[PDF Parser] Invoking Gemini Multimodal Document Vision for ${fileName}...`);
      const base64Data = Buffer.from(uint8.buffer, uint8.byteOffset, uint8.byteLength).toString("base64");

      const prompt = `Please accurately extract and transcribe all readable text, sections, bullet points, headers, contact info, skills, education, and experience from this resume document.
Output clean, readable plain text retaining the logical structure. Do not output conversational filler.`;

      const aiText = await generateWithGeminiMultimodal([
        {
          inlineData: {
            mimeType: "application/pdf",
            data: base64Data,
          },
        },
        {
          text: prompt,
        },
      ]);

      const cleanedAiText = cleanPdfText(aiText || "");
      if (cleanedAiText && cleanedAiText.length >= 30 && !isRawPdfJunk(cleanedAiText)) {
        return {
          text: cleanedAiText,
          pageCount: 1,
          method: "gemini_multimodal",
        };
      }
    } catch (geminiErr) {
      console.warn(`[PDF Parser] Gemini Multimodal failed for ${fileName}:`, geminiErr);
    }
  }

  // --- SAFE FALLBACK ---
  // If the document is purely graphics/empty and OCR couldn't run, return clean descriptive text
  // NEVER leak raw PDF stream bytes into the transcript!
  return {
    text: `Resume document: ${fileName} (${Math.round(uint8.byteLength / 1024)} KB). The text layer could not be parsed automatically. Please verify this PDF has selectable text, or paste your resume details directly into the transcript editor below.`,
    pageCount: 1,
    method: "plain_text",
  };
}
