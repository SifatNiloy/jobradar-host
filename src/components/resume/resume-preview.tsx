"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ResumeDocument } from "@/types/resume";
import { MM_TO_PX, PAPER_MM, ResumePaper } from "./resume-paper";

export interface PageMeasure {
  pages: number;
  /** How full the last page is, 0–1. */
  lastPageFill: number;
  /** Pixels of content beyond the first page (0 when it fits on one page). */
  overflowPx: number;
}

/**
 * Pushes blocks that would straddle a page boundary (or start a forced new page) down to the next
 * page, the way the printed PDF does, and returns the total content height.
 */
function paginate(paper: HTMLElement, marginPx: number, pageContent: number): number {
  const blocks = Array.from(paper.querySelectorAll<HTMLElement>("[data-block]"));
  for (const el of blocks) el.style.paddingTop = "";

  const paperRect = paper.getBoundingClientRect();
  const scale = paper.offsetWidth ? paperRect.width / paper.offsetWidth : 1;
  const topOf = (el: Element) => (el.getBoundingClientRect().top - paperRect.top) / scale - marginPx;
  const bottomOf = (el: Element) => (el.getBoundingClientRect().bottom - paperRect.top) / scale - marginPx;

  for (const el of blocks) {
    // A section's first item travels with its heading, so it is handled by the section itself.
    if (el.dataset.first !== undefined) continue;
    const top = topOf(el);
    const first = el.dataset.block === "section" ? el.querySelector("[data-first]") : null;
    const height = (first ? bottomOf(first) : bottomOf(el)) - top;
    const page = Math.floor((top + 0.5) / pageContent);
    const nextPage = (page + 1) * pageContent;
    const forced = el.dataset.break === "1" && top - page * pageContent > 1;
    if (forced || (height <= pageContent && top + height > nextPage + 0.5)) {
      el.style.paddingTop = `${nextPage - top}px`;
    }
  }

  const last = paper.lastElementChild;
  return last ? Math.max(0, bottomOf(last)) : 0;
}

/**
 * Live preview at paper size. Scales to fit its container (or a fixed zoom), counts pages and
 * draws a dashed guide where each new page starts.
 */
export function ResumePreview({
  doc,
  zoom = "fit",
  onMeasure,
}: {
  doc: ResumeDocument;
  zoom?: "fit" | number;
  onMeasure?: (m: PageMeasure) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);

  const paper = PAPER_MM[doc.design.paper];
  const paperW = paper.w * MM_TO_PX;
  const paperH = paper.h * MM_TO_PX;
  const marginPx = doc.design.marginY * MM_TO_PX;
  const pageContent = paperH - marginPx * 2;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setContainerWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const el = paperRef.current;
    if (!el) return;
    const measure = () => setContentHeight(paginate(el, marginPx, pageContent));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [doc, marginPx, pageContent]);

  const pages = Math.max(1, Math.ceil((contentHeight - 1) / pageContent));
  const lastFill = contentHeight <= 0 ? 0 : (contentHeight - (pages - 1) * pageContent) / pageContent;

  const onMeasureRef = useRef(onMeasure);
  useEffect(() => {
    onMeasureRef.current = onMeasure;
  });
  useEffect(() => {
    onMeasureRef.current?.({ pages, lastPageFill: lastFill, overflowPx: Math.max(0, contentHeight - pageContent) });
  }, [pages, lastFill, contentHeight, pageContent]);

  const scale = zoom === "fit" ? (containerWidth > 0 ? Math.min(1.25, (containerWidth - 32) / paperW) : 0.6) : zoom;
  const sheetHeight = Math.max(paperH, contentHeight + marginPx * 2);

  return (
    <div ref={containerRef} className="w-full">
      <div className="mx-auto" style={{ width: paperW * scale, height: sheetHeight * scale }}>
        <div style={{ transform: `scale(${scale})`, transformOrigin: "top left", width: paperW, position: "relative" }}>
          <div className="shadow-[0_2px_24px_rgba(0,0,0,0.35)] ring-1 ring-black/5">
            <ResumePaper ref={paperRef} doc={doc} />
          </div>
          {Array.from({ length: pages - 1 }, (_, i) => {
            const top = marginPx + (i + 1) * pageContent;
            return (
              <div key={i} className="pointer-events-none absolute inset-x-0" style={{ top }} aria-hidden>
                <div className="border-t-2 border-dashed border-rose-400/80" />
                <span className="absolute right-2 -translate-y-full rounded-t bg-rose-500 px-2 py-0.5 text-[11px] font-semibold text-white">
                  Page {i + 2}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
