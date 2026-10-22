"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Sparkles, ArrowRight } from "lucide-react";

export default function ApplicationsRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/analyzer");
  }, [router]);

  return (
    <div className="p-8 flex items-center justify-center min-h-[60vh]">
      <div className="text-center space-y-4 max-w-md">
        <div className="h-12 w-12 rounded-2xl bg-blue-500/10 text-blue-400 flex items-center justify-center mx-auto animate-pulse">
          <Sparkles className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-white">Redirecting to AI Job Fit Analyzer...</h2>
        <p className="text-xs text-slate-400">
          The application section has been upgraded to the AI Job Fit Analyzer where you can analyze any job link or description against your profile.
        </p>
        <Link
          href="/analyzer"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md shadow-blue-500/20"
        >
          <span>Open AI Job Fit Analyzer</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
