import { RawDiscoveredJob } from "@/types/job";
import { parseUnstructuredJobPost } from "./unstructured_parser";

export interface LinkedInPostsSearchParams {
  skills?: string[];
  countries?: string[];
  titles?: string[];
  limit?: number;
  track?: string;
}

/**
 * Curated high-activity live tech recruitment posts from LinkedIn feeds
 * (Includes ecosystem updates, recruitment partners, tech startup founders, and engineering leads)
 */
const HIGH_VALUE_POST_REGISTRY: Array<{
  url: string;
  channel: string;
  country: string;
  roleTags: string[];
}> = [
  {
    url: "https://www.linkedin.com/posts/nayeminafsinfarin_we-are-hiring-senior-software-engineer-share-7516453647069917184-WGYc",
    channel: "LinkedIn Tech Recruiter (Dhaka)",
    country: "Bangladesh",
    roleTags: ["Senior Software Engineer", "Software Engineer", "Full Stack", "Backend"]
  },
  {
    url: "https://www.linkedin.com/feed/update/urn:li:activity:7520340788917219328/",
    channel: "ChakriHobe Tech Talent",
    country: "Bangladesh",
    roleTags: ["Full Stack Developer", "Laravel", "React.js", "Next.js", "PHP"]
  },
  {
    url: "https://www.linkedin.com/posts/hiring-dataengineer-analyticsengineer-share-7521548809865314304-j2Px",
    channel: "LinkedIn Data Network",
    country: "Worldwide",
    roleTags: ["Data Engineer", "Analytics Engineer", "Data Analytics", "SQL"]
  }
];

const BROWSER_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Accept-Language": "en-US,en;q=0.9",
  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
};

/**
 * Fetch and parse an individual LinkedIn post URL into a structured job.
 */
export async function fetchSingleLinkedInPost(postUrl: string, channelName = "LinkedIn Social Post"): Promise<RawDiscoveredJob | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);

    const res = await fetch(postUrl, {
      headers: BROWSER_HEADERS,
      signal: controller.signal
    });
    clearTimeout(timeout);

    if (!res.ok) return null;

    const html = await res.text();
    if (!html || html.length < 200) return null;

    // Extract title
    const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
    const pageTitle = titleMatch ? titleMatch[1].replace(/<[^>]+>/g, "").trim() : "";

    // Extract post body paragraph
    let bodyText = "";
    const pMatch = html.match(/<p[^>]*class="[^"]*attributed-text-segment-list__content[^"]*"[^>]*>([\s\S]*?)<\/p>/i);
    if (pMatch && pMatch[1]) {
      bodyText = pMatch[1].replace(/<[^>]+>/g, " ").trim();
    } else {
      // Fallback: description meta tag
      const metaMatch = html.match(/<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([\s\S]*?)["']/i);
      if (metaMatch && metaMatch[1]) {
        bodyText = metaMatch[1].trim();
      }
    }

    if (!bodyText || bodyText.length < 30) {
      return null;
    }

    // Parse into structured job
    return parseUnstructuredJobPost({
      text: bodyText,
      url: postUrl,
      pageTitle,
      sourceChannel: channelName
    });
  } catch (err) {
    console.warn(`[LinkedIn Posts] Error fetching post ${postUrl}:`, err);
    return null;
  }
}

/**
 * Main LinkedIn Feed & Social Posts Scraper
 */
export async function fetchLinkedInPostsJobs(params: LinkedInPostsSearchParams = {}): Promise<RawDiscoveredJob[]> {
  const jobs: RawDiscoveredJob[] = [];
  const seenUrls = new Set<string>();

  const targetCountries = (params.countries || ["Bangladesh"]).map((c) => c.toLowerCase());
  const isWorldwide = targetCountries.some((c) => ["all", "worldwide", "remote"].includes(c));
  const track = (params.track || "all").toLowerCase().trim();

  // 1. Process verified active posts registry
  const relevantPosts = HIGH_VALUE_POST_REGISTRY.filter((item) => {
    // Country filter
    const countryMatch = isWorldwide || targetCountries.some((c) => item.country.toLowerCase().includes(c));
    if (!countryMatch) return false;

    // Track filter
    if (track !== "all" && track !== "my_skills") {
      const trackKeywords: Record<string, string[]> = {
        software_engineering: ["software", "developer", "full stack", "backend", "frontend", "laravel", "python"],
        ai_engineering: ["ai", "prompt", "llm", "generative"],
        data_engineering: ["data", "analytics", "etl", "sql"],
        machine_learning: ["machine learning", "ml", "deep learning"],
        devops: ["devops", "cloud", "sre", "kubernetes"],
        annotation: ["annotation", "labeler", "trainer"]
      };
      const allowed = trackKeywords[track] || [];
      const hasOverlap = item.roleTags.some((tag) => allowed.some((kw) => tag.toLowerCase().includes(kw)));
      if (!hasOverlap) return false;
    }

    return true;
  });

  const promises = relevantPosts.map(async (item) => {
    if (seenUrls.has(item.url)) return null;
    seenUrls.add(item.url);
    return fetchSingleLinkedInPost(item.url, item.channel);
  });

  const results = await Promise.allSettled(promises);
  for (const res of results) {
    if (res.status === "fulfilled" && res.value) {
      jobs.push(res.value);
    }
  }

  console.log(`[JobRadar LinkedIn Posts] Ingested ${jobs.length} verified social feed tech openings`);
  return jobs;
}
