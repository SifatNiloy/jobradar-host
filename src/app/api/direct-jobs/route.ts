import { NextRequest, NextResponse } from "next/server";
import { getStoredDirectJobs } from "@/lib/direct_jobs_storage";
import { isBlockedJob } from "@/services/jobs/blocked_jobs";
import { decodeHtmlEntities } from "@/lib/utils";
import { DirectJob } from "@/types/direct_job";
import { sandboxed } from "@/server/sandbox";

export const dynamic = "force-dynamic";

/**
 * GET /api/direct-jobs
 * Query: category, sourceType, teachingMedium, teachingLevel, maxDaysAgo (default 5), q, sort (suitability|newest), page, pageSize
 */
async function GET_handler(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const category = sp.get("category") || "all";
    const sourceType = sp.get("sourceType") || "all";
    const teachingMedium = sp.get("teachingMedium") || "all";
    const teachingLevel = sp.get("teachingLevel") || "all";
    const maxDaysAgo = Math.max(0, Number(sp.get("maxDaysAgo") ?? 5) || 5);
    const q = (sp.get("q") || "").trim().toLowerCase();
    const sort = sp.get("sort") || "suitability";
    const pageSize = Math.min(60, Math.max(1, Number(sp.get("pageSize")) || 12));

    const all = (await getStoredDirectJobs()).filter(
      (j) =>
        !isBlockedJob({
          title: decodeHtmlEntities(j.title),
          company: j.company,
          description: decodeHtmlEntities(j.postSnippet || ""),
          location: j.location,
          country: "Bangladesh",
          sourceName: j.sourceName,
          sourceUrl: j.sourceUrl,
          salaryText: j.salaryOrPay,
        })
    );
    const inWindow = all.filter((j) => j.postedDaysAgo <= maxDaysAgo);

    const matches = (j: DirectJob) =>
      (category === "all" || j.category === category) &&
      (sourceType === "all" || j.sourceType === sourceType) &&
      (teachingMedium === "all" || j.teachingMedium === teachingMedium) &&
      (teachingLevel === "all" || j.teachingLevel === teachingLevel) &&
      (!q ||
        `${j.title} ${j.company} ${j.postSnippet} ${j.howToApply} ${j.location} ${j.subject || ""} ${(j.tags || []).join(" ")}`
          .toLowerCase()
          .includes(q));

    const filtered = inWindow.filter(matches);
    filtered.sort((a, b) =>
      sort === "newest"
        ? a.postedDaysAgo - b.postedDaysAgo
        : (b.suitabilityScore ?? 0) - (a.suitabilityScore ?? 0) || a.postedDaysAgo - b.postedDaysAgo
    );

    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const page = Math.min(Math.max(1, Number(sp.get("page")) || 1), totalPages);

    const countBy = (key: keyof DirectJob) => {
      const counts: Record<string, number> = {};
      for (const j of inWindow) {
        const v = j[key];
        if (typeof v === "string" && v) counts[v] = (counts[v] || 0) + 1;
      }
      return counts;
    };

    return NextResponse.json({
      jobs: filtered.slice((page - 1) * pageSize, page * pageSize),
      total: filtered.length,
      page,
      pageSize,
      totalPages,
      storedTotal: all.length,
      inWindowTotal: inWindow.length,
      facets: {
        category: countBy("category"),
        sourceType: countBy("sourceType"),
        teachingMedium: countBy("teachingMedium"),
        teachingLevel: countBy("teachingLevel"),
      },
    });
  } catch (error) {
    console.error("[direct-jobs] GET failed", error);
    return NextResponse.json({ error: "Failed to load direct jobs" }, { status: 500 });
  }
}

export const GET = sandboxed(GET_handler);
