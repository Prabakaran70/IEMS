"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  ChevronDown,
  Calendar,
  AlertCircle,
  Loader2,
  CalendarDays,
  Check,
} from "lucide-react";
import {
  getAttendanceOverviewData,
  PeriodOption,
} from "@/actions/attendance-overview";
import { ResponsiveSelect } from "@/components/ui/responsive-select";
import { ResponsiveDateInput } from "@/components/ui/responsive-date-input";

export interface AttendanceDayData {
  day: string; // e.g., "Today", "Mon", "15"
  dateLabel: string; // e.g., "23 Nov"
  present: number;
  absent: number;
  onLeave: number;
}

// Exact colors per specifications:
// Bottom section: Present -> Light Green (#4ADE80)
// Top section:    Absent  -> Amber Yellow (#FBBF24)
const ATTENDANCE_COLORS = {
  present: "#4ADE80",
  absent: "#FBBF24",
} as const;

const ATTENDANCE_PIE_COLORS = {
  present: "#006837",
  absent: "#FFD200",
} as const;

export type AttendanceFilterOption = PeriodOption;

interface AttendanceOverviewChartProps {
  data?: AttendanceDayData[];
  maxScale?: number;
  hasRealData?: boolean;
  totalEmployees?: number;
  onFilterChange?: (filter: AttendanceFilterOption) => void;
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// SVG path with rounded top corners and flat bottom
function getTopRoundedBarPath(x: number, y: number, w: number, h: number, r: number): string {
  if (h <= 0 || w <= 0) return "";
  const radius = Math.min(r, w / 2, h);
  if (radius <= 0) {
    return `M ${x} ${y + h} L ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h} Z`;
  }
  return `M ${x} ${y + h} L ${x} ${y + radius} Q ${x} ${y} ${x + radius} ${y} L ${x + w - radius} ${y} Q ${x + w} ${y} ${x + w} ${y + radius} L ${x + w} ${y + h} Z`;
}

// SVG path with flat top and flat bottom
function getFlatBarPath(x: number, y: number, w: number, h: number): string {
  if (h <= 0 || w <= 0) return "";
  return `M ${x} ${y + h} L ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h} Z`;
}

function getPieSlicePath(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number
): string {
  const startX = cx + radius * Math.cos(startAngle);
  const startY = cy + radius * Math.sin(startAngle);
  const endX = cx + radius * Math.cos(endAngle);
  const endY = cy + radius * Math.sin(endAngle);
  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;

  return `M ${cx} ${cy} L ${startX} ${startY} A ${radius} ${radius} 0 ${largeArc} 1 ${endX} ${endY} Z`;
}

function formatPercentage(value: number, total: number): string {
  return `${((value / Math.max(total, 1)) * 100).toFixed(1)}%`;
}

export function AttendanceOverviewChart({
  data: initialData,
  maxScale = 10,
  hasRealData = true,
  totalEmployees: initialTotalEmployees = 0,
  onFilterChange,
}: AttendanceOverviewChartProps) {
  // Day is selected by default as required
  const [selectedPeriod, setSelectedPeriod] = useState<AttendanceFilterOption>("Day");
  const [chartType, setChartType] = useState<"pie" | "bar">("pie");
  const [chartData, setChartData] = useState<AttendanceDayData[]>(() => {
    if (initialData && initialData.length > 0) {
      if (initialData.length > 1) {
        const todayShort = new Date().toLocaleDateString("en-GB", { weekday: "short" });
        const found = initialData.find((d) => d.day === todayShort || d.day === "Today");
        const todayPoint = found || initialData[0];
        return [
          {
            ...todayPoint,
            day: "Today",
          },
        ];
      }
      return initialData;
    }
    return [];
  });

  const [selectedPeriodLabel, setSelectedPeriodLabel] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState(false);
  const [isCustomRangeOpen, setIsCustomRangeOpen] = useState(false);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [isPieHovered, setIsPieHovered] = useState(false);

  // Month & Year picker state
  const now = new Date();
  const [pickerYear, setPickerYear] = useState<number>(now.getFullYear());
  const [pickerMonth, setPickerMonth] = useState<number>(now.getMonth() + 1); // 1-12

  // Custom range state (defaults to past 7 days)
  const defaultEndStr = now.toISOString().split("T")[0];
  const defaultStartDate = new Date(now);
  defaultStartDate.setDate(defaultStartDate.getDate() - 6);
  const defaultStartStr = defaultStartDate.toISOString().split("T")[0];
  const [customStartDate, setCustomStartDate] = useState<string>(defaultStartStr);
  const [customEndDate, setCustomEndDate] = useState<string>(defaultEndStr);

  // Summary counts
  const [summary, setSummary] = useState<{
    present: number;
    absent: number;
    totalEmployees: number;
  }>(() => {
    if (initialData && initialData.length > 0) {
      const todayShort = new Date().toLocaleDateString("en-GB", { weekday: "short" });
      const found = initialData.find((d) => d.day === todayShort || d.day === "Today");
      const point = found || initialData[0];
      return {
        present: point.present,
        absent: point.absent,
        totalEmployees: Math.max(initialTotalEmployees, point.present + point.absent),
      };
    }
    return {
      present: 0,
      absent: 0,
      totalEmployees: initialTotalEmployees,
    };
  });

  const dropdownRef = useRef<HTMLDivElement>(null);
  const monthPickerRef = useRef<HTMLDivElement>(null);
  const customRangeRef = useRef<HTMLDivElement>(null);
  const cacheRef = useRef<
    Record<
      string,
      {
        data: AttendanceDayData[];
        summary: { present: number; absent: number; totalEmployees: number };
        label?: string;
      }
    >
  >({});

  // Seed cache with Day view and Week view if initialData provided
  useEffect(() => {
    if (initialData && initialData.length > 0) {
      if (initialData.length > 1) {
        // Cache as Week
        cacheRef.current["Week---"] = {
          data: initialData,
          summary: {
            present: initialData[initialData.length - 1].present,
            absent: initialData[initialData.length - 1].absent,
            totalEmployees: Math.max(
              initialTotalEmployees,
              initialData[initialData.length - 1].present + initialData[initialData.length - 1].absent
            ),
          },
        };
      }
    }
  }, [initialData, initialTotalEmployees]);

  // Click outside listener for modals/dropdowns
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (target instanceof Element && target.closest("[data-responsive-portal]")) {
        return;
      }
      if (dropdownRef.current && !dropdownRef.current.contains(target)) {
        setIsDropdownOpen(false);
      }
      if (monthPickerRef.current && !monthPickerRef.current.contains(target)) {
        setIsMonthPickerOpen(false);
      }
      if (customRangeRef.current && !customRangeRef.current.contains(target)) {
        setIsCustomRangeOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Fetch function with client-side cache and silent background revalidation
  const loadPeriodData = useCallback(
    async (
      period: AttendanceFilterOption,
      year?: number,
      month?: number,
      startDate?: string,
      endDate?: string,
      isBackgroundRefresh = false
    ) => {
      const cacheKey = `${period}-${year || ""}-${month || ""}-${startDate || ""}-${endDate || ""}`;

      if (!isBackgroundRefresh && cacheRef.current[cacheKey]) {
        const cached = cacheRef.current[cacheKey];
        setChartData(cached.data);
        setSummary(cached.summary);
        setSelectedPeriodLabel(cached.label || "");
        setError(null);
        return;
      }

      if (!isBackgroundRefresh) {
        setIsLoading(true);
        setError(null);
      }

      try {
        const result = await getAttendanceOverviewData({
          period,
          year,
          month,
          startDate,
          endDate,
        });

        if (result.success) {
          setChartData(result.data);
          setSummary({
            present: result.summary.present,
            absent: result.summary.absent,
            totalEmployees: result.summary.totalEmployees,
          });
          setSelectedPeriodLabel(result.selectedMonthYear || "");
          setError(null);

          cacheRef.current[cacheKey] = {
            data: result.data,
            summary: {
              present: result.summary.present,
              absent: result.summary.absent,
              totalEmployees: result.summary.totalEmployees,
            },
            label: result.selectedMonthYear,
          };
        } else {
          if (!isBackgroundRefresh) {
            setError(result.error || "Failed to load attendance data");
          }
        }
      } catch (err: unknown) {
        if (!isBackgroundRefresh) {
          const msg = err instanceof Error ? err.message : "Network error";
          setError(msg);
        }
      } finally {
        if (!isBackgroundRefresh) {
          setIsLoading(false);
        }
      }
    },
    []
  );

  // Load initial "Day" data if initialData wasn't preloaded
  useEffect(() => {
    if (!initialData || initialData.length === 0) {
      loadPeriodData("Day");
    }
  }, [initialData, loadPeriodData]);

  // Handle period selection from dropdown
  const handleSelectPeriod = (period: AttendanceFilterOption) => {
    setIsDropdownOpen(false);
    setHoveredIndex(null);

    if (period === "Month") {
      setIsCustomRangeOpen(false);
      setIsMonthPickerOpen(true);
      return;
    }

    if (period === "Custom") {
      setIsMonthPickerOpen(false);
      setIsCustomRangeOpen(true);
      return;
    }

    setIsMonthPickerOpen(false);
    setIsCustomRangeOpen(false);
    setSelectedPeriod(period);
    setSelectedPeriodLabel("");

    loadPeriodData(period);

    if (onFilterChange) {
      onFilterChange(period);
    }
  };

  // Apply Month & Year filter
  const handleApplyMonthPicker = () => {
    setIsMonthPickerOpen(false);
    setSelectedPeriod("Month");
    setHoveredIndex(null);

    loadPeriodData("Month", pickerYear, pickerMonth);

    if (onFilterChange) {
      onFilterChange("Month");
    }
  };

  // Apply Custom Date Range filter
  const handleApplyCustomRange = () => {
    if (!customStartDate || !customEndDate) return;
    setIsCustomRangeOpen(false);
    setSelectedPeriod("Custom");
    setHoveredIndex(null);

    loadPeriodData("Custom", undefined, undefined, customStartDate, customEndDate);

    if (onFilterChange) {
      onFilterChange("Custom");
    }
  };

  // Auto-refresh every 30 seconds & on tab focus
  useEffect(() => {
    const refreshCurrent = () => {
      if (document.visibilityState === "visible") {
        if (selectedPeriod === "Month") {
          loadPeriodData("Month", pickerYear, pickerMonth, undefined, undefined, true);
        } else if (selectedPeriod === "Custom") {
          loadPeriodData("Custom", undefined, undefined, customStartDate, customEndDate, true);
        } else {
          loadPeriodData(selectedPeriod, undefined, undefined, undefined, undefined, true);
        }
      }
    };

    const interval = setInterval(refreshCurrent, 30000);
    window.addEventListener("focus", refreshCurrent);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", refreshCurrent);
    };
  }, [selectedPeriod, pickerYear, pickerMonth, customStartDate, customEndDate, loadPeriodData]);

  // Dimensions & layout
  const svgWidth = 640;
  const svgHeight = 240;
  const paddingLeft = 45;
  const paddingRight = 25;
  const paddingTop = 25;
  const paddingBottom = 38;

  const chartWidth = svgWidth - paddingLeft - paddingRight;
  const chartHeight = svgHeight - paddingTop - paddingBottom;
  const chartBottom = paddingTop + chartHeight;

  // Calculate Y-axis scaling based on maximum stacked total
  const highestStacked = Math.max(
    ...chartData.map((d) => d.present + d.absent),
    maxScale,
    summary.totalEmployees,
    5
  );

  const getNiceMax = (val: number) => {
    if (val <= 5) return 5;
    if (val <= 10) return 10;
    if (val <= 20) return 20;
    if (val <= 30) return 30;
    if (val <= 50) return 50;
    if (val <= 100) return 100;
    if (val <= 200) return 200;
    if (val <= 500) return 500;
    if (val <= 1000) return 1000;
    return Math.ceil(val / 100) * 100;
  };

  const yMax = getNiceMax(highestStacked);
  const yTicks = [0, yMax * 0.25, yMax * 0.5, yMax * 0.75, yMax];

  const getY = (val: number) => {
    return paddingTop + chartHeight - (val / yMax) * chartHeight;
  };

  // Stacked Bar dimensions per slot
  const numSlots = Math.max(chartData.length, 1);
  const slotWidth = chartWidth / numSlots;

  // Bar width adaptively configured based on number of days
  let barWidth: number;
  if (numSlots === 1) {
    barWidth = 52; // Spacious single bar for "Day" view
  } else if (numSlots <= 7) {
    barWidth = 38; // Clean, solid bars for "Week" view (Mon-Sun)
  } else if (numSlots <= 14) {
    barWidth = 24;
  } else if (numSlots <= 20) {
    barWidth = 16;
  } else {
    // Month views (28-31 days)
    barWidth = Math.max(8, Math.floor(slotWidth - 4));
  }

  const getSlotCenterX = (index: number) => {
    return paddingLeft + (index + 0.5) * slotWidth;
  };

  const filterOptions: AttendanceFilterOption[] = ["Day", "Week", "Month", "Custom"];
  const hasData = hasRealData && chartData.length > 0;

  // Determine whether to display X-axis label to avoid overlap on month views
  const shouldShowXLabel = (index: number) => {
    if (chartData.length <= 10) return true;
    if (chartData.length <= 16) return index % 2 === 0;
    return index === 0 || (index + 1) % 5 === 0 || index === chartData.length - 1;
  };
  const hoveredData = hoveredIndex === null ? null : chartData[hoveredIndex] || null;
  const hoveredTotal = hoveredData ? hoveredData.present + hoveredData.absent : 0;
  const hoveredBarY = hoveredData ? getY(hoveredTotal) : 0;
  const pieTotal = summary.present + summary.absent;
  const pieStartAngle = -Math.PI / 2;
  const presentEndAngle =
    pieStartAngle + (pieTotal > 0 ? (summary.present / pieTotal) * Math.PI * 2 : 0);
  const pieRadius = 82;
  const pieLabelRadius = pieRadius * 0.58;
  const getPieLabelPosition = (angle: number) => ({
    x: svgWidth / 2 + pieLabelRadius * Math.cos(angle),
    y: svgHeight / 2 + pieLabelRadius * Math.sin(angle),
  });
  const presentLabelPosition = getPieLabelPosition(
    (pieStartAngle + presentEndAngle) / 2
  );
  const absentLabelPosition = getPieLabelPosition(
    (presentEndAngle + pieStartAngle + Math.PI * 2) / 2
  );

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 md:p-6 shadow-xs flex flex-col justify-between relative">
      {/* 1. Header Area: Title & Date Filter Dropdown */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-[#F1F3F5]">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-[#111827]">Attendance Overview</h3>
            {selectedPeriodLabel && (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#E8F4ED] text-[#16A34A] border border-[#86EFAC]">
                {selectedPeriodLabel}
              </span>
            )}
          </div>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Real-time tracking of daily employee presence and absence
          </p>
        </div>

        {/* Date Filter Dropdown ("Select Period: Day / Week / Month / Custom") */}
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto relative">
          <div
            role="group"
            aria-label="Attendance chart type"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs"
          >
            <span className={chartType === "pie" ? "font-semibold text-[#006837]" : "text-[#6B7280]"}>
              Pie
            </span>
            <button
              type="button"
              role="switch"
              aria-label="Switch between pie and bar chart"
              aria-checked={chartType === "bar"}
              onClick={() => {
                setChartType((current) => (current === "pie" ? "bar" : "pie"));
                setHoveredIndex(null);
              }}
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#16A34A] focus:ring-offset-1 ${
                chartType === "bar" ? "bg-[#006837]" : "bg-[#D1D5DB]"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                  chartType === "bar" ? "translate-x-4" : "translate-x-0.5"
                }`}
              />
            </button>
            <span className={chartType === "bar" ? "font-semibold text-[#006837]" : "text-[#6B7280]"}>
              Bar
            </span>
          </div>
          <label className="text-xs font-medium text-[#6B7280] hidden sm:inline-block">
            Select Period:
          </label>
          <div className="relative inline-block" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setIsDropdownOpen((prev) => !prev)}
              disabled={isLoading}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white text-xs font-semibold text-[#374151] hover:bg-[#F7F8FA] transition-colors focus:outline-none focus:ring-1 focus:ring-[#16A34A]"
              aria-expanded={isDropdownOpen}
              aria-haspopup="true"
            >
              <CalendarDays className="w-3.5 h-3.5 text-[#16A34A]" />
              <span>
                {selectedPeriod === "Month" && selectedPeriodLabel
                  ? selectedPeriodLabel
                  : selectedPeriod === "Custom" && selectedPeriodLabel
                    ? selectedPeriodLabel
                    : selectedPeriod}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#6B7280] transition-transform duration-200 ${isDropdownOpen ? "rotate-180" : ""
                  }`}
              />
            </button>

            {/* Dropdown Menu */}
            {isDropdownOpen && (
              <div className="absolute left-0 sm:left-auto sm:right-0 mt-1 w-44 bg-white border border-[#E5E7EB] rounded-xl shadow-lg z-30 py-1 overflow-hidden">
                <div className="px-3 py-1.5 text-[10px] uppercase font-bold tracking-wider text-[#9CA3AF] border-b border-[#F1F3F5]">
                  Select Period
                </div>
                {filterOptions.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleSelectPeriod(option)}
                    className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between transition-colors ${selectedPeriod === option
                      ? "bg-[#E8F4ED] text-[#16A34A] font-semibold"
                      : "text-[#374151] hover:bg-[#F7F8FA]"
                      }`}
                  >
                    <span>{option}</span>
                    {selectedPeriod === option && (
                      <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. Month & Year Picker Popover Modal */}
      {isMonthPickerOpen && (
        <div
          ref={monthPickerRef}
          className="absolute left-3 right-3 sm:left-auto sm:right-5 top-16 z-40 bg-white border border-[#E5E7EB] rounded-2xl p-4 shadow-xl w-auto sm:w-72 animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="flex items-center justify-between pb-2 border-b border-[#F1F3F5] mb-3">
            <span className="text-xs font-bold text-[#111827]">Select Month &amp; Year</span>
            <button
              type="button"
              onClick={() => setIsMonthPickerOpen(false)}
              className="text-xs text-[#9CA3AF] hover:text-[#111827]"
            >
              ✕
            </button>
          </div>

          {/* Year Selector */}
          <div className="mb-3">
            <label className="text-[11px] font-medium text-[#6B7280] block mb-1">Year</label>
              <ResponsiveSelect
                label="Year"
              value={pickerYear}
              onChange={(e) => setPickerYear(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 border border-[#E5E7EB] rounded-lg text-xs font-medium text-[#111827] bg-white focus:outline-none focus:ring-1 focus:ring-[#16A34A]"
            >
              {[2024, 2025, 2026, 2027, 2028].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
          </ResponsiveSelect>
        </div>

            {/* Month Grid */}
      <div className="mb-4">
        <label className="text-[11px] font-medium text-[#6B7280] block mb-1">Month</label>
        <div className="grid grid-cols-3 gap-1.5">
          {MONTH_NAMES.map((m, idx) => {
            const monthNum = idx + 1;
            const isSelected = pickerMonth === monthNum;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setPickerMonth(monthNum)}
                className={`px-2 py-1.5 rounded-lg text-xs font-medium transition-colors ${isSelected
                  ? "bg-[#16A34A] text-white"
                  : "bg-[#F7F8FA] text-[#374151] hover:bg-[#E8F4ED] hover:text-[#16A34A]"
                  }`}
              >
                {m.substring(0, 3)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#F1F3F5]">
        <button
          type="button"
          onClick={() => setIsMonthPickerOpen(false)}
          className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#6B7280] hover:bg-[#F7F8FA]"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleApplyMonthPicker}
          className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#16A34A] hover:bg-[#15803D] text-white shadow-2xs"
        >
          Apply Filter
        </button>
      </div>
    </div>
  )
}

{/* 3. Custom Date Range Picker Popover Modal */ }
{
  isCustomRangeOpen && (
    <div
      ref={customRangeRef}
      className="absolute left-3 right-3 sm:left-auto sm:right-5 top-16 z-40 bg-white border border-[#E5E7EB] rounded-2xl p-4 shadow-xl w-auto sm:w-80 animate-in fade-in zoom-in-95 duration-150"
    >
      <div className="flex items-center justify-between pb-2 border-b border-[#F1F3F5] mb-3">
        <span className="text-xs font-bold text-[#111827]">Custom Date Range</span>
        <button
          type="button"
          onClick={() => setIsCustomRangeOpen(false)}
          className="text-xs text-[#9CA3AF] hover:text-[#111827]"
        >
          ✕
        </button>
      </div>

      <div className="space-y-3 mb-4">
        <div>
          <label className="text-[11px] font-medium text-[#6B7280] block mb-1">
            Start Date
          </label>
                <ResponsiveDateInput
            label="Start Date"
            value={customStartDate}
            max={customEndDate || defaultEndStr}
            onChange={(e) => setCustomStartDate(e.target.value)}
            className="w-full px-2.5 py-1.5 border border-[#E5E7EB] rounded-lg text-xs font-medium text-[#111827] bg-white focus:outline-none focus:ring-1 focus:ring-[#16A34A]"
          />
        </div>
        <div>
          <label className="text-[11px] font-medium text-[#6B7280] block mb-1">
            End Date
          </label>
                <ResponsiveDateInput
            label="End Date"
            value={customEndDate}
            min={customStartDate}
            max={defaultEndStr}
            onChange={(e) => setCustomEndDate(e.target.value)}
            className="w-full px-2.5 py-1.5 border border-[#E5E7EB] rounded-lg text-xs font-medium text-[#111827] bg-white focus:outline-none focus:ring-1 focus:ring-[#16A34A]"
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#F1F3F5]">
        <button
          type="button"
          onClick={() => setIsCustomRangeOpen(false)}
          className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#6B7280] hover:bg-[#F7F8FA]"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleApplyCustomRange}
          className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#16A34A] hover:bg-[#15803D] text-white shadow-2xs"
        >
          Apply Filter
        </button>
      </div>
    </div>
  )
}

{/* 4. Legend Positioned ABOVE the Graph (per reference image design) */ }
<div className="flex items-center justify-between mt-3 pt-1">
  <div className="flex flex-wrap items-center gap-3 sm:gap-5 text-xs">
    {/* 1. Present - Light Green (#4ADE80) at bottom */}
    <div className="flex items-center gap-2">
      <span
        className="w-3.5 h-3 rounded-[3px] shrink-0"
        style={{
          backgroundColor:
            chartType === "pie"
              ? ATTENDANCE_PIE_COLORS.present
              : ATTENDANCE_COLORS.present,
        }}
      />
      <span className="font-semibold text-[#374151]">Present</span>
      <span className="font-mono font-bold text-[#15803D] text-xs">
        ({summary.present})
      </span>
    </div>

    {/* 2. Absent - Amber Yellow (#FBBF24) at top */}
    <div className="flex items-center gap-2">
      <span
        className="w-3.5 h-3 rounded-[3px] shrink-0"
        style={{
          backgroundColor:
            chartType === "pie"
              ? ATTENDANCE_PIE_COLORS.absent
              : ATTENDANCE_COLORS.absent,
        }}
      />
      <span className="font-semibold text-[#374151]">Absent</span>
      <span className="font-mono font-bold text-[#D97706] text-xs">
        ({summary.absent})
      </span>
    </div>
  </div>
</div>

{/* 5. Chart Canvas Area */ }
<div className="relative mt-3 w-full overflow-hidden">
  {chartType === "pie" ? (
    <svg
      viewBox={`0 0 ${svgWidth} ${svgHeight}`}
      className="w-full h-auto select-none"
      role="img"
      aria-label={`Attendance pie chart: ${summary.present} present, ${summary.absent} absent`}
    >
      <title>
        Attendance distribution: {summary.present} present and {summary.absent} absent
      </title>
      {pieTotal === 0 ? (
        <>
          <circle
            cx={svgWidth / 2}
            cy={svgHeight / 2}
            r={pieRadius}
            fill="#F1F3F5"
            onMouseEnter={() => setIsPieHovered(true)}
            onMouseLeave={() => setIsPieHovered(false)}
          />
          <text
            x={svgWidth / 2}
            y={svgHeight / 2}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="#374151"
            fontSize="16"
            fontWeight="700"
          >
            0
          </text>
        </>
      ) : summary.present === 0 ? (
        <>
          <circle
            cx={svgWidth / 2}
            cy={svgHeight / 2}
            r={pieRadius}
            fill={ATTENDANCE_PIE_COLORS.absent}
            onMouseEnter={() => setIsPieHovered(true)}
            onMouseLeave={() => setIsPieHovered(false)}
          />
          <text
            x={svgWidth / 2}
            y={svgHeight / 2}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="#004D29"
            fontSize="16"
            fontWeight="700"
          >
            {summary.absent}
          </text>
        </>
      ) : summary.absent === 0 ? (
        <>
          <circle
            cx={svgWidth / 2}
            cy={svgHeight / 2}
            r={pieRadius}
            fill={ATTENDANCE_PIE_COLORS.present}
            onMouseEnter={() => setIsPieHovered(true)}
            onMouseLeave={() => setIsPieHovered(false)}
          />
          <text
            x={svgWidth / 2}
            y={svgHeight / 2}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="white"
            fontSize="16"
            fontWeight="700"
          >
            {summary.present}
          </text>
        </>
      ) : (
        <>
          <path
            d={getPieSlicePath(
              svgWidth / 2,
              svgHeight / 2,
              pieRadius,
              pieStartAngle,
              presentEndAngle
            )}
            fill={ATTENDANCE_PIE_COLORS.present}
            onMouseEnter={() => setIsPieHovered(true)}
            onMouseLeave={() => setIsPieHovered(false)}
          />
          <path
            d={getPieSlicePath(
              svgWidth / 2,
              svgHeight / 2,
              pieRadius,
              presentEndAngle,
              pieStartAngle + Math.PI * 2
            )}
            fill={ATTENDANCE_PIE_COLORS.absent}
            onMouseEnter={() => setIsPieHovered(true)}
            onMouseLeave={() => setIsPieHovered(false)}
          />
          <text
            x={presentLabelPosition.x}
            y={presentLabelPosition.y}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="white"
            fontSize="16"
            fontWeight="700"
          >
            {summary.present}
          </text>
          <text
            x={absentLabelPosition.x}
            y={absentLabelPosition.y}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="#004D29"
            fontSize="16"
            fontWeight="700"
          >
            {summary.absent}
          </text>
        </>
      )}
    </svg>
  ) : (
  <svg
    viewBox={`0 0 ${svgWidth} ${svgHeight}`}
    className="w-full h-auto overflow-visible select-none"
  >
    {/* Horizontal grid lines and Y-axis values */}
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
    {chartData.map((d, i) => {
      if (!shouldShowXLabel(i)) return null;
      const x = getSlotCenterX(i);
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

    {/* Stacked Vertical Bars (One bar per day, Present at bottom, Absent at top) */}
    {hasData && (
      <>
        {/* Subtle hover background highlight per slot */}
        {chartData.map((_, i) => {
          if (hoveredIndex !== i) return null;
          const slotX = paddingLeft + i * slotWidth;
          return (
            <rect
              key={`hover-bg-${i}`}
              x={slotX + 2}
              y={paddingTop}
              width={Math.max(slotWidth - 4, 1)}
              height={chartHeight}
              fill="#F3F4F6"
              opacity="0.6"
              rx="4"
            />
          );
        })}

        {/* Stacked Bars with Numbers inside each section */}
        {chartData.map((d, i) => {
          const slotCenterX = getSlotCenterX(i);
          const barX = slotCenterX - barWidth / 2;

          const presentH = yMax > 0 ? (d.present / yMax) * chartHeight : 0;
          const absentH = yMax > 0 ? (d.absent / yMax) * chartHeight : 0;
          const totalH = presentH + absentH;

          // Vertical positions
          const presentY = chartBottom - presentH;
          const absentY = chartBottom - totalH;

          const topRadius = Math.min(5, barWidth / 2);

          // Build paths for seamless single bar with rounded top corners
          let absentPath = "";
          let presentPath = "";

          if (absentH > 0 && presentH > 0) {
            // Absent is at the top (rounded top corners, flat bottom)
            absentPath = getTopRoundedBarPath(barX, absentY, barWidth, absentH, topRadius);
            // Present is at the bottom (flat top, flat bottom)
            presentPath = getFlatBarPath(barX, presentY, barWidth, presentH);
          } else if (absentH > 0 && presentH === 0) {
            // Only absent (rounded top corners, flat bottom on chartBottom)
            absentPath = getTopRoundedBarPath(barX, absentY, barWidth, absentH, topRadius);
          } else if (presentH > 0 && absentH === 0) {
            // Only present (rounded top corners, flat bottom on chartBottom)
            presentPath = getTopRoundedBarPath(barX, presentY, barWidth, presentH, topRadius);
          }

          // Thresholds for rendering counts inside bars
          const showPresentNumber = d.present > 0 && presentH >= 12 && barWidth >= 16;
          const showAbsentNumber = d.absent > 0 && absentH >= 12 && barWidth >= 16;

          return (
            <g key={`stacked-bar-${i}`}>
              {/* Bottom Section: Present (Green #16A34A) */}
              {presentH > 0 && (
                <path
                  d={presentPath}
                  fill={ATTENDANCE_COLORS.present}
                  className="transition-all duration-200"
                />
              )}

              {/* Top Section: Absent (Light Gray #D1D5DB) */}
              {absentH > 0 && (
                <path
                  d={absentPath}
                  fill={ATTENDANCE_COLORS.absent}
                  className="transition-all duration-200"
                />
              )}

              {/* Present Count displayed inside Green section */}
              {showPresentNumber && (
                <text
                  x={slotCenterX}
                  y={presentY + presentH / 2 + 4}
                  textAnchor="middle"
                  fill="#1F2937"
                  className={`${presentH >= 16 && barWidth >= 20 ? "text-[11px]" : "text-[9px]"
                    } font-bold font-mono select-none pointer-events-none`}
                >
                  {d.present}
                </text>
              )}

              {/* Absent Count displayed inside Yellow section */}
              {showAbsentNumber && (
                <text
                  x={slotCenterX}
                  y={absentY + absentH / 2 + 4}
                  textAnchor="middle"
                  fill="#1F2937"
                  className={`${absentH >= 16 && barWidth >= 20 ? "text-[11px]" : "text-[9px]"
                    } font-bold font-mono select-none pointer-events-none`}
                >
                  {d.absent}
                </text>
              )}

              {/* Invisible hover capture column */}
              <rect
                x={paddingLeft + i * slotWidth}
                y={paddingTop}
                width={slotWidth}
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
  )}

  {/* Loading Spinner Overlay */}
  {isLoading && (
    <div className="absolute inset-0 flex items-center justify-center bg-white/70 backdrop-blur-[1px] rounded-xl z-20">
      <div className="flex items-center gap-2 px-4 py-2 bg-white rounded-xl border border-[#E5E7EB] shadow-md text-xs font-semibold text-[#16A34A]">
        <Loader2 className="w-4 h-4 animate-spin text-[#16A34A]" />
        <span>Updating Attendance...</span>
      </div>
    </div>
  )}

  {chartType === "pie" && hasData && isPieHovered && (
    <div
      role="tooltip"
      className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-lg bg-[#111827] p-2.5 text-[11px] text-white shadow-lg pointer-events-none"
    >
      <p className="mb-1.5 border-b border-gray-700 pb-1 font-bold text-gray-200">
        {selectedPeriodLabel || selectedPeriod} Attendance
      </p>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-xs text-[#86EFAC]">
            <span
              className="h-2.5 w-2.5 rounded-[2px]"
              style={{ backgroundColor: ATTENDANCE_PIE_COLORS.present }}
            />
            Present:
          </span>
          <span className="font-bold font-mono">
            {summary.present} ({formatPercentage(summary.present, pieTotal)})
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-xs text-[#FDE68A]">
            <span
              className="h-2.5 w-2.5 rounded-[2px]"
              style={{ backgroundColor: ATTENDANCE_PIE_COLORS.absent }}
            />
            Absent:
          </span>
          <span className="font-bold font-mono">
            {summary.absent} ({formatPercentage(summary.absent, pieTotal)})
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-gray-700/60 pt-1 text-[#9CA3AF]">
          <span>Total:</span>
          <span className="font-bold font-mono text-white">{pieTotal}</span>
        </div>
      </div>
    </div>
  )}

  {/* Error State Overlay */}
  {error && !isLoading && (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/90 rounded-xl p-4 text-center z-20">
      <AlertCircle className="w-6 h-6 text-red-500 mb-1" />
      <p className="text-xs font-bold text-[#111827]">Failed to load data</p>
      <p className="text-[11px] text-[#6B7280] mb-2">{error}</p>
      <button
        type="button"
        onClick={() =>
          loadPeriodData(
            selectedPeriod,
            pickerYear,
            pickerMonth,
            customStartDate,
            customEndDate
          )
        }
        className="px-3 py-1 rounded-lg text-xs font-semibold bg-[#16A34A] text-white hover:bg-[#15803D]"
      >
        Try Again
      </button>
    </div>
  )}

  {/* Empty State Overlay */}
  {!hasData && !isLoading && !error && (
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
  {chartType === "bar" && hasData && hoveredIndex !== null && hoveredData && (
    <div
      className="absolute z-10 bg-[#111827] text-white p-2.5 rounded-lg shadow-lg text-[11px] pointer-events-none transition-all"
      style={{
        left: `${(getSlotCenterX(hoveredIndex) / svgWidth) * 100}%`,
        top: `${Math.max(paddingTop + 5, hoveredBarY - 10)}px`,
        transform: `translate(-50%, ${hoveredBarY < 100 ? "0" : "-100%"})`,
      }}
    >
      <p className="font-bold border-b border-gray-700 pb-1 mb-1.5 text-gray-200">
        {hoveredData.day} ({hoveredData.dateLabel})
      </p>
      <div className="space-y-1">
        {/* Present */}
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-xs text-[#86EFAC]">
            <span
              className="w-2.5 h-2.5 rounded-[2px]"
              style={{ backgroundColor: ATTENDANCE_COLORS.present }}
            />
            Present:
          </span>
          <span className="font-bold font-mono">
            {hoveredData.present} ({formatPercentage(hoveredData.present, hoveredTotal)})
          </span>
        </div>
        {/* Absent */}
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-xs text-[#FDE68A]">
            <span
              className="w-2.5 h-2.5 rounded-[2px]"
              style={{ backgroundColor: ATTENDANCE_COLORS.absent }}
            />
            Absent:
          </span>
          <span className="font-bold font-mono">
            {hoveredData.absent} ({formatPercentage(hoveredData.absent, hoveredTotal)})
          </span>
        </div>
        {/* Total */}
        <div className="flex items-center justify-between gap-4 pt-1 border-t border-gray-700/60 text-[#9CA3AF]">
          <span>Total:</span>
          <span className="font-bold font-mono text-white">
            {hoveredTotal}
          </span>
        </div>
      </div>
    </div>
  )}
</div>
        </div >
        );
}
