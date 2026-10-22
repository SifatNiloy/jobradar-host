import { NextRequest, NextResponse } from "next/server";
import { getStoredProfile, saveStoredProfile } from "@/lib/storage";
import { UserResume } from "@/types/profile";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const fileName = file.name || "resume.pdf";
    const fileSize = file.size;
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let extractedText = "";
    let pageCount = 1;

    const lowerName = fileName.toLowerCase();

    if (lowerName.endsWith(".pdf") || file.type === "application/pdf") {
      try {
        // Dynamic import of PDFParse from pdf-parse
        const pdfModule = await import("pdf-parse");
        if (typeof (pdfModule as any).PDFParse === "function") {
          const parser: any = new (pdfModule as any).PDFParse({ data: buffer });
          if (typeof parser.load === "function") {
            await parser.load();
          }
          const parsed = await parser.getText();
          if (typeof parsed === "string") {
            extractedText = parsed;
          } else if (parsed && typeof parsed.text === "string") {
            extractedText = parsed.text;
          } else if (parsed && Array.isArray(parsed.pages)) {
            extractedText = parsed.pages.map((p: any) => p.text || "").join("\n");
            pageCount = parsed.pages.length;
          }
          if (typeof parser.destroy === "function") {
            await parser.destroy();
          }
        } else if (typeof (pdfModule as any).default === "function") {
          const data = await (pdfModule as any).default(buffer);
          extractedText = data.text || "";
          pageCount = data.numpages || 1;
        } else if (typeof (pdfModule as any) === "function") {
          const data = await (pdfModule as any)(buffer);
          extractedText = data.text || "";
          pageCount = data.numpages || 1;
        } else {
          // Fallback text extraction
          extractedText = buffer.toString("utf8").replace(/[^\x20-\x7E\n\r\t]/g, " ");
        }
      } catch (pdfErr: any) {
        console.warn("PDF parser error, falling back to clean text extraction:", pdfErr?.message);
        // Fallback: extract ASCII / UTF-8 readable text chunks from the buffer
        const rawStr = buffer.toString("binary");
        const matches = rawStr.match(/[\x20-\x7E\r\n\t]{4,}/g) || [];
        extractedText = matches.join(" ").slice(0, 50000);
      }
    } else {
      // Plain text, markdown, or text-based documents
      extractedText = buffer.toString("utf8");
    }

    // Clean up excessive whitespace
    extractedText = extractedText
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]+/g, " ")
      .replace(/\n\s*\n\s*\n+/g, "\n\n")
      .trim();

    if (!extractedText || extractedText.length < 10) {
      extractedText = `Uploaded document: ${fileName} (${Math.round(fileSize / 1024)} KB). Text could not be parsed automatically. Please type or paste your resume highlights here.`;
    }

    const resumeData: UserResume = {
      fileName,
      fileSize,
      uploadedAt: new Date().toISOString(),
      extractedText: extractedText.slice(0, 100000), // Cap at 100k chars for safety
      pageCount
    };

    const currentProfile = await getStoredProfile();
    currentProfile.resume = resumeData;
    await saveStoredProfile(currentProfile);

    return NextResponse.json({
      success: true,
      resume: resumeData,
      message: `Successfully parsed and indexed ${fileName}`
    });
  } catch (error: any) {
    console.error("Resume upload failed:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to process resume file" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { extractedText } = await req.json();
    const currentProfile = await getStoredProfile();

    if (!currentProfile.resume) {
      currentProfile.resume = {
        fileName: "Manual Resume Profile",
        fileSize: extractedText.length,
        uploadedAt: new Date().toISOString(),
        extractedText: extractedText || ""
      };
    } else {
      currentProfile.resume.extractedText = extractedText || "";
    }

    await saveStoredProfile(currentProfile);
    return NextResponse.json({ success: true, resume: currentProfile.resume });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to update resume text" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const currentProfile = await getStoredProfile();
    currentProfile.resume = null;
    await saveStoredProfile(currentProfile);
    return NextResponse.json({ success: true, message: "Resume cleared" });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to clear resume" },
      { status: 500 }
    );
  }
}
