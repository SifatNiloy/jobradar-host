"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  className = ""
}: PaginationProps) {
  // Generate page numbers with smart ellipsis matching the visual style
  const getPageNumbers = () => {
    const total = Math.max(1, totalPages);
    const pages: (number | string)[] = [];

    if (total <= 7) {
      for (let i = 1; i <= total; i++) {
        pages.push(i);
      }
    } else {
      if (currentPage <= 3) {
        pages.push(1, 2, 3, 4, "...", total - 1, total);
      } else if (currentPage >= total - 2) {
        pages.push(1, 2, "...", total - 3, total - 2, total - 1, total);
      } else {
        pages.push(1, "...", currentPage - 1, currentPage, currentPage + 1, "...", total);
      }
    }

    return pages;
  };

  const pages = getPageNumbers();

  return (
    <div className={`flex items-center justify-center gap-2 py-4 select-none ${className}`}>
      {/* Previous Button */}
      <button
        onClick={() => onPageChange(Math.max(1, currentPage - 1))}
        disabled={currentPage <= 1}
        className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl bg-slate-800/80 hover:bg-slate-700/80 disabled:opacity-30 disabled:hover:bg-slate-800/80 text-slate-300 disabled:text-slate-600 border border-slate-700/60 flex items-center justify-center transition-all duration-150 cursor-pointer disabled:cursor-not-allowed shadow-sm"
        aria-label="Previous Page"
      >
        <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
      </button>

      {/* Page Numbers */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {pages.map((p, idx) => {
          if (p === "...") {
            return (
              <span
                key={`ellipsis-${idx}`}
                className="h-10 w-8 sm:h-11 sm:w-9 flex items-center justify-center text-slate-500 font-bold text-sm tracking-widest"
              >
                ...
              </span>
            );
          }

          const pageNum = p as number;
          const isActive = pageNum === currentPage;

          return (
            <button
              key={`page-${pageNum}`}
              onClick={() => onPageChange(pageNum)}
              className={`h-10 w-10 sm:h-11 sm:w-11 rounded-2xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer flex items-center justify-center ${
                isActive
                  ? "bg-[#2563eb] text-white shadow-lg shadow-blue-500/40 border border-blue-400/50 scale-105"
                  : "bg-slate-800/80 hover:bg-slate-700/90 text-slate-300 hover:text-white border border-slate-700/60 shadow-sm"
              }`}
            >
              {pageNum}
            </button>
          );
        })}
      </div>

      {/* Next Button */}
      <button
        onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
        disabled={currentPage >= totalPages}
        className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl bg-slate-800/80 hover:bg-slate-700/80 disabled:opacity-30 disabled:hover:bg-slate-800/80 text-slate-300 disabled:text-slate-600 border border-slate-700/60 flex items-center justify-center transition-all duration-150 cursor-pointer disabled:cursor-not-allowed shadow-sm"
        aria-label="Next Page"
      >
        <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
      </button>
    </div>
  );
}
