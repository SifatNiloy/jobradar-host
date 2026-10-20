"use client";

import React from "react";

interface FormattedMessageProps {
  content: string;
}

export function FormattedMessage({ content }: FormattedMessageProps) {
  // Parse inline styles: bold (**text**), inline code (`code`), and italics (*text*)
  const renderInline = (text: string) => {
    const parts: React.ReactNode[] = [];
    let remaining = text;
    let keyIdx = 0;

    while (remaining.length > 0) {
      // 1. Bold: **text**
      const boldMatch = remaining.match(/\*\*(.+?)\*\*/);
      // 2. Inline code: `code`
      const codeMatch = remaining.match(/`([^`]+)`/);

      // Find earliest match
      let firstMatch: { type: "bold" | "code"; index: number; length: number; content: string } | null = null;

      if (boldMatch && boldMatch.index !== undefined) {
        firstMatch = {
          type: "bold",
          index: boldMatch.index,
          length: boldMatch[0].length,
          content: boldMatch[1],
        };
      }

      if (codeMatch && codeMatch.index !== undefined) {
        if (!firstMatch || codeMatch.index < firstMatch.index) {
          firstMatch = {
            type: "code",
            index: codeMatch.index,
            length: codeMatch[0].length,
            content: codeMatch[1],
          };
        }
      }

      if (!firstMatch) {
        parts.push(remaining);
        break;
      }

      // Add text before match
      if (firstMatch.index > 0) {
        parts.push(remaining.slice(0, firstMatch.index));
      }

      // Add styled component
      if (firstMatch.type === "bold") {
        parts.push(
          <strong key={`b-${keyIdx++}`} className="font-semibold text-white">
            {firstMatch.content}
          </strong>
        );
      } else if (firstMatch.type === "code") {
        parts.push(
          <code key={`c-${keyIdx++}`} className="px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 font-mono text-[11px]">
            {firstMatch.content}
          </code>
        );
      }

      remaining = remaining.slice(firstMatch.index + firstMatch.length);
    }

    return parts;
  };

  // Split lines into blocks
  const lines = content.split("\n");
  const blocks: React.ReactNode[] = [];
  let blockIdx = 0;
  let inCodeBlock = false;
  let codeBlockBuffer: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Code block detection
    if (line.trim().startsWith("```")) {
      if (inCodeBlock) {
        blocks.push(
          <pre key={`code-${blockIdx++}`} className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-[11px] font-mono text-cyan-200 overflow-x-auto my-2 leading-relaxed">
            <code>{codeBlockBuffer.join("\n")}</code>
          </pre>
        );
        codeBlockBuffer = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
      }
      continue;
    }

    if (inCodeBlock) {
      codeBlockBuffer.push(line);
      continue;
    }

    const trimmed = line.trim();

    if (!trimmed) {
      // Empty line / paragraph separator
      blocks.push(<div key={`sp-${blockIdx++}`} className="h-2" />);
      continue;
    }

    // Headings
    if (trimmed.startsWith("### ")) {
      blocks.push(
        <h4 key={`h4-${blockIdx++}`} className="text-xs font-bold text-blue-300 uppercase tracking-wider mt-3 mb-1.5">
          {renderInline(trimmed.slice(4))}
        </h4>
      );
      continue;
    }
    if (trimmed.startsWith("#### ")) {
      blocks.push(
        <h5 key={`h5-${blockIdx++}`} className="text-xs font-semibold text-slate-200 mt-2 mb-1">
          {renderInline(trimmed.slice(5))}
        </h5>
      );
      continue;
    }

    // Blockquote
    if (trimmed.startsWith("> ")) {
      blocks.push(
        <blockquote key={`bq-${blockIdx++}`} className="border-l-2 border-blue-500/60 bg-blue-950/20 px-3 py-1.5 rounded-r-xl text-slate-300 italic text-xs my-1.5">
          {renderInline(trimmed.slice(2))}
        </blockquote>
      );
      continue;
    }

    // Bullet item (* or -)
    if (/^[\*\-]\s+/.test(trimmed)) {
      const itemText = trimmed.replace(/^[\*\-]\s+/, "");
      blocks.push(
        <div key={`li-${blockIdx++}`} className="flex items-start gap-2 text-slate-300 text-xs my-1 pl-1">
          <span className="h-1.5 w-1.5 rounded-full bg-blue-400 mt-1.5 shrink-0" />
          <span className="leading-relaxed flex-1">{renderInline(itemText)}</span>
        </div>
      );
      continue;
    }

    // Numbered item (e.g. 1. )
    const numMatch = trimmed.match(/^(\d+)\.\s+(.*)/);
    if (numMatch) {
      blocks.push(
        <div key={`num-${blockIdx++}`} className="flex items-start gap-2 text-slate-300 text-xs my-1 pl-1">
          <span className="font-mono text-[11px] font-bold text-blue-400 shrink-0">{numMatch[1]}.</span>
          <span className="leading-relaxed flex-1">{renderInline(numMatch[2])}</span>
        </div>
      );
      continue;
    }

    // Standard paragraph
    blocks.push(
      <p key={`p-${blockIdx++}`} className="text-xs text-slate-300 leading-relaxed">
        {renderInline(trimmed)}
      </p>
    );
  }

  // Handle unclosed code block if any
  if (codeBlockBuffer.length > 0) {
    blocks.push(
      <pre key={`code-end-${blockIdx++}`} className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-[11px] font-mono text-cyan-200 overflow-x-auto my-2">
        <code>{codeBlockBuffer.join("\n")}</code>
      </pre>
    );
  }

  return <div className="space-y-1">{blocks}</div>;
}
