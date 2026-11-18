import { BdGovtJob, BdJobSector } from "@/types/bd_govt_job";

const KNOWN_AUTHORITY_URLS: Record<string, { circular: string; apply: string }> = {
  // --- Major National Commissions & Directorates ---
  bpsc: {
    circular: "https://bpsc.gov.bd",
    apply: "https://alljobs.teletalk.com.bd/jobs/government",
  },
  railway: {
    circular: "https://railway.gov.bd",
    apply: "https://alljobs.teletalk.com.bd/jobs/government",
  },
  primary: {
    circular: "https://dpe.gov.bd",
    apply: "https://alljobs.teletalk.com.bd/jobs/government",
  },
  dpe: {
    circular: "https://dpe.gov.bd",
    apply: "https://alljobs.teletalk.com.bd/jobs/government",
  },
  social: {
    circular: "https://dss.gov.bd",
    apply: "https://alljobs.teletalk.com.bd/jobs/government",
  },
  dss: {
    circular: "https://dss.gov.bd",
    apply: "https://alljobs.teletalk.com.bd/jobs/government",
  },
  revenue: {
    circular: "https://nbr.gov.bd",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/985",
  },
  nbr: {
    circular: "https://nbr.gov.bd",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/985",
  },
  lged: {
    circular: "https://lged.gov.bd",
    apply: "https://alljobs.teletalk.com.bd/jobs/government",
  },
  reb: {
    circular: "http://www.reb.gov.bd",
    apply: "https://alljobs.teletalk.com.bd/jobs/government",
  },
  breb: {
    circular: "http://www.reb.gov.bd",
    apply: "https://alljobs.teletalk.com.bd/jobs/government",
  },

  // --- Teletalk Alljobs Direct Registered Organizations ---
  tcb: {
    circular: "http://www.tcb.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/784",
  },
  nactar: {
    circular: "http://www.nactar.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/651",
  },
  "agricultural marketing": {
    circular: "http://www.dam.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/656",
  },
  dam: {
    circular: "http://www.dam.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/656",
  },
  "dhaka metropolitan police": {
    circular: "https://dmp.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/580",
  },
  dmp: {
    circular: "https://dmp.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/580",
  },
  "ministry of defence constabulary": {
    circular: "https://mod.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/1174",
  },
  modcr: {
    circular: "https://mod.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/1174",
  },
  "ministry of defence": {
    circular: "http://www.mod.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/482",
  },
  "parliament secretariat": {
    circular: "http://www.parliament.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/1173",
  },
  bps: {
    circular: "http://www.parliament.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/1173",
  },
  "city corporation": {
    circular: "http://www.dscc.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/635",
  },
  dscc: {
    circular: "http://www.dscc.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/635",
  },
  "post office": {
    circular: "http://www.bdpost.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/1172",
  },
  dgbpo: {
    circular: "http://www.bdpost.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/1172",
  },
  "taxes zone": {
    circular: "https://nbr.gov.bd",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/985",
  },
  "hi-tech park": {
    circular: "http://bhtpa.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/994",
  },
  bhtpa: {
    circular: "http://bhtpa.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/994",
  },
  "auditor general": {
    circular: "https://cag.org.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/1170",
  },
  cag: {
    circular: "https://cag.org.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/1170",
  },
  petrobangla: {
    circular: "http://www.petrobangla.org.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/445",
  },
  bogmc: {
    circular: "http://www.petrobangla.org.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/445",
  },
  "power station": {
    circular: "https://apscl.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/289",
  },
  apscl: {
    circular: "https://apscl.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/289",
  },
  "national savings": {
    circular: "http://www.nationalsavings.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/1168",
  },
  nsd: {
    circular: "http://www.nationalsavings.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/1168",
  },
  cpgcbl: {
    circular: "https://cpgcbl.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/397",
  },
  "supreme court": {
    circular: "http://www.supremecourt.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/754",
  },
  hcd: {
    circular: "http://www.supremecourt.gov.bd/",
    apply: "https://alljobs.teletalk.com.bd/jobs/government/754",
  },

  // --- Central Bank & State-Owned Combined Banks (BSCS) ---
  "bangladesh bank": {
    circular: "https://erecruitment.bb.org.bd",
    apply: "https://erecruitment.bb.org.bd/onlineapp/joblist.php",
  },
  bscs: {
    circular: "https://erecruitment.bb.org.bd",
    apply: "https://erecruitment.bb.org.bd/onlineapp/joblist.php",
  },

  // --- Private Commercial Banks ---
  brac: {
    circular: "https://www.bracbank.com/en/career",
    apply: "https://www.bracbank.com/en/career",
  },
  dbbl: {
    circular: "https://app.dutchbanglabank.com/Online_Job",
    apply: "https://app.dutchbanglabank.com/Online_Job",
  },
  "dutch-bangla": {
    circular: "https://app.dutchbanglabank.com/Online_Job",
    apply: "https://app.dutchbanglabank.com/Online_Job",
  },
  city: {
    circular: "https://www.thecitybank.com/career",
    apply: "https://www.thecitybank.com/career",
  },
  ebl: {
    circular: "https://www.ebl.com.bd/career",
    apply: "https://www.ebl.com.bd/career",
  },
  "eastern bank": {
    circular: "https://www.ebl.com.bd/career",
    apply: "https://www.ebl.com.bd/career",
  },
  islami: {
    circular: "https://career.islamibankbd.com",
    apply: "https://career.islamibankbd.com",
  },
  ibbl: {
    circular: "https://career.islamibankbd.com",
    apply: "https://career.islamibankbd.com",
  },
  mutual: {
    circular: "https://www.mutualtrustbank.com",
    apply: "https://www.mutualtrustbank.com",
  },
  mtb: {
    circular: "https://www.mutualtrustbank.com",
    apply: "https://www.mutualtrustbank.com",
  },
  ucb: {
    circular: "https://www.ucb.com.bd",
    apply: "https://www.ucb.com.bd",
  },
  pubali: {
    circular: "https://www.pubalibankbd.com",
    apply: "https://www.pubalibankbd.com",
  },
};

/**
 * Sanitizes and fixes broken or legacy URLs (such as dead teletalk subdomains or defunct bdjobs bank URLs)
 */
export function sanitizeGovtJobUrl(url?: string | null): string {
  if (!url || typeof url !== "string") return "";
  let clean = url.trim();
  if (!clean || clean === "#" || clean === "javascript:void(0)") return "";

  // Normalize protocol
  if (!clean.startsWith("http://") && !clean.startsWith("https://")) {
    clean = `https://${clean}`;
  }

  // 1. Direct AllJobs Government Job / Organization post URL - preserve fully!
  // e.g. https://alljobs.teletalk.com.bd/jobs/government/784?jobId=15328
  if (clean.includes("alljobs.teletalk.com.bd/jobs/government")) {
    return clean;
  }

  // 2. Teletalk URLs: Never drop users onto the bare marketing homepage!
  // Always guide to the /jobs/government section where all active circulars reside
  if (clean.includes("teletalk.com.bd")) {
    // If it points directly to the generic alljobs root, navigate to the government circulars board
    if (
      clean === "https://alljobs.teletalk.com.bd" ||
      clean === "https://alljobs.teletalk.com.bd/" ||
      clean === "http://alljobs.teletalk.com.bd" ||
      clean === "http://alljobs.teletalk.com.bd/"
    ) {
      return "https://alljobs.teletalk.com.bd/jobs/government";
    }

    // If it has media/advertisement PDF or another valid subpath on alljobs, preserve it
    if (clean.includes("alljobs.teletalk.com.bd")) {
      return clean;
    }

    // Teletalk subdomains (e.g. bpsc.teletalk.com.bd, br.teletalk.com.bd, dss.teletalk.com.bd)
    // Often suffer SSL handshake failures on modern clients. Route to AllJobs Government Section.
    return "https://alljobs.teletalk.com.bd/jobs/government";
  }

  // 3. Fix broken / dead bank URLs
  if (clean.includes("bracbank.bdjobs.com")) {
    return "https://www.bracbank.com/en/career";
  }
  if (clean.includes("thecitybank.bdjobs.com")) {
    return "https://www.thecitybank.com/career";
  }
  if (clean.includes("pubalibangla.com")) {
    return "https://www.pubalibankbd.com";
  }
  if (clean.includes("mutualtrustbank.com/careers")) {
    return "https://www.mutualtrustbank.com";
  }
  if (clean.includes("ucb.com.bd/career")) {
    return "https://www.ucb.com.bd";
  }

  return clean;
}

/**
 * Resolves authentic, live circular and application URLs for any BD Govt / Bank job
 */
export function resolveGovtJobUrls(job: {
  title?: string;
  organization?: string;
  sector?: BdJobSector | string;
  circularUrl?: string;
  applyUrl?: string;
}): { circularUrl: string; applyUrl: string; portalName: string } {
  const org = (job.organization || "").toLowerCase();
  const title = (job.title || "").toLowerCase();
  const sector = job.sector || "govt";

  const sanitizedCirc = sanitizeGovtJobUrl(job.circularUrl);
  const sanitizedApp = sanitizeGovtJobUrl(job.applyUrl);

  // If the job already has a specific, direct AllJobs post/organization URL, PRESERVE IT!
  const hasDirectAllJobsPost =
    sanitizedApp.includes("alljobs.teletalk.com.bd/jobs/government/") ||
    (sanitizedApp.includes("alljobs.teletalk.com.bd") && sanitizedApp.includes("jobId="));

  // Check known authorities
  for (const [key, pair] of Object.entries(KNOWN_AUTHORITY_URLS)) {
    if (org.includes(key) || title.includes(key)) {
      const finalApply = hasDirectAllJobsPost
        ? sanitizedApp
        : (sanitizedApp && sanitizedApp !== "https://alljobs.teletalk.com.bd" && sanitizedApp !== "https://alljobs.teletalk.com.bd/")
        ? sanitizedApp
        : pair.apply;

      const finalCirc =
        sanitizedCirc &&
        sanitizedCirc !== "https://alljobs.teletalk.com.bd" &&
        sanitizedCirc !== "https://alljobs.teletalk.com.bd/jobs/government"
          ? sanitizedCirc
          : pair.circular;

      return {
        circularUrl: finalCirc,
        applyUrl: finalApply,
        portalName: finalApply.includes("bb.org.bd")
          ? "Bangladesh Bank eRecruitment"
          : finalApply.includes("teletalk.com.bd")
          ? "Teletalk AllJobs"
          : "Official Career Portal",
      };
    }
  }

  // General fallback by sector
  if (sector === "govt_bank") {
    const circular = sanitizedCirc || "https://erecruitment.bb.org.bd";
    const apply = hasDirectAllJobsPost ? sanitizedApp : (sanitizedApp || "https://erecruitment.bb.org.bd/onlineapp/joblist.php");
    return {
      circularUrl: circular,
      applyUrl: apply,
      portalName: "Bangladesh Bank eRecruitment",
    };
  }

  if (sector === "govt" || sector === "autonomous") {
    const circular =
      sanitizedCirc && sanitizedCirc !== "https://alljobs.teletalk.com.bd"
        ? sanitizedCirc
        : "https://alljobs.teletalk.com.bd/jobs/government";

    const apply =
      hasDirectAllJobsPost
        ? sanitizedApp
        : (sanitizedApp && sanitizedApp !== "https://alljobs.teletalk.com.bd" && sanitizedApp !== "https://alljobs.teletalk.com.bd/")
        ? sanitizedApp
        : "https://alljobs.teletalk.com.bd/jobs/government";

    return {
      circularUrl: circular,
      applyUrl: apply,
      portalName: "Teletalk AllJobs",
    };
  }

  // Private bank or other
  const circular = sanitizedCirc || "https://jobs.bdjobs.com";
  const apply = sanitizedApp || circular;
  return {
    circularUrl: circular,
    applyUrl: apply,
    portalName: "Official Bank Career",
  };
}

