"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Page numbers with ellipses, e.g. 1 … 4 5 6 … 20 */
export function pageWindow(current: number, total: number, siblings = 1): (number | "gap")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | "gap")[] = [1];
  const start = Math.max(2, current - siblings);
  const end = Math.min(total - 1, current + siblings);
  if (start > 2) pages.push("gap");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push("gap");
  pages.push(total);
  return pages;
}

export interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  total?: number;
  pageSize?: number;
  pageSizes?: readonly number[];
  onPageSizeChange?: (size: number) => void;
  itemLabel?: string;
  className?: string;
  compact?: boolean;
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  total,
  pageSize,
  pageSizes,
  onPageSizeChange,
  itemLabel = "results",
  className,
  compact,
}: PaginationProps) {
  const [jump, setJump] = useState("");
  const go = (p: number) => onPageChange(Math.min(totalPages, Math.max(1, p)));
  const from = total && pageSize ? (page - 1) * pageSize + 1 : 0;
  const to = total && pageSize ? Math.min(total, page * pageSize) : 0;

  const navButton =
    "inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-sm font-medium transition-colors disabled:opacity-40 disabled:pointer-events-none";

  return (
    <nav
      aria-label="Pagination"
      className={cn("flex flex-col items-center justify-between gap-3 sm:flex-row", className)}
    >
      <div className="text-xs text-fg-muted order-2 sm:order-1">
        {total !== undefined && pageSize ? (
          total === 0 ? (
            <>No {itemLabel}</>
          ) : (
            <>
              Showing <span className="font-medium text-fg">{from.toLocaleString()}</span>–
              <span className="font-medium text-fg">{to.toLocaleString()}</span> of{" "}
              <span className="font-medium text-fg">{total.toLocaleString()}</span> {itemLabel}
            </>
          )
        ) : (
          <>
            Page {page} of {totalPages}
          </>
        )}
      </div>

      <div className="flex items-center gap-1 order-1 sm:order-2">
        <button
          type="button"
          className={cn(navButton, "text-fg-muted hover:bg-surface-2 hover:text-fg")}
          onClick={() => go(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
          {!compact && <span className="ml-1 hidden sm:inline">Prev</span>}
        </button>

        {!compact &&
          pageWindow(page, totalPages).map((p, i) =>
            p === "gap" ? (
              <span key={`gap-${i}`} className="px-1 text-fg-subtle select-none">
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => go(p)}
                aria-current={p === page ? "page" : undefined}
                className={cn(
                  navButton,
                  p === page ? "bg-accent text-accent-fg" : "text-fg-muted hover:bg-surface-2 hover:text-fg"
                )}
              >
                {p}
              </button>
            )
          )}

        {compact && (
          <span className="px-2 text-xs text-fg-muted tabular-nums">
            {page} / {totalPages}
          </span>
        )}

        <button
          type="button"
          className={cn(navButton, "text-fg-muted hover:bg-surface-2 hover:text-fg")}
          onClick={() => go(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
        >
          {!compact && <span className="mr-1 hidden sm:inline">Next</span>}
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="flex items-center gap-3 order-3 text-xs text-fg-muted">
        {totalPages > 7 && !compact && (
          <form
            className="hidden items-center gap-1.5 md:flex"
            onSubmit={(e) => {
              e.preventDefault();
              const n = parseInt(jump, 10);
              if (!Number.isNaN(n)) go(n);
              setJump("");
            }}
          >
            <span>Go to</span>
            <input
              value={jump}
              onChange={(e) => setJump(e.target.value.replace(/\D/g, ""))}
              inputMode="numeric"
              aria-label="Go to page"
              className="h-7 w-12 rounded-md border border-line bg-surface px-1.5 text-center text-xs text-fg focus:border-accent focus:outline-none"
            />
          </form>
        )}
        {pageSizes && onPageSizeChange && pageSize && (
          <label className="flex items-center gap-1.5">
            <span>Per page</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="h-7 rounded-md border border-line bg-surface px-1.5 text-xs text-fg focus:border-accent focus:outline-none"
            >
              {pageSizes.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </nav>
  );
}
