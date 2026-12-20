import { NextRequest, NextResponse } from "next/server";
import { getStoredBdGovtJobs } from "@/lib/bd_govt_storage";
import { calculateDaysRemaining } from "@/services/bd_govt/bd_govt_fetcher";
import { isBlockedJob } from "@/services/jobs/blocked_jobs";
import { BdGovtJob } from "@/types/bd_govt_job";
import { sandboxed } from "@/server/sandbox";

export const dynamic = "force-dynamic";

type Enriched = BdGovtJob & { daysRemaining: number };

const vacancies = (j: BdGovtJob) => {
  const n = parseInt(String(j.vacancyCount || "").replace(/[^0-9]/g, ""), 10);
  return Number.isNaN(n) || n >= 100000 ? 0 : n;
};

/**
 * GET /api/bd-govt-jobs
 * Query: sector, orgType, q, status (open|closing|expired|all, default open),
 *        sort (deadline_asc|newest|vacancies), page, pageSize
 */
async function GET_handler(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const sector = (sp.get("sector") || "all").toLowerCase();
    const orgType = (sp.get("orgType") || "all").toLowerCase();
    const q = (sp.get("q") || "").toLowerCase().trim();
    const status = sp.get("status") || "open";
    const sort = sp.get("sort") || "deadline_asc";
    const pageSize = Math.min(60, Math.max(1, Number(sp.get("pageSize")) || 12));

    const wanted = (await getStoredBdGovtJobs()).filter(
      (j) =>
        !isBlockedJob({
          title: j.title,
          company: j.organization,
          description: j.description,
          country: "Bangladesh",
          sourceUrl: j.circularUrl,
          salaryText: j.gradeOrSalary,
        })
    );
    const all: Enriched[] = wanted.map((j) => ({ ...j, daysRemaining: calculateDaysRemaining(j.deadline) }));

    const isOpen = (j: Enriched) => j.daysRemaining >= 0;
    const isClosing = (j: Enriched) => j.daysRemaining >= 0 && j.daysRemaining <= 7;

    const stats = {
      totalCirculars: all.length,
      open: all.filter(isOpen).length,
      endingSoon: all.filter(isClosing).length,
      expired: all.filter((j) => !isOpen(j)).length,
      govtMinistries: all.filter((j) => isOpen(j) && j.sector === "govt").length,
      govtBanks: all.filter((j) => isOpen(j) && j.sector === "govt_bank").length,
      privateBanks: all.filter((j) => isOpen(j) && j.sector === "private_bank").length,
      autonomous: all.filter((j) => isOpen(j) && j.sector === "autonomous").length,
      totalVacancies: all.filter(isOpen).reduce((sum, j) => sum + vacancies(j), 0),
    };

    const filtered = all.filter((j) => {
      if (status === "open" && !isOpen(j)) return false;
      if (status === "closing" && !isClosing(j)) return false;
      if (status === "expired" && isOpen(j)) return false;
      if (sector !== "all" && j.sector !== sector) return false;
      if (orgType !== "all" && j.organizationType.toLowerCase() !== orgType) return false;
      if (q) {
        const text = `${j.title} ${j.organization} ${j.organizationBn || ""} ${j.description || ""} ${j.educationRequirement || ""} ${j.location || ""}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (sort === "newest") {
        return new Date(b.publishDate || 0).getTime() - new Date(a.publishDate || 0).getTime();
      }
      if (sort === "vacancies") return vacancies(b) - vacancies(a);
      // Deadline soonest first; expired circulars last, most recently expired first.
      const aOpen = isOpen(a);
      const bOpen = isOpen(b);
      if (aOpen !== bOpen) return aOpen ? -1 : 1;
      return aOpen ? a.daysRemaining - b.daysRemaining : b.daysRemaining - a.daysRemaining;
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const page = Math.min(Math.max(1, Number(sp.get("page")) || 1), totalPages);

    return NextResponse.json({
      jobs: filtered.slice((page - 1) * pageSize, page * pageSize),
      total: filtered.length,
      page,
      pageSize,
      totalPages,
      stats,
    });
  } catch (err) {
    console.error("[bd-govt-jobs] GET failed", err);
    return NextResponse.json({ error: "Failed to load government jobs" }, { status: 500 });
  }
}

export const GET = sandboxed(GET_handler);
