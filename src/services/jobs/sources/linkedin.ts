import { RawDiscoveredJob } from "@/types/job";
import { decodeHtmlEntities } from "@/lib/utils";
import { isJobInTrack } from "../track_matcher";

export interface LinkedInSearchParams {
  skills?: string[];
  countries?: string[];
  titles?: string[];
  limit?: number;
  track?: string;
}

export async function fetchLinkedInJobs(params: LinkedInSearchParams = {}): Promise<RawDiscoveredJob[]> {
  const jobs: RawDiscoveredJob[] = [];
  const seenUrls = new Set<string>();

  const skills = params.skills && params.skills.length > 0 ? params.skills : ["React", "Node.js"];
  const countries = params.countries && params.countries.length > 0 ? params.countries : ["Bangladesh"];
  const titles = params.titles && params.titles.length > 0 ? params.titles : ["Software Engineer", "Full Stack Developer"];
  const targetLimit = Math.max(params.limit || 80, 50);
  const track = (params.track || "all").toLowerCase().trim();

  // Dynamic track-specific taxonomy
  let trackRoles: string[] = [];
  if (track === "ai_engineering" || track === "ai" || track === "ml_ai") {
    trackRoles = [
      "AI Engineer",
      "Generative AI",
      "LLM Engineer",
      "Prompt Engineer",
      "Machine Learning Engineer",
      "AI Developer",
      "AI Specialist",
      "LangChain Developer"
    ];
  } else if (track === "data_engineering" || track === "data") {
    trackRoles = [
      "Data Engineer",
      "Big Data Engineer",
      "ETL Developer",
      "Snowflake Data Engineer",
      "Databricks Engineer",
      "Data Platform Engineer",
      "Spark Developer",
      "Data Warehouse Engineer"
    ];
  } else if (track === "machine_learning" || track === "ml") {
    trackRoles = [
      "Machine Learning Engineer",
      "MLOps Engineer",
      "Deep Learning Engineer",
      "Computer Vision Engineer",
      "NLP Engineer",
      "Applied ML Scientist"
    ];
  } else if (track === "devops" || track === "sre" || track === "cloud") {
    trackRoles = [
      "DevOps Engineer",
      "Site Reliability Engineer",
      "Platform Engineer",
      "Cloud Engineer",
      "Kubernetes Engineer",
      "AWS Solutions Architect",
      "SRE"
    ];
  } else if (track === "annotation" || track === "data_annotation") {
    trackRoles = [
      "Data Annotator",
      "AI Trainer",
      "Data Labeler",
      "Data Annotation Specialist",
      "Model Evaluator",
      "Annotation Specialist"
    ];
  } else if (track === "software_engineering" || track === "swe" || track === "mern" || track === "python") {
    trackRoles = [
      "Software Engineer",
      "Web Developer",
      "Full Stack Developer",
      "Backend Developer",
      "Frontend Developer",
      "Python Developer",
      "React Developer",
      "Node.js Developer",
      "Laravel Developer",
      "Spring Boot Developer",
      "Java Developer",
      "Flutter Developer",
      "Mobile App Developer",
      "MERN Stack Developer"
    ];
  } else if (track === "my_skills") {
    trackRoles = [
      ...titles,
      `${skills[0] || "React"} Developer`,
      `${skills[1] || "Full Stack"} Engineer`,
      "Software Engineer"
    ];
  } else {
    // All tracks
    trackRoles = [
      "Software Engineer",
      "Full Stack Developer",
      "Backend Developer",
      "Frontend Developer",
      "Python Developer",
      "AI Engineer",
      "Data Engineer",
      "Machine Learning Engineer",
      "DevOps Engineer",
      "Data Annotator"
    ];
  }

  // Build targeted search queries across full tech taxonomy
  const searchQueries: Array<{ keywords: string; location: string; remoteOnly?: boolean }> = [];

  for (const country of countries) {
    const cLower = country.toLowerCase().trim();
    const isRemote = cLower === "worldwide" || cLower === "remote" || cLower === "all";

    if (isRemote) {
      for (const role of trackRoles.slice(0, 5)) {
        searchQueries.push({
          keywords: role,
          location: "",
          remoteOnly: true
        });
      }
    } else {
      for (const role of trackRoles.slice(0, 6)) {
        searchQueries.push({
          keywords: role,
          location: country,
          remoteOnly: false
        });
      }
      // If Bangladesh, add explicit Dhaka query
      if (cLower === "bangladesh" || cLower === "bd") {
        for (const role of trackRoles.slice(0, 4)) {
          searchQueries.push({
            keywords: role,
            location: "Dhaka",
            remoteOnly: false
          });
        }
      }
    }
  }

  // Deduplicate queries
  const seenQueryKey = new Set<string>();
  const uniqueQueries: Array<{ keywords: string; location: string; remoteOnly?: boolean }> = [];
  for (const q of searchQueries) {
    const key = `${q.keywords}|${q.location}|${q.remoteOnly}`;
    if (!seenQueryKey.has(key)) {
      seenQueryKey.add(key);
      uniqueQueries.push(q);
      if (uniqueQueries.length >= 14) break;
    }
  }

  const fetchHeaders = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept-Language": "en-US,en;q=0.9",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
  };

  const results = await Promise.allSettled(
    uniqueQueries.map(async (query) => {
      const qJobs: RawDiscoveredJob[] = [];
      // Multi-page pagination offsets: 0, 25, 50 (captures dozens of real listings)
      for (const start of [0, 25, 50]) {
        try {
          const encodedKeywords = encodeURIComponent(query.keywords);
          const encodedLoc = encodeURIComponent(query.location);
          let url = `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=${encodedKeywords}&start=${start}&f_TPR=r2592000`;
          if (query.location) {
            url += `&location=${encodedLoc}`;
          }
          if (query.remoteOnly) {
            url += `&f_WT=2`; // LinkedIn remote filter
          }

          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 7000);

          const res = await fetch(url, {
            headers: fetchHeaders,
            signal: controller.signal
          });
          clearTimeout(timeoutId);

          if (!res.ok) continue;

          const html = await res.text();
          if (!html || html.length < 200) continue;

          // Parse job cards from LinkedIn HTML
          const cardRegex = /<li[\s\S]*?<\/li>/g;
          const cards = html.match(cardRegex) || [];

          for (const card of cards) {
            const titleMatch = card.match(/<h3 class="base-search-card__title">([\s\S]*?)<\/h3>/);
            const compMatch = card.match(/<h4 class="base-search-card__subtitle">([\s\S]*?)<\/h4>/);
            const locMatch = card.match(/<span class="job-search-card__location">([\s\S]*?)<\/span>/);
            const dateMatch = card.match(/<time[^>]*datetime="([^"]*)"/);
            const linkMatch = card.match(/<a class="base-card__full-link[^"]*" href="([^"]*)"/);
            const logoMatch = card.match(/<img[^>]+(?:data-delayed-url|src)="([^"]*)"/);

            if (!titleMatch || !compMatch || !linkMatch) continue;

            const cleanTitle = decodeHtmlEntities(titleMatch[1].replace(/<[^>]+>/g, "").trim());
            const cleanComp = decodeHtmlEntities(compMatch[1].replace(/<[^>]+>/g, "").trim());
            const cleanLoc = locMatch ? decodeHtmlEntities(locMatch[1].replace(/<[^>]+>/g, "").trim()) : (query.location || "Remote");
            const rawLink = linkMatch[1].split("?")[0].trim();
            const postedDate = dateMatch ? dateMatch[1].trim() : new Date().toISOString().split("T")[0];
            const logoUrl = logoMatch ? logoMatch[1].trim() : null;

            if (seenUrls.has(rawLink)) continue;
            seenUrls.add(rawLink);

            // Determine remote type
            const locLower = cleanLoc.toLowerCase();
            const titleLower = cleanTitle.toLowerCase();
            let remoteType: "remote" | "hybrid" | "onsite" = "onsite";
            if (query.remoteOnly || locLower.includes("remote") || titleLower.includes("remote") || locLower.includes("work from home")) {
              remoteType = "remote";
            } else if (locLower.includes("hybrid") || titleLower.includes("hybrid")) {
              remoteType = "hybrid";
            }

            // Detect country
            let country = query.location || "Worldwide";
            if (locLower.includes("bangladesh") || locLower.includes("dhaka") || locLower.includes("chattogram") || locLower.includes("sylhet")) {
              country = "Bangladesh";
            } else if (locLower.includes("united states") || locLower.includes("usa") || locLower.includes(", ca") || locLower.includes(", ny") || locLower.includes(", tx")) {
              country = "United States";
            } else if (locLower.includes("germany") || locLower.includes("berlin") || locLower.includes("munich")) {
              country = "Germany";
            } else if (locLower.includes("united kingdom") || locLower.includes("london") || locLower.includes("uk")) {
              country = "United Kingdom";
            } else if (remoteType === "remote") {
              country = query.location || "Remote / Worldwide";
            }

            // Determine seniority
            let seniorityLevel: "junior" | "mid" | "senior" = "mid";
            if (titleLower.includes("senior") || titleLower.includes("sr.") || titleLower.includes("lead") || titleLower.includes("principal")) {
              seniorityLevel = "senior";
            } else if (titleLower.includes("junior") || titleLower.includes("jr.") || titleLower.includes("intern") || titleLower.includes("trainee") || titleLower.includes("entry")) {
              seniorityLevel = "junior";
            }

            // Extract skills from title
            const detectedSkills: string[] = [];
            const KNOWN_SKILLS = [
              "React", "React.js", "Next.js", "TypeScript", "Node.js", "JavaScript",
              "Python", "Tailwind CSS", "MongoDB", "PostgreSQL", "AWS", "Docker",
              "GraphQL", "Vue.js", "Angular", "Go", "Java", "REST APIs", "MERN", "Full Stack",
              "PyTorch", "TensorFlow", "Snowflake", "Databricks", "Kubernetes"
            ];
            for (const sk of KNOWN_SKILLS) {
              if (new RegExp(`\\b${sk.replace(".", "\\.")}\\b`, "i").test(cleanTitle)) {
                const norm = sk === "React" ? "React.js" : sk;
                if (!detectedSkills.includes(norm)) detectedSkills.push(norm);
              }
            }
            if (detectedSkills.length === 0) {
              detectedSkills.push(...skills.slice(0, 3));
            }

            const candidateJob: RawDiscoveredJob = {
              title: cleanTitle,
              company: cleanComp,
              companyLogo: logoUrl,
              location: cleanLoc,
              country,
              remoteType,
              employmentType: "full-time",
              seniorityLevel,
              salaryMin: null,
              salaryMax: null,
              salaryCurrency: null,
              salaryPeriod: null,
              description: `Verified LinkedIn opening: ${cleanTitle} at ${cleanComp} (${cleanLoc}). Direct active circular posted on LinkedIn. Click Apply to view full job description and submit application directly on LinkedIn.`,
              requiredSkills: detectedSkills,
              preferredSkills: skills.filter((s) => !detectedSkills.includes(s)).slice(0, 3),
              sourceName: "LinkedIn",
              sourceUrl: rawLink,
              sourceJobId: rawLink.split("/").pop() || `li-${Date.now()}`,
              postedAt: postedDate
            };

            // Enforce strict track matching
            if (track && track !== "all" && !isJobInTrack(candidateJob, track)) {
              continue;
            }

            qJobs.push(candidateJob);

            if (qJobs.length >= targetLimit) break;
          }
        } catch {
          // Continue to next page
        }
      }
      return qJobs;
    })
  );

  for (const res of results) {
    if (res.status === "fulfilled" && Array.isArray(res.value)) {
      jobs.push(...res.value);
    }
  }

  console.log(`[JobRadar LinkedIn] Discovered ${jobs.length} verified live jobs directly from LinkedIn`);
  return jobs.slice(0, targetLimit);
}
