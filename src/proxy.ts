import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Public demo guard (only active with DEMO_MODE=1).
 *
 * - Without DEMO_SANDBOX=1 the site is read-only: every non-GET API call is rejected.
 * - With DEMO_SANDBOX=1 each visitor gets a private sandbox (cookie `jr_sid`): they may save, upload and
 *   test everything on their own copy of the sample data. Endpoints that call other websites or paid
 *   services on the server's behalf are always blocked, and writes are rate limited per visitor.
 */

const SANDBOX = process.env.DEMO_SANDBOX === "1";
const COOKIE = "jr_sid";
const HEADER = "x-jr-sid";
const SID_PATTERN = /^[a-f0-9]{32}$/;

const MAX_BODY_BYTES = 6 * 1024 * 1024; // resume uploads
const WRITES_PER_MINUTE = 60;

/** Live crawlers of job sites: heavy, shared state, and they would send many requests from this server. */
const BLOCKED_IN_DEMO = [/^\/api\/jobs\/discover$/, /^\/api\/direct-jobs\/scan$/, /^\/api\/bd-govt-jobs\/scan$/];

/** Endpoints that spend the Gemini quota (or the speech service). Limited per visitor, per IP and per day. */
const AI_ENDPOINTS = [
  /^\/api\/chat$/,
  /^\/api\/analyzer\//,
  /^\/api\/interview(\/|$)/,
  /^\/api\/resume\/(analyze|assist|generate|career\/import|documents\/import)$/,
  /^\/api\/profile\/resume$/,
];
const AI_PER_VISITOR_HOUR = Number(process.env.DEMO_AI_PER_VISITOR_HOUR || 60);
const AI_PER_IP_HOUR = Number(process.env.DEMO_AI_PER_IP_HOUR || 150);
const AI_PER_DAY = Number(process.env.DEMO_AI_PER_DAY || 2000);

const writes = new Map<string, { windowStart: number; count: number }>();

function tooManyWrites(sid: string): boolean {
  const now = Date.now();
  const entry = writes.get(sid);
  if (!entry || now - entry.windowStart > 60_000) {
    if (writes.size > 5000) writes.clear();
    writes.set(sid, { windowStart: now, count: 1 });
    return false;
  }
  entry.count += 1;
  return entry.count > WRITES_PER_MINUTE;
}

const aiBuckets = new Map<string, { windowStart: number; count: number }>();
let aiDay = { day: "", count: 0 };

function hit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const e = aiBuckets.get(key);
  if (!e || now - e.windowStart > windowMs) {
    if (aiBuckets.size > 10000) aiBuckets.clear();
    aiBuckets.set(key, { windowStart: now, count: 1 });
    return false;
  }
  e.count += 1;
  return e.count > limit;
}

/** Returns a message when this AI call must be refused, otherwise null. */
function aiLimit(sid: string, ip: string): string | null {
  const today = new Date().toISOString().slice(0, 10);
  if (aiDay.day !== today) aiDay = { day: today, count: 0 };
  if (aiDay.count >= AI_PER_DAY) {
    return "The demo's daily AI budget is used up. Please try again tomorrow. Everything that doesn't need AI still works.";
  }
  if (hit(`v:${sid}`, AI_PER_VISITOR_HOUR, 3600_000) || hit(`i:${ip}`, AI_PER_IP_HOUR, 3600_000)) {
    return "You have reached the hourly AI limit for this demo. Please try again in a while.";
  }
  aiDay.count += 1;
  return null;
}

function deny(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export function proxy(request: NextRequest) {
  if (process.env.DEMO_MODE !== "1") return NextResponse.next();

  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");
  const isRead = request.method === "GET" || request.method === "HEAD";

  if (!SANDBOX) {
    if (isApi && !isRead) {
      return deny("This is a read-only demo with sample data. Saving, uploads and AI features are disabled.", 403);
    }
    return NextResponse.next();
  }

  // Sandbox mode: identify the visitor. Never trust a client-supplied header; only the validated cookie counts.
  const existing = request.cookies.get(COOKIE)?.value;
  const sid = existing && SID_PATTERN.test(existing) ? existing : crypto.randomUUID().replace(/-/g, "");

  if (isApi) {
    if (BLOCKED_IN_DEMO.some((re) => re.test(pathname))) {
      return deny("Live job-site scanning is turned off in the public demo. The sample listings were scanned earlier.", 403);
    }
    if (AI_ENDPOINTS.some((re) => re.test(pathname)) && !isRead) {
      const ip = (request.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
      const blocked = aiLimit(sid, ip);
      if (blocked) return deny(blocked, 429);
    }
    if (!isRead) {
      const length = Number(request.headers.get("content-length") || 0);
      if (length > MAX_BODY_BYTES) return deny("File too large for the demo (6 MB max).", 413);
      if (tooManyWrites(sid)) return deny("Too many requests. Please slow down for a minute.", 429);
    }
  }

  const headers = new Headers(request.headers);
  headers.set(HEADER, sid);
  const response = NextResponse.next({ request: { headers } });
  if (sid !== existing) {
    response.cookies.set(COOKIE, sid, {
      httpOnly: true,
      sameSite: "lax",
      secure: request.headers.get("x-forwarded-proto") === "https",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|ico|webp)$).*)"],
};
