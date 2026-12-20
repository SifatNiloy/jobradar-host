import { NextRequest, NextResponse } from "next/server";
import { transcribeAudioAI } from "@/services/ai/interview";
import { sandboxed } from "@/server/sandbox";

async function POST_handler(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";

    let audioBase64 = "";
    let mimeType = "audio/webm";

    if (contentType.includes("application/json")) {
      const body = await req.json();
      audioBase64 = body.audioBase64 || "";
      mimeType = body.mimeType || "audio/webm";
    } else if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("audio") as Blob | null;
      if (file) {
        mimeType = file.type || "audio/webm";
        const buffer = Buffer.from(await file.arrayBuffer());
        audioBase64 = buffer.toString("base64");
      }
    }

    if (!audioBase64) {
      return NextResponse.json({ error: "No audio data provided" }, { status: 400 });
    }

    // Call Gemini multimodal audio transcription
    const transcript = await transcribeAudioAI(audioBase64, mimeType);

    return NextResponse.json({
      text: transcript || "",
      success: Boolean(transcript),
    });
  } catch (error) {
    console.error("POST /api/interview/transcribe error:", error);
    return NextResponse.json(
      { error: "Audio transcription failed", text: "" },
      { status: 500 }
    );
  }
}

export const POST = sandboxed(POST_handler);
