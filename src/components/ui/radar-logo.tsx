"use client";

import React from "react";

interface RadarLogoProps {
  className?: string;
  size?: number;
}

export function RadarLogo({ className = "h-6 w-6", size }: RadarLogoProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      width={size}
      height={size}
      aria-label="JobRadar Logo"
    >
      <defs>
        <radialGradient id="radar-glow-grad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="radar-sweep-beam" x1="24" y1="24" x2="42" y2="10" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.8" />
          <stop offset="60%" stopColor="#06b6d4" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Background Soft Radar Screen */}
      <circle cx="24" cy="24" r="21" fill="url(#radar-glow-grad)" />

      {/* Concentric Range Rings */}
      <circle cx="24" cy="24" r="21" stroke="currentColor" strokeWidth="1.75" strokeOpacity="0.45" />
      <circle cx="24" cy="24" r="14" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.35" strokeDasharray="3 3" />
      <circle cx="24" cy="24" r="7" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.45" />

      {/* Scope Crosshair Lines */}
      <line x1="24" y1="3" x2="24" y2="45" stroke="currentColor" strokeWidth="1" strokeOpacity="0.3" strokeDasharray="2 2" />
      <line x1="3" y1="24" x2="45" y2="24" stroke="currentColor" strokeWidth="1" strokeOpacity="0.3" strokeDasharray="2 2" />

      {/* Sweeping Radar Arc Sector */}
      <path
        d="M24 24 L42 12 A21 21 0 0 0 24 3 Z"
        fill="url(#radar-sweep-beam)"
      />

      {/* Radar Sweep Leading Edge Beam */}
      <line x1="24" y1="24" x2="42" y2="12" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />

      {/* Center Radar Antenna Origin */}
      <circle cx="24" cy="24" r="2.5" fill="#38bdf8" />
      <circle cx="24" cy="24" r="4.5" stroke="#38bdf8" strokeWidth="0.8" strokeOpacity="0.7" />

      {/* Discovered Job Target Blip 1 (Emerald - Top Right) */}
      <circle cx="34" cy="16" r="2.2" fill="#10b981" />
      <circle cx="34" cy="16" r="4" stroke="#10b981" strokeWidth="0.8" strokeOpacity="0.6" className="animate-ping" style={{ animationDuration: "2.5s" }} />

      {/* Discovered Job Target Blip 2 (Cyan - Bottom Left) */}
      <circle cx="14" cy="31" r="1.6" fill="#38bdf8" opacity="0.9" />
    </svg>
  );
}
