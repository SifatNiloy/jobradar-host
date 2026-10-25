"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { JobSourceConfig, DEFAULT_JOB_SOURCES } from "@/types/sources";
import { Globe, Plus, Trash2, CheckCircle2, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";

export default function SourcesPage() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [sources, setSources] = useState<JobSourceConfig[]>(DEFAULT_JOB_SOURCES);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isDiscovering, setIsDiscovering] = useState(false);

  // New site modal/form
  const [newSiteName, setNewSiteName] = useState("");
  const [newSiteDomain, setNewSiteDomain] = useState("");
  const [newSiteCategory] = useState<JobSourceConfig["category"]>("Direct Company");

  const { data } = useQuery<{ sources: JobSourceConfig[] }>({
    queryKey: ["sources"],
    queryFn: async () => {
      const res = await fetch("/api/sources");
      return res.json();
    }
  });

  useEffect(() => {
    if (data?.sources) {
      setSources(data.sources);
    }
  }, [data]);

  const saveSourcesMutation = useMutation({
    mutationFn: async (updated: JobSourceConfig[]) => {
      const res = await fetch("/api/sources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updated)
      });
      return res.json();
    },
    onSuccess: () => {
      setSaveSuccess(true);
      queryClient.invalidateQueries({ queryKey: ["sources"] });
      setTimeout(() => setSaveSuccess(false), 3000);
    }
  });

  const handleToggleSource = (id: string) => {
    const updated = sources.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s));
    setSources(updated);
    saveSourcesMutation.mutate(updated);
  };

  const handleAddCustomSite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSiteName.trim() || !newSiteDomain.trim()) return;

    const cleanDomain = newSiteDomain
      .trim()
      .replace(/^https?:\/\//i, "")
      .replace(/\/.*$/, "");

    const newSource: JobSourceConfig = {
      id: "custom-" + Date.now().toString(36),
      name: newSiteName.trim(),
      domain: cleanDomain,
      siteQuery: `site:${cleanDomain}`,
      category: newSiteCategory,
      enabled: true,
      isCustom: true,
      description: `Custom job search target: ${cleanDomain}`
    };

    const updated = [...sources, newSource];
    setSources(updated);
    saveSourcesMutation.mutate(updated);

    setNewSiteName("");
    setNewSiteDomain("");
  };

  const handleDeleteSource = (id: string) => {
    const updated = sources.filter((s) => s.id !== id);
    setSources(updated);
    saveSourcesMutation.mutate(updated);
  };

  const handleRunDiscoveryForSources = async () => {
    setIsDiscovering(true);
    try {
      const res = await fetch("/api/jobs/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 20 })
      });
      const resData = await res.json();
      if (resData.success) {
        queryClient.invalidateQueries({ queryKey: ["jobs"] });
        router.push("/discover");
      }
    } catch (err) {
      console.error("Discovery error:", err);
    } finally {
      setIsDiscovering(false);
    }
  };

  const enabledCount = sources.filter((s) => s.enabled).length;
  const isGlobalEnabled = sources.some((s) => s.domain === "*" && s.enabled);

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-8 animate-fade-in">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <Globe className="h-6 w-6 text-blue-400" />
            Target Job Sites & Portals
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Choose which job boards and company career portals the AI hunter searches. If you select specific platforms (like LinkedIn & Next Ventures), the engine will strictly search only those websites.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {saveSuccess && (
            <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" />
              Settings Saved
            </span>
          )}
          <button
            onClick={handleRunDiscoveryForSources}
            disabled={isDiscovering}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold shadow-md shadow-blue-500/25 transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isDiscovering ? "animate-spin" : ""}`} />
            <span>{isDiscovering ? "Searching Active Targets..." : "Discover from Selected Sites"}</span>
          </button>
        </div>
      </div>

      {/* Mode Notice Banner */}
      <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-blue-500/20 border border-blue-400/40 flex items-center justify-center text-blue-400 shrink-0">
            <Globe className="h-4 w-4" />
          </div>
          <div className="text-xs">
            <div className="font-bold text-white">
              {isGlobalEnabled
                ? "Global Internet Search Active"
                : `Targeted Discovery Active (${enabledCount} selected)`}
            </div>
            <p className="text-slate-300 mt-0.5">
              {isGlobalEnabled
                ? "The AI agent will search open web, ATS systems, and job boards worldwide."
                : `Discovery will strictly search ONLY the ${enabledCount} enabled platforms below.`}
            </p>
          </div>
        </div>
      </div>

      {/* Add Custom Company Portal Form */}
      <div className="p-5 rounded-2xl bg-slate-900 [data-theme=light]:bg-white border border-slate-800 [data-theme=light]:border-slate-200 space-y-4 shadow-md">
        <h2 className="text-sm font-bold text-slate-200 flex items-center gap-2">
          <Plus className="h-4 w-4 text-blue-400" />
          Add Custom Job Site or Target Company Career Page
        </h2>
        <form onSubmit={handleAddCustomSite} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-4">
            <label className="text-xs text-slate-400 block mb-1">Platform / Company Name</label>
            <input
              type="text"
              value={newSiteName}
              onChange={(e) => setNewSiteName(e.target.value)}
              placeholder="e.g. Next Ventures, Google Careers, Micro1"
              required
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="sm:col-span-5">
            <label className="text-xs text-slate-400 block mb-1">Website Domain / Career URL</label>
            <input
              type="text"
              value={newSiteDomain}
              onChange={(e) => setNewSiteDomain(e.target.value)}
              placeholder="e.g. next-ventures.com, micro1.ai, turing.com"
              required
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="sm:col-span-3 flex items-end">
            <button
              type="submit"
              className="w-full px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md shadow-blue-500/20 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Target Site
            </button>
          </div>
        </form>
      </div>

      {/* Sources Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-200 tracking-tight">
            Configured Search Platforms ({sources.length})
          </h2>
          <span className="text-xs text-slate-400">Toggle switches to enable or disable sources</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {sources.map((source) => (
            <div
              key={source.id}
              className={`p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                source.enabled
                  ? "bg-slate-900/90 border-slate-700/80 shadow-sm"
                  : "bg-slate-950/60 border-slate-800/60 opacity-60"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div>
                    <h3 className="font-bold text-slate-100 text-sm flex items-center gap-1.5">
                      {source.name}
                      {source.isCustom && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 font-normal">
                          Custom
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-blue-400 font-mono mt-0.5">{source.domain}</p>
                  </div>

                  {/* Toggle Switch */}
                  <button
                    onClick={() => handleToggleSource(source.id)}
                    className={`w-11 h-6 rounded-full p-1 transition-colors cursor-pointer flex items-center ${
                      source.enabled ? "bg-blue-600" : "bg-slate-800"
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white transition-transform ${
                        source.enabled ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed mb-3">
                  {source.description || `Searches career listings on ${source.domain}`}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-800/70 flex items-center justify-between text-[11px] text-slate-400">
                <span className="px-2 py-0.5 rounded bg-slate-800/80 border border-slate-700/60 text-slate-300">
                  {source.category}
                </span>

                {source.isCustom && (
                  <button
                    onClick={() => handleDeleteSource(source.id)}
                    className="text-slate-500 hover:text-rose-400 p-1 transition-colors cursor-pointer"
                    title="Remove custom site"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
