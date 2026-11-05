import { RawDiscoveredJob, RemoteType, SeniorityLevel } from "@/types/job";
import { isJobInTrack } from "../track_matcher";

export interface WWRFetchOptions {
  limit?: number;
  skills?: string[];
  track?: string;
}

const WWR_FEEDS = [
  "https://weworkremotely.com/categories/remote-programming-jobs.rss",
  "https://weworkremotely.com/categories/remote-full-stack-programming-jobs.rss",
  "https://weworkremotely.com/categories/remote-front-end-programming-jobs.rss",
  "https://weworkremotely.com/categories/remote-back-end-programming-jobs.rss",
  "https://weworkremotely.com/categories/remote-devops-sysadmin-jobs.rss",
];

function cleanHtml(html: string): string {
  if (!html) return "";
  return html
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseXmlTag(xml: string, tag: string): string {
  const cdataMatch = xml.match(new RegExp(`<${tag}[^>]*><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/${tag}>`, "i"));
  if (cdataMatch && cdataMatch[1]) return cdataMatch[1].trim();

  const standardMatch = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  if (standardMatch && standardMatch[1]) return standardMatch[1].trim();

  return "";
}

export async function fetchWeWorkRemotelyJobs(options: WWRFetchOptions = {}): Promise<RawDiscoveredJob[]> {
  try {
    const targetLimit = Math.max(options.limit || 40, 20);

    const headers = {
      "User-Agent": "JobRadar/2.0 (Job Aggregator; contact: career@jobradar.local)",
      "Accept": "application/rss+xml, application/xml, text/xml, */*"
    };

    const feedPromises = WWR_FEEDS.map(async (feedUrl) => {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 12000);

        const res = await fetch(feedUrl, { headers, signal: controller.signal });
        clearTimeout(timeout);

        if (!res.ok) return "";
        return await res.text();
      } catch {
        return "";
      }
    });

    const feedXmls = await Promise.all(feedPromises);
    const jobs: RawDiscoveredJob[] = [];
    const seenLinks = new Set<string>();

    for (const xml of feedXmls) {
      if (!xml) continue;

      const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
      let match: RegExpExecArray | null;

      while ((match = itemRegex.exec(xml)) !== null) {
        const itemXml = match[1];
        const rawTitle = parseXmlTag(itemXml, "title");
        const link = parseXmlTag(itemXml, "link");
        const pubDateStr = parseXmlTag(itemXml, "pubDate");
        const rawDesc = parseXmlTag(itemXml, "description");
        const region = parseXmlTag(itemXml, "region") || "Anywhere in the World";

        if (!rawTitle || !link || seenLinks.has(link)) continue;
        seenLinks.add(link);

        // WWR title format is typically "Company Name: Job Title"
        let company = "Tech Company";
        let title = rawTitle;

        if (rawTitle.includes(":")) {
          const parts = rawTitle.split(":");
          company = parts[0].trim();
          title = parts.slice(1).join(":").trim();
        } else if (rawTitle.includes(" - ")) {
          const parts = rawTitle.split(" - ");
          company = parts[0].trim();
          title = parts.slice(1).join(" - ").trim();
        }

        const titleLower = title.toLowerCase();

        let seniority: SeniorityLevel = "mid";
        if (titleLower.includes("senior") || titleLower.includes("sr.") || titleLower.includes("lead") || titleLower.includes("principal") || titleLower.includes("staff")) {
          seniority = "senior";
        } else if (titleLower.includes("junior") || titleLower.includes("jr.") || titleLower.includes("intern") || titleLower.includes("entry")) {
          seniority = "junior";
        }

        const cleanDesc = cleanHtml(rawDesc).slice(0, 1600);

        // Detect tech skills from title & description
        const TECH_SKILLS = [
          "React", "Next.js", "Node.js", "TypeScript", "JavaScript", "Python", "Go", "Golang",
          "Ruby", "Rails", "Rust", "AWS", "Docker", "Kubernetes", "GraphQL", "PostgreSQL",
          "Tailwind", "Full Stack", "Frontend", "Backend", "DevOps", "AI", "Machine Learning"
        ];
        const detectedSkills = TECH_SKILLS.filter((s) =>
          titleLower.includes(s.toLowerCase()) || cleanDesc.toLowerCase().includes(s.toLowerCase())
        );

        let postedAt = new Date().toISOString();
        if (pubDateStr) {
          const parsed = new Date(pubDateStr);
          if (!isNaN(parsed.getTime())) {
            postedAt = parsed.toISOString();
          }
        }

        let country = "Worldwide";
        let location = "Remote (Worldwide)";
        if (region && !region.toLowerCase().includes("anywhere") && !region.toLowerCase().includes("worldwide")) {
          location = region;
          country = region.split(",").pop()?.trim() || region;
        }

        const jobObj: RawDiscoveredJob = {
          title,
          company,
          location,
          country,
          remoteType: "remote" as RemoteType,
          employmentType: "full-time",
          seniorityLevel: seniority,
          salaryCurrency: "USD",
          salaryPeriod: "yearly",
          description: cleanDesc || `Live programming position for ${title} at ${company}. Apply directly on We Work Remotely.`,
          requiredSkills: detectedSkills.slice(0, 5),
          preferredSkills: detectedSkills.slice(5, 10),
          postedAt,
          sourceName: "We Work Remotely",
          sourceUrl: link,
          sourceJobId: `wwr-${link.split("/").pop() || Math.random().toString(36).slice(2, 8)}`
        };

        if (options.track && options.track !== "all" && !isJobInTrack(jobObj, options.track)) {
          continue;
        }

        jobs.push(jobObj);

        if (jobs.length >= targetLimit) break;
      }

      if (jobs.length >= targetLimit) break;
    }

    return jobs;
  } catch (err) {
    console.error("fetchWeWorkRemotelyJobs error:", err);
    return [];
  }
}
