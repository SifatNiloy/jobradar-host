import { RawDiscoveredJob } from "@/types/job";
import { decodeHtmlEntities } from "@/lib/utils";

/**
 * EURAXESS (euraxess.ec.europa.eu): the European Commission's portal for research jobs.
 * Fetches the newest "First Stage Researcher (R1)" offers, i.e. PhD candidate / doctoral
 * positions, which in most of Europe (Germany, Netherlands, Nordics, Switzerland...) are
 * salaried employment contracts.
 *
 * The site ignores free-text and research-field filters when combined with the profile
 * facet, so field relevance is decided by the caller from the parsed research fields.
 */

const BASE =
  "https://euraxess.ec.europa.eu/jobs/search?f%5B0%5D=offer_type%3Ajob_offer&f%5B1%5D=job_research_profile%3A447&sort%5Bname%5D=created&sort%5Bdirection%5D=DESC";

const MONTHS: Record<string, number> = {
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
  july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
};

function parsePostedDate(text: string | undefined): string | undefined {
  const m = (text || "").trim().match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (!m) return undefined;
  const month = MONTHS[m[2].toLowerCase()];
  if (month === undefined) return undefined;
  return new Date(Date.UTC(parseInt(m[3], 10), month, parseInt(m[1], 10), 12)).toISOString();
}

function clean(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function parseCards(html: string): RawDiscoveredJob[] {
  const jobs: RawDiscoveredJob[] = [];
  const articles = html.match(/<article class="ecl-content-item">[\s\S]*?<\/article>/g) || [];
  for (const art of articles) {
    const t = art.match(/href="\/jobs\/(\d+)"[^>]*>\s*<span>([\s\S]*?)<\/span>/);
    if (!t) continue;
    const id = t[1];
    const title = clean(t[2]);
    if (!title) continue;

    const org = clean((art.match(/primary-meta-item"><a[^>]*>([\s\S]*?)<\/a>/) || [])[1] || "European research institution");
    const posted = parsePostedDate((art.match(/Posted on:\s*([^<]+)/) || [])[1]);
    const desc = clean((art.match(/ecl-content-block__description">([\s\S]*?)<\/div>/) || [])[1] || "");
    const locRaw = clean((art.match(/Work Locations:\s*<\/span>\s*<\/div>\s*<div[^>]*>([\s\S]*?)<\/div>/) || [])[1] || "");
    const location = locRaw.replace(/^Number of offers:\s*\d+,\s*/i, "") || "Europe";
    const fieldBlock = (art.match(/Research Field:([\s\S]*?)Researcher Profile/) || [])[1] || "";
    const fields = Array.from(new Set((fieldBlock.match(/aria-label="Filter by ([^"]+)"/g) || []).map((s) => decodeHtmlEntities(s.replace(/^aria-label="Filter by |"$/g, "")))));
    const funding = clean((art.match(/Funding Programme:\s*<\/span>\s*<\/div>\s*<div[^>]*>([\s\S]*?)<\/div>/) || [])[1] || "");

    jobs.push({
      title,
      company: org,
      location,
      country: location.split(",")[0]?.trim() || "Europe",
      remoteType: "onsite",
      employmentType: "full-time",
      seniorityLevel: "junior",
      description:
        `${desc}\nResearch Field: ${fields.join(", ") || "Not specified"}\nResearcher Profile: First Stage Researcher (R1), doctoral / PhD level` +
        `${funding ? `\nFunding Programme: ${funding}` : ""}\nWork Location: ${location}`,
      postedAt: posted,
      sourceName: "EURAXESS",
      sourceUrl: `https://euraxess.ec.europa.eu/jobs/${id}`,
      sourceJobId: `euraxess-${id}`,
    });
  }
  return jobs;
}

export async function fetchEuraxessDoctoralOffers(options: { pages?: number; sinceDays?: number } = {}): Promise<RawDiscoveredJob[]> {
  const pages = options.pages ?? 12;
  const sinceMs = Date.now() - (options.sinceDays ?? 14) * 24 * 60 * 60 * 1000;
  const out: RawDiscoveredJob[] = [];
  const seen = new Set<string>();

  for (let page = 0; page < pages; page++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const res = await fetch(`${BASE}&page=${page}`, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          "Accept-Language": "en-US,en;q=0.9",
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) break;
      const cards = parseCards(await res.text());
      if (cards.length === 0) break;

      let allOld = true;
      for (const job of cards) {
        if (seen.has(job.sourceUrl)) continue;
        seen.add(job.sourceUrl);
        const postedMs = job.postedAt ? new Date(job.postedAt).getTime() : Date.now();
        if (postedMs >= sinceMs) {
          allOld = false;
          out.push(job);
        }
      }
      if (allOld) break; // Sorted newest first: everything after this is older
    } catch {
      break;
    }
  }

  console.log(`[EURAXESS] ${out.length} doctoral (R1) offers fetched.`);
  return out;
}
