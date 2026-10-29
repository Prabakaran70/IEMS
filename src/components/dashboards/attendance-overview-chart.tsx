"use client";

import React, { useState } from "react";
import { ChevronDown, Calendar, AlertCircle } from "lucide-react";

export interface AttendanceDayData {
  day: string; // e.g., "Mon", "Tue"
  dateLabel: string; // e.g., "26 Oct"
  present: number;
  absent: number;
  onLeave: number;
}

interface AttendanceOverviewChartProps {
  data: AttendanceDayData[];
  maxScale?: number;
  hasRealData: boolean;
}

export function AttendanceOverviewChart({
  data,
  maxScale = 10,
  hasRealData,
}: AttendanceOverviewChartProps) {
  const [selectedFilter, setSelectedFilter] = useState<"This Week" | "This Month">("This Week");
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  // SVG dimensions
  const svgWidth = 640;
  const svgHeight = 240;
  const paddingLeft = 45;
  const paddingRight = 25;
  const paddingTop = 25;
  const paddingBottom = 40;

  const chartWidth = svgWidth - paddingLeft - paddingRight;
  const chartHeight = svgHeight - paddingTop - paddingBottom;

  // Determine maximum scale value for Y axis (round up nicely)
  const highestValue = Math.max(
    ...data.map((d) => Math.max(d.present, d.absent, d.onLeave)),
    maxScale,
    1
  );

  // Calculate nice round upper bound
  const getNiceMax = (val: number) => {
    if (val <= 5) return 5;
    if (val <= 10) return 10;
    if (val <= 25) return 25;
    if (val <= 50) return 50;
    if (val <= 100) return 100;
    if (val <= 300) return 300;
    if (val <= 600) return 600;
    if (val <= 900) return 900;
    if (val <= 1200) return 1200;
    return Math.ceil(val / 100) * 100;
  };

  const yMax = getNiceMax(highestValue);
  const yTicks = [0, yMax * 0.25, yMax * 0.5, yMax * 0.75, yMax];

  // Helper to map index to X coordinate
  const getX = (index: number) => {
    if (data.length <= 1) return paddingLeft + chartWidth / 2;
    return paddingLeft + (index / (data.length - 1)) * chartWidth;
  };

  // Helper to map count to Y coordinate
  const getY = (val: number) => {
    return paddingTop + chartHeight - (val / yMax) * chartHeight;
  };

  // Build Catmull-Rom spline path string through points
  const buildSmoothPath = (points: { x: number; y: number }[]) => {
    if (points.length === 0) return "";
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

    let path = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[Math.max(i - 1, 0)];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[Math.min(i + 2, points.length - 1)];

      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;

      path += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
    }
    return path;
  };

  const presentPoints = data.map((d, i) => ({ x: getX(i), y: getY(d.present) }));
  const absentPoints = data.map((d, i) => ({ x: getX(i), y: getY(d.absent) }));
  const onLeavePoints = data.map((d, i) => ({ x: getX(i), y: getY(d.onLeave) }));

  const presentPath = buildSmoothPath(presentPoints);
  const absentPath = buildSmoothPath(absentPoints);
  const onLeavePath = buildSmoothPath(onLeavePoints);

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 md:p-6 shadow-xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-[#F1F3F5]">
        <div>
          <h3 className="text-base font-bold text-[#111827]">Attendance Overview</h3>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Real-time tracking of daily employee presence, absence, and approved leaves
          </p>
        </div>

        {/* Filter Dropdown */}
        <div className="relative inline-block">
          <button
            type="button"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-[#374151] hover:bg-[#F7F8FA] transition-colors"
          >
            <span>{selectedFilter}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#6B7280]" />
          </button>
        </div>
      </div>

      {/* Chart Canvas Area */}
      <div className="relative mt-4 w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-auto overflow-visible select-none"
        >
          {/* Grid lines and Y labels */}
          {yTicks.map((tick, i) => {
            const y = getY(tick);
            return (
              <g key={`ytick-${i}`}>
                <line
                  x1={paddingLeft}
                  x2={svgWidth - paddingRight}
                  y1={y}
                  y2={y}
                  stroke="#F1F3F5"
                  strokeWidth="1"
                />
                <text
                  x={paddingLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="text-[10px] font-mono fill-[#6B7280]"
                >
                  {tick >= 1000 ? `${(tick / 1000).toFixed(tick % 1000 === 0 ? 0 : 1)}k` : tick}
                </text>
              </g>
            );
          })}

          {/* X Axis Labels */}
          {data.map((d, i) => {
            const x = getX(i);
            return (
              <g key={`xlabel-${i}`}>
                <text
                  x={x}
                  y={svgHeight - 12}
                  textAnchor="middle"
                  className="text-[11px] font-medium fill-[#6B7280]"
                >
                  {d.day}
                </text>
              </g>
            );
          })}

          {/* If there is real data, draw the curves and dots */}
          {hasRealData && (
            <>
              {/* Lines */}
              <path
                d={absentPath}
                fill="none"
                stroke="#4B5563"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="transition-all duration-300"
              />
              <path
                d={onLeavePath}
                fill="none"
                stroke="#FFD200"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="transition-all duration-300"
              />
              <path
                d={presentPath}
                fill="none"
                stroke="#006837"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="transition-all duration-300"
              />

              {/* Data points */}
              {data.map((d, i) => {
                const ptX = getX(i);
                return (
                  <g key={`dots-${i}`}>
                    {/* Absent Dot */}
                    <circle
                      cx={ptX}
                      cy={getY(d.absent)}
                      r={hoveredIndex === i ? "5" : "3.5"}
                      fill="#4B5563"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                      className="transition-all"
                    />
                    {/* On Leave Dot */}
                    <circle
                      cx={ptX}
                      cy={getY(d.onLeave)}
                      r={hoveredIndex === i ? "5" : "3.5"}
                      fill="#FFD200"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                      className="transition-all"
                    />
                    {/* Present Dot */}
                    <circle
                      cx={ptX}
                      cy={getY(d.present)}
                      r={hoveredIndex === i ? "5.5" : "4"}
                      fill="#006837"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                      className="transition-all"
                    />

                    {/* Invisible hover capture column */}
                    <rect
                      x={ptX - chartWidth / (data.length * 2)}
                      y={paddingTop}
                      width={chartWidth / data.length}
                      height={chartHeight}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIndex(i)}
                      onMouseLeave={() => setHoveredIndex(null)}
                    />
                  </g>
                );
              })}
            </>
          )}
        </svg>

        {/* Empty state overlay if no real data in the database */}
        {!hasRealData && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/75 backdrop-blur-[1px] rounded-xl text-center p-4">
            <div className="w-10 h-10 rounded-full bg-[#F1F3F5] border border-[#E5E7EB] flex items-center justify-center mx-auto mb-2 text-[#6B7280]">
              <Calendar className="w-5 h-5 text-[#6B7280]" />
            </div>
            <p className="font-bold text-xs text-[#111827]">
              No attendance data available for this period.
            </p>
            <p className="text-[11px] text-[#6B7280] mt-0.5 max-w-sm">
              Live attendance logs will plot here automatically as employees check in across branch geofences.
            </p>
          </div>
        )}

        {/* Hover Tooltip Card */}
        {hasRealData && hoveredIndex !== null && data[hoveredIndex] && (
          <div
            className="absolute z-10 bg-[#111827] text-white p-2.5 rounded-lg shadow-lg text-[11px] pointer-events-none transform -translate-x-1/2 -translate-y-full transition-all"
            style={{
              left: `${(getX(hoveredIndex) / svgWidth) * 100}%`,
              top: `${Math.min(
                getY(data[hoveredIndex].present),
                getY(data[hoveredIndex].onLeave)
              )}px`,
            }}
          >
            <p className="font-bold border-b border-gray-700 pb-1 mb-1.5 text-gray-200">
              {data[hoveredIndex].day} ({data[hoveredIndex].dateLabel})
            </p>
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-1.5 text-xs text-[#A9D8BC]">
                  <span className="w-2 h-2 rounded-full bg-[#006837]" />
                  Present:
                </span>
                <span className="font-bold font-mono">{data[hoveredIndex].present}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-1.5 text-xs text-gray-300">
                  <span className="w-2 h-2 rounded-full bg-[#4B5563]" />
                  Absent:
                </span>
                <span className="font-bold font-mono">{data[hoveredIndex].absent}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-1.5 text-xs text-[#FFF1B8]">
                  <span className="w-2 h-2 rounded-full bg-[#FFD200]" />
                  On Leave:
                </span>
                <span className="font-bold font-mono">{data[hoveredIndex].onLeave}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-6 mt-4 pt-3 border-t border-[#F1F3F5] text-xs">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#006837]" />
          <span className="font-medium text-[#374151]">Present</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#4B5563]" />
          <span className="font-medium text-[#374151]">Absent</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#FFD200]" />
          <span className="font-medium text-[#374151]">On Leave</span>
        </div>
      </div>
    </div>
  );
}
