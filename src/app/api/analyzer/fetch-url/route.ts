import { NextRequest, NextResponse } from "next/server";
import { sandboxed } from "@/server/sandbox";
import { fetchPublic } from "@/server/ssrf";

async function POST_handler(req: NextRequest) {
  try {
    const { url } = await req.json();

    if (!url || typeof url !== "string") {
      return NextResponse.json({ error: "Invalid or missing URL" }, { status: 400 });
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url.startsWith("http") ? url : `https://${url}`);
    } catch {
      return NextResponse.json({ error: "Please enter a valid web URL (e.g. https://...)" }, { status: 400 });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    let html = "";
    try {
      const doFetch = process.env.DEMO_MODE === "1" ? fetchPublic : fetch;
      const response = await doFetch(parsedUrl.toString(), {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9",
        },
        signal: controller.signal,
        redirect: "follow",
      });

      clearTimeout(timeout);

      if (!response.ok) {
        if (response.status === 403 || response.status === 401 || response.status === 999) {
          return NextResponse.json({
            success: false,
            blocked: true,
            error: `This job site (${parsedUrl.hostname}) requires login or blocked automated access (HTTP ${response.status}). You can easily copy and paste the job description text below directly!`
          });
        }
        return NextResponse.json({
          success: false,
          error: `Failed to fetch page (HTTP ${response.status}). Please copy and paste the job description text.`
        });
      }

      html = await response.text();
    } catch (fetchErr: any) {
      clearTimeout(timeout);
      return NextResponse.json({
        success: false,
        error: `Could not reach ${parsedUrl.hostname}: ${fetchErr?.message || "Timeout"}. Please paste the job description directly.`
      });
    }

    // 1. Extract JSON-LD Schema (Common on Greenhouse, Lever, Workable, Indeed, Glassdoor)
    let extractedTitle = "";
    let extractedCompany = "";
    let extractedLocation = "";
    let extractedDescription = "";

    const jsonLdMatches = html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
    if (jsonLdMatches) {
      for (const block of jsonLdMatches) {
        try {
          const content = block.replace(/<script[^>]*>/i, "").replace(/<\/script>/i, "").trim();
          const parsed = JSON.parse(content);
          const item = parsed["@graph"] ? parsed["@graph"].find((i: any) => i["@type"] === "JobPosting") || parsed["@graph"][0] : parsed;

          if (item && (item["@type"] === "JobPosting" || item.title || item.hiringOrganization)) {
            extractedTitle = extractedTitle || item.title || "";
            extractedCompany = extractedCompany || item.hiringOrganization?.name || "";
            extractedLocation =
              extractedLocation ||
              item.jobLocation?.address?.addressLocality ||
              item.jobLocation?.address?.addressCountry ||
              (item.jobLocationType === "TELECOMMUTE" ? "Remote" : "");
            if (item.description) {
              extractedDescription = item.description
                .replace(/<br\s*[\/]?>/gi, "\n")
                .replace(/<\/p>/gi, "\n\n")
                .replace(/<[^>]+>/g, " ")
                .replace(/&nbsp;/g, " ")
                .replace(/&amp;/g, "&")
                .replace(/[ \t]+/g, " ")
                .trim();
            }
            break;
          }
        } catch {
          // Continue if single JSON-LD block is malformed
        }
      }
    }

    // 2. OpenGraph / Twitter Meta Tags
    if (!extractedTitle) {
      const ogTitle = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
                       html.match(/<meta[^>]+name=["']twitter:title["'][^>]+content=["']([^"']+)["']/i) ||
                       html.match(/<title[^>]*>([^<]+)<\/title>/i);
      if (ogTitle) {
        extractedTitle = ogTitle[1].trim();
        // Clean up common suffixes like " - Careers", " | Greenhouse", etc.
        extractedTitle = extractedTitle.split(/ [|\-–—] /)[0].trim();
      }
    }

    if (!extractedCompany) {
      const ogSite = html.match(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i);
      if (ogSite) {
        extractedCompany = ogSite[1].trim();
      } else {
        // Fallback to domain name
        const hostParts = parsedUrl.hostname.replace(/^www\./, "").split(".");
        if (hostParts.length > 0) {
          extractedCompany = hostParts[0].charAt(0).toUpperCase() + hostParts[0].slice(1);
        }
      }
    }

    // 3. Clean readable text from HTML body if Schema description not available
    if (!extractedDescription || extractedDescription.length < 150) {
      // Remove scripts, styles, SVGs, iframes, nav, footer, header
      let cleanHtml = html
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
        .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
        .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, "")
        .replace(/<header\b[^<]*(?:(?!<\/header>)<[^<]*)*<\/header>/gi, "")
        .replace(/<nav\b[^<]*(?:(?!<\/nav>)<[^<]*)*<\/nav>/gi, "")
        .replace(/<footer\b[^<]*(?:(?!<\/footer>)<[^<]*)*<\/footer>/gi, "");

      // Replace block tags with newlines
      cleanHtml = cleanHtml
        .replace(/<br\s*[\/]?>/gi, "\n")
        .replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|tr|section)>/gi, "\n")
        .replace(/<li[^>]*>/gi, "\n• ")
        .replace(/<[^>]+>/g, " ");

      // Decode basic HTML entities
      cleanHtml = cleanHtml
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&nbsp;/g, " ");

      // Compress multiple blank lines
      const cleanLines = cleanHtml
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

      extractedDescription = cleanLines.join("\n").slice(0, 15000);
    }

    return NextResponse.json({
      success: true,
      title: extractedTitle || "Analyzed Position",
      company: extractedCompany || "Employer / Company",
      location: extractedLocation || "Remote / Unspecified",
      description: extractedDescription,
      url: parsedUrl.toString()
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to process job URL" },
      { status: 500 }
    );
  }
}

export const POST = sandboxed(POST_handler);
