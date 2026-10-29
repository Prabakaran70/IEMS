"use client";

import React from "react";
import Link from "next/link";
import { AlertCircle } from "lucide-react";

export interface LeaveBreakdown {
  casual: number;
  sick: number;
  privilege: number;
  other: number;
}

interface LeaveSummaryChartProps {
  totalLeaves: number;
  breakdown: LeaveBreakdown;
  hasRealData: boolean;
}

export function LeaveSummaryChart({
  totalLeaves,
  breakdown,
  hasRealData,
}: LeaveSummaryChartProps) {
  // SVG Donut calculation
  const size = 160;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2; // radius = 69
  const circumference = 2 * Math.PI * radius; // approx 433.54

  // Categories configuration matching Rupeeapex brand palette
  const categories = [
    {
      label: "Casual Leave",
      count: breakdown.casual,
      color: "#004D29", // Primary 900
    },
    {
      label: "Sick Leave",
      count: breakdown.sick,
      color: "#1E9A5A", // Primary 500
    },
    {
      label: "Privilege Leave",
      count: breakdown.privilege,
      color: "#FFD200", // Accent 500
    },
    {
      label: "Other Leave",
      count: breakdown.other,
      color: "#A9D8BC", // Primary 200
    },
  ];

  // Calculate slice stroke offsets
  let accumulatedOffset = 0;
  const slices = categories.map((cat) => {
    const fraction = totalLeaves > 0 ? cat.count / totalLeaves : 0;
    const strokeDash = fraction * circumference;
    const offset = accumulatedOffset;
    accumulatedOffset += strokeDash;

    return {
      ...cat,
      strokeDasharray: `${strokeDash} ${circumference - strokeDash}`,
      strokeDashoffset: -offset,
    };
  });

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 md:p-6 shadow-xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-[#F1F3F5]">
        <div>
          <h3 className="text-base font-bold text-[#111827]">Leave Summary</h3>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Breakdown of active leaves by approved policy categories
          </p>
        </div>
        <Link
          href="/leaves"
          className="text-xs font-semibold text-[#006837] hover:underline"
        >
          View All
        </Link>
      </div>

      {/* Body: Donut Chart on Left, Legend on Right */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-6 my-auto py-4">
        {/* Donut Chart Container */}
        <div className="relative w-40 h-40 shrink-0 flex items-center justify-center">
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="transform -rotate-90"
          >
            {/* Background Track Circle */}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="#F1F3F5"
              strokeWidth={strokeWidth}
            />

            {/* Slices when real data is available */}
            {hasRealData &&
              totalLeaves > 0 &&
              slices.map((slice, i) => {
                if (slice.count === 0) return null;
                return (
                  <circle
                    key={`slice-${i}`}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={slice.strokeDasharray}
                    strokeDashoffset={slice.strokeDashoffset}
                    strokeLinecap="butt"
                    className="transition-all duration-500"
                  />
                );
              })}
          </svg>

          {/* Donut Center Text */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center select-none pointer-events-none">
            <span className="text-xs font-medium text-[#6B7280]">Total</span>
            <span className="text-2xl font-bold tracking-tight text-[#111827] tabular-nums mt-0.5">
              {totalLeaves}
            </span>
          </div>
        </div>

        {/* Legend / Category List on Right */}
        <div className="space-y-3.5 flex-1 w-full max-w-xs">
          {categories.map((cat, i) => (
            <div
              key={`cat-${i}`}
              className="flex items-center justify-between text-xs"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: cat.color }}
                />
                <span className="font-medium text-[#374151]">{cat.label}</span>
              </div>
              <span className="font-bold text-[#111827] tabular-nums">
                {cat.count}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Empty State Banner if no records in the database */}
      {!hasRealData && (
        <div className="mt-2 pt-3 border-t border-[#F1F3F5] text-center">
          <p className="text-xs text-[#6B7280]">
            No leave data available for this period.
          </p>
        </div>
      )}

      {hasRealData && (
        <div className="mt-2 pt-3 border-t border-[#F1F3F5] flex items-center justify-between text-[11px] text-[#6B7280]">
          <span>Company-wide policy distribution</span>
          <span className="font-semibold text-[#006837]">Live Records</span>
        </div>
      )}
    </div>
  );
}
