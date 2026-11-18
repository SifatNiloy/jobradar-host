import { NextRequest, NextResponse } from "next/server";
import { getStoredBdGovtJobs } from "@/lib/bd_govt_storage";
import { calculateDaysRemaining } from "@/services/bd_govt/bd_govt_fetcher";
import { BdGovtJob, BdJobSector } from "@/types/bd_govt_job";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const sector = (searchParams.get("sector") || "all").toLowerCase();
    const query = (searchParams.get("q") || "").toLowerCase().trim();
    const orgType = (searchParams.get("orgType") || "all").toLowerCase();
    const sort = searchParams.get("sort") || "deadline_asc";

    const allJobs = await getStoredBdGovtJobs();

    // Attach daysRemaining
    const enriched = allJobs.map((j) => ({
      ...j,
      daysRemaining: calculateDaysRemaining(j.deadline)
    }));

    // Calculate Global Statistics across all circulars
    let govtCount = 0;
    let govtBankCount = 0;
    let privateBankCount = 0;
    let autonomousCount = 0;
    let endingSoonCount = 0;
    let totalVacanciesNum = 0;

    for (const j of enriched) {
      if (j.sector === "govt") govtCount++;
      else if (j.sector === "govt_bank") govtBankCount++;
      else if (j.sector === "private_bank") privateBankCount++;
      else if (j.sector === "autonomous") autonomousCount++;

      if (j.daysRemaining !== undefined && j.daysRemaining > 0 && j.daysRemaining <= 7) {
        endingSoonCount++;
      }

      // Try extract numbers from vacancyCount (e.g. "2,468 Posts")
      const vClean = String(j.vacancyCount || "").replace(/[^0-9]/g, "");
      if (vClean) {
        const num = parseInt(vClean, 10);
        if (!isNaN(num) && num < 100000) {
          totalVacanciesNum += num;
        }
      }
    }

    // Filter by sector
    let filtered: (BdGovtJob & { daysRemaining?: number })[] = enriched;
    if (sector !== "all") {
      filtered = filtered.filter((j) => j.sector === sector);
    }

    // Filter by organization type
    if (orgType !== "all") {
      filtered = filtered.filter((j) => j.organizationType.toLowerCase() === orgType);
    }

    // Filter by search query
    if (query) {
      filtered = filtered.filter((j) => {
        const titleMatch = j.title.toLowerCase().includes(query);
        const orgMatch = j.organization.toLowerCase().includes(query);
        const orgBnMatch = (j.organizationBn || "").toLowerCase().includes(query);
        const descMatch = (j.description || "").toLowerCase().includes(query);
        const eduMatch = (j.educationRequirement || "").toLowerCase().includes(query);
        const locMatch = (j.location || "").toLowerCase().includes(query);
        return titleMatch || orgMatch || orgBnMatch || descMatch || eduMatch || locMatch;
      });
    }

    // Sort
    filtered.sort((a, b) => {
      if (sort === "deadline_asc") {
        const aDays = a.daysRemaining ?? 999;
        const bDays = b.daysRemaining ?? 999;
        if (aDays > 0 && bDays > 0) return aDays - bDays;
        if (aDays > 0) return -1;
        if (bDays > 0) return 1;
        return aDays - bDays;
      }
      if (sort === "newest") {
        return new Date(b.publishDate || "1970-01-01").getTime() - new Date(a.publishDate || "1970-01-01").getTime();
      }
      if (sort === "vacancies") {
        const aVac = parseInt(String(a.vacancyCount || "0").replace(/[^0-9]/g, ""), 10) || 0;
        const bVac = parseInt(String(b.vacancyCount || "0").replace(/[^0-9]/g, ""), 10) || 0;
        return bVac - aVac;
      }
      return 0;
    });

    return NextResponse.json({
      success: true,
      totalCount: enriched.length,
      filteredCount: filtered.length,
      stats: {
        totalCirculars: enriched.length,
        govtMinistries: govtCount,
        govtBanks: govtBankCount,
        privateBanks: privateBankCount,
        autonomous: autonomousCount,
        endingSoon: endingSoonCount,
        totalVacancies: totalVacanciesNum
      },
      jobs: filtered
    });
  } catch (err: any) {
    console.error("[BD Govt Jobs API] Error:", err);
    return NextResponse.json({ error: err.message || "Failed to load BD Govt jobs" }, { status: 500 });
  }
}
