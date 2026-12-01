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

/** Heading of the block listing the real addresses behind clickable words in the document. */
export const LINKS_HEADING = "HYPERLINKS EMBEDDED IN THIS DOCUMENT";

interface EmbeddedLink {
  url: string;
  /** The clickable text. */
  anchor: string;
  /** The whole line the link sits on, to tell which project or role it belongs to. */
  line: string;
}

/**
 * A PDF stores "LinkedIn" as visible text and the address as an annotation on top of it, so plain
 * text extraction loses every address. This reads the annotations and the text underneath them.
 */
async function pdfLinks(data: Uint8Array): Promise<EmbeddedLink[]> {
  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(data);
  const found: EmbeddedLink[] = [];
  for (let n = 1; n <= Math.min(pdf.numPages, 15); n++) {
    const page = await pdf.getPage(n);
    const [annotations, content] = await Promise.all([page.getAnnotations(), page.getTextContent()]);
    const items = (content.items as { str?: string; width?: number; transform?: number[] }[])
      .filter((i) => i.str?.trim() && i.transform)
      .map((i) => ({ text: i.str!, x: i.transform![4], y: i.transform![5], w: i.width || 0 }));
    for (const a of annotations as { subtype?: string; url?: string; unsafeUrl?: string; rect?: number[] }[]) {
      const url = a.url || a.unsafeUrl;
      if (a.subtype !== "Link" || !url || !a.rect) continue;
      const [x1, y1, x2, y2] = a.rect;
      const onLine = items.filter((i) => i.y >= y1 - 3 && i.y <= y2 + 1).sort((p, q) => p.x - q.x);
      const under = onLine.filter((i) => i.x + i.w / 2 >= x1 - 2 && i.x + i.w / 2 <= x2 + 2);
      found.push({
        url,
        anchor: under.map((i) => i.text).join("").trim(),
        line: onLine.map((i) => i.text).join(" ").replace(/\s+/g, " ").trim(),
      });
    }
  }
  return found;
}

function docxLinks(html: string): EmbeddedLink[] {
  const strip = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  const found: EmbeddedLink[] = [];
  for (const block of html.split(/<\/(?:p|li|h\d)>/)) {
    for (const m of block.matchAll(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)) {
      found.push({ url: m[1].replace(/&amp;/g, "&"), anchor: strip(m[2]), line: strip(block) });
    }
  }
  return found;
}

/** Puts the link list in front of the text so it survives any length limit applied to prompts. */
function withLinks(text: string, links: EmbeddedLink[]): string {
  const web = links.filter((l, i) => /^https?:/i.test(l.url) && links.findIndex((x) => x.url === l.url) === i);
  if (!web.length) return text;
  const rows = web.slice(0, 40).map((l) => `- "${l.anchor || "link"}" (on the line "${l.line.slice(0, 160)}") -> ${l.url}`);
  return `${LINKS_HEADING}:\n${rows.join("\n")}\n\n${text}`;
}

/** Extracts readable text and embedded links from an uploaded resume (PDF, DOCX, TXT or Markdown). */
export async function extractResumeText(file: File): Promise<{ text: string; pages?: number; links: number }> {
  const name = (file.name || "").toLowerCase();
  if (file.size > MAX_UPLOAD_BYTES) throw new Error(`${file.name} is larger than 8 MB`);
  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);

  if (name.endsWith(".pdf") || file.type === "application/pdf") {
    // PDF.js may take ownership of the array it is given, so each reader gets its own copy.
    let links: EmbeddedLink[] = [];
    try {
      links = await pdfLinks(new Uint8Array(bytes.slice(0)));
    } catch (error) {
      console.warn(`[resume] could not read links from ${file.name}`, error);
    }
    const parsed = await parsePdfBuffer(Buffer.from(bytes.slice(0)), file.name);
    return { text: withLinks(cleanText(parsed.text), links), pages: parsed.pageCount, links: links.length };
  }

  if (name.endsWith(".docx") || file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
    const mammoth = await import("mammoth");
    const [raw, html] = await Promise.all([mammoth.extractRawText({ buffer }), mammoth.convertToHtml({ buffer })]);
    const links = docxLinks(html.value);
    return { text: withLinks(cleanText(raw.value), links), links: links.length };
  }

  if (name.endsWith(".doc")) {
    throw new Error(`${file.name}: old .doc files are not supported. Save it as .docx or PDF and upload again.`);
  }

  return { text: cleanText(buffer.toString("utf8")), links: 0 };
}
