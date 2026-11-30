import { parsePdfBuffer } from "@/lib/pdf-parser";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const ACCEPTED_EXTENSIONS = [".pdf", ".docx", ".txt", ".md"];

function cleanText(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
}

/** Extracts readable text from an uploaded resume (PDF, DOCX, TXT or Markdown). */
export async function extractResumeText(file: File): Promise<{ text: string; pages?: number }> {
  const name = (file.name || "").toLowerCase();
  if (file.size > MAX_UPLOAD_BYTES) throw new Error(`${file.name} is larger than 8 MB`);
  const buffer = Buffer.from(await file.arrayBuffer());

  if (name.endsWith(".pdf") || file.type === "application/pdf") {
    const parsed = await parsePdfBuffer(buffer, file.name);
    return { text: cleanText(parsed.text), pages: parsed.pageCount };
  }

  if (name.endsWith(".docx") || file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    return { text: cleanText(result.value) };
  }

  if (name.endsWith(".doc")) {
    throw new Error(`${file.name}: old .doc files are not supported. Save it as .docx or PDF and upload again.`);
  }

  return { text: cleanText(buffer.toString("utf8")) };
}
