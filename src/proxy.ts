import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Public demo guard. With DEMO_MODE=1 the site is read-only: every API call that is not a plain
 * read is rejected, which covers saving, uploads, scans, and every AI/LLM endpoint (all POST/PUT/DELETE).
 * Without DEMO_MODE this does nothing.
 */
export function proxy(request: NextRequest) {
  if (process.env.DEMO_MODE !== "1") return NextResponse.next();
  if (request.method === "GET" || request.method === "HEAD") return NextResponse.next();
  return NextResponse.json(
    { error: "This is a read-only demo with sample data. Saving, uploads and AI features are disabled." },
    { status: 403 },
  );
}

export const config = {
  matcher: "/api/:path*",
};
