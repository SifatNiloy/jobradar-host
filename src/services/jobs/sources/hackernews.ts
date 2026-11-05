import { RawDiscoveredJob } from "@/types/job";
import { parseUnstructuredJobPost } from "./unstructured_parser";
import { isJobInTrack } from "../track_matcher";

export interface HNSearchParams {
  limit?: number;
  track?: string;
}

/**
 * Scraper for Hacker News "Ask HN: Who is hiring?" threads
 * Sourced directly from Y Combinator and tech startup founders.
 */
export async function fetchHackerNewsJobs(params: HNSearchParams = {}): Promise<RawDiscoveredJob[]> {
  const jobs: RawDiscoveredJob[] = [];
  const limit = params.limit || 25;

  try {
    // 1. Find latest Who is hiring story
    const searchUrl = "https://hn.algolia.com/api/v1/search?query=Ask%20HN:%20Who%20is%20hiring&tags=story&hitsPerPage=1";
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);

    const storyRes = await fetch(searchUrl, {
      headers: { "User-Agent": "JobRadar/2.0" },
      signal: controller.signal
    });
    clearTimeout(timeout);

    if (!storyRes.ok) return [];

    const storyData = await storyRes.json();
    const storyId = storyData.hits?.[0]?.objectID;
    if (!storyId) return [];

    // 2. Fetch top parent comments (each comment is a direct job circular)
    const commentsUrl = `https://hn.algolia.com/api/v1/search?tags=comment,story_${storyId}&hitsPerPage=${Math.min(limit * 2, 50)}`;
    const cRes = await fetch(commentsUrl, {
      headers: { "User-Agent": "JobRadar/2.0" }
    });
    if (!cRes.ok) return [];

    const cData = await cRes.json();
    const comments = Array.isArray(cData.hits) ? cData.hits : [];

    for (const c of comments) {
      const rawText = c.comment_text;
      if (!rawText || rawText.length < 50) continue;

      const cleanText = rawText.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
      const postUrl = `https://news.ycombinator.com/item?id=${c.objectID}`;

      const parsed = parseUnstructuredJobPost({
        text: cleanText,
        url: postUrl,
        pageTitle: `Hacker News Hiring: ${c.author}`,
        sourceChannel: "Hacker News (YC Founders)",
        postedDate: c.created_at ? c.created_at.split("T")[0] : undefined
      });

      if (parsed) {
        if (params.track && params.track !== "all" && !isJobInTrack(parsed, params.track)) {
          continue;
        }
        jobs.push(parsed);
        if (jobs.length >= limit) break;
      }
    }
  } catch (err) {
    console.warn("[JobRadar Hacker News] Error fetching HN jobs:", err);
  }

  console.log(`[JobRadar Hacker News] Discovered ${jobs.length} founder-direct jobs from Hacker News`);
  return jobs;
}
