"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";

const MONTH_LABELS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function toYmd(year: number, month0: number, day: number): string {
  return `${year}-${pad2(month0 + 1)}-${pad2(day)}`;
}

function parseYmd(str?: string): { y: number; m: number; d: number } | null {
  if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
  const [yStr, mStr, dStr] = str.split("-");
  const y = Number(yStr);
  const m = Number(mStr) - 1;
  const d = Number(dStr);
  if (Number.isNaN(y) || Number.isNaN(m) || Number.isNaN(d)) return null;
  return { y, m, d };
}

function formatDisplayDate(str?: string): string {
  const parsed = parseYmd(str);
  if (!parsed) return "";
  return `${pad2(parsed.d)}-${pad2(parsed.m + 1)}-${parsed.y}`;
}

function todayYmd(): string {
  const now = new Date();
  return toYmd(now.getFullYear(), now.getMonth(), now.getDate());
}

export interface ResponsiveDateInputProps {
  id?: string;
  value?: string;
  onChange?: (e: { target: { value: string } }) => void;
  min?: string;
  max?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  label?: string;
}

export function ResponsiveDateInput({
  id,
  value = "",
  onChange,
  min,
  max,
  required = false,
  disabled = false,
  className = "",
  placeholder = "dd-mm-yyyy",
  label,
}: ResponsiveDateInputProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [showYearGrid, setShowYearGrid] = useState(false);
  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
  }>({ left: 0 });

  const initialParsed = parseYmd(value) || parseYmd(todayYmd())!;
  const [viewYear, setViewYear] = useState(initialParsed.y);
  const [viewMonth, setViewMonth] = useState(initialParsed.m);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const isDark = className.includes("bg-slate-") || className.includes("text-white");

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      const p = parseYmd(value) || parseYmd(min) || parseYmd(todayYmd())!;
      setViewYear(p.y);
      setViewMonth(p.m);
      setShowYearGrid(false);
    }
  }, [isOpen, value, min]);

  const updatePosition = () => {
    if (!triggerRef.current || typeof window === "undefined") return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setIsMobile(vw < 640);

    if (vw >= 640) {
      const rect = triggerRef.current.getBoundingClientRect();
      const calHeight = 330;
      const calWidth = 292;
      const spaceBelow = vh - rect.bottom - 8;
      const spaceAbove = rect.top - 8;
      const openUp = spaceBelow < calHeight && spaceAbove > spaceBelow;
      const clampedLeft = Math.max(8, Math.min(rect.left, vw - calWidth - 8));

      setCoords({
        top: openUp ? undefined : rect.bottom + 6,
        bottom: openUp ? vh - rect.top + 6 : undefined,
        left: clampedLeft,
      });
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    const handleResizeOrScroll = () => updatePosition();

    document.addEventListener("keydown", handleKey);
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("resize", handleResizeOrScroll);
    window.addEventListener("scroll", handleResizeOrScroll, true);

    return () => {
      document.removeEventListener("keydown", handleKey);
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("resize", handleResizeOrScroll);
      window.removeEventListener("scroll", handleResizeOrScroll, true);
    };
  }, [isOpen]);

  const calendarDays = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

    const cells: {
      ymd: string;
      day: number;
      inCurrentMonth: boolean;
      disabled: boolean;
    }[] = [];

    // Leading days from previous month
    const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear;
    const prevMonth = viewMonth === 0 ? 11 : viewMonth - 1;
    for (let i = firstWeekday - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const ymd = toYmd(prevYear, prevMonth, d);
      cells.push({
        ymd,
        day: d,
        inCurrentMonth: false,
        disabled: Boolean((min && ymd < min) || (max && ymd > max)),
      });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const ymd = toYmd(viewYear, viewMonth, d);
      cells.push({
        ymd,
        day: d,
        inCurrentMonth: true,
        disabled: Boolean((min && ymd < min) || (max && ymd > max)),
      });
    }

    // Trailing days to complete 6 rows (42 cells) or clean week row
    const totalNeeded = cells.length <= 35 ? 35 : 42;
    const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear;
    const nextMonth = viewMonth === 11 ? 0 : viewMonth + 1;
    let nextDay = 1;
    while (cells.length < totalNeeded) {
      const ymd = toYmd(nextYear, nextMonth, nextDay);
      cells.push({
        ymd,
        day: nextDay,
        inCurrentMonth: false,
        disabled: Boolean((min && ymd < min) || (max && ymd > max)),
      });
      nextDay++;
    }

    return cells;
  }, [viewYear, viewMonth, min, max]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const today = todayYmd();
  const isTodayDisabled = Boolean((min && today < min) || (max && today > max));

  const yearOptions = useMemo(() => {
    const startYear = Math.min(viewYear - 40, 1960);
    const endYear = Math.max(viewYear + 10, new Date().getFullYear() + 10);
    const list: number[] = [];
    for (let y = endYear; y >= startYear; y--) list.push(y);
    return list;
  }, [viewYear]);

  const handlePickDate = (ymd: string) => {
    onChange?.({ target: { value: ymd } });
    setIsOpen(false);
  };

  const calendarCard = (
    <div
      ref={popoverRef}
      className={`w-full sm:w-[292px] max-w-[336px] rounded-2xl border shadow-2xl overflow-hidden ${
        isDark
          ? "bg-slate-900 border-slate-700 text-white"
          : "bg-white border-[#E5E7EB] text-[#111827]"
      }`}
    >
      {/* Calendar Header */}
      <div
        className={`px-3.5 py-2.5 border-b flex items-center justify-between gap-2 ${
          isDark ? "border-slate-800 bg-slate-950/50" : "border-[#F1F3F5] bg-[#F7F8FA]"
        }`}
      >
        <button
          type="button"
          onClick={() => setShowYearGrid((s) => !s)}
          className={`px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer ${
            isDark ? "hover:bg-slate-800 text-white" : "hover:bg-white text-[#111827]"
          }`}
        >
          <span>
            {MONTH_LABELS[viewMonth]} {viewYear}
          </span>
          <span className="text-[10px] opacity-70">{showYearGrid ? "▲" : "▼"}</span>
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={goPrevMonth}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isDark ? "hover:bg-slate-800 text-slate-300" : "hover:bg-white text-[#374151]"
            }`}
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={goNextMonth}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isDark ? "hover:bg-slate-800 text-slate-300" : "hover:bg-white text-[#374151]"
            }`}
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          {isMobile && (
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                isDark ? "hover:bg-slate-800 text-slate-400" : "hover:bg-white text-[#6B7280]"
              }`}
              aria-label="Close calendar"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {showYearGrid ? (
        <div className="p-3 space-y-3">
          {label && (
            <p className="text-[11px] font-semibold text-[#6B7280]">{label}</p>
          )}
          <div className="grid grid-cols-3 gap-1.5">
            {MONTH_LABELS.map((m, idx) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setViewMonth(idx);
                  setShowYearGrid(false);
                }}
                className={`py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  idx === viewMonth
                    ? "bg-[#006837] text-white font-semibold"
                    : isDark
                      ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                      : "bg-[#F7F8FA] text-[#374151] hover:bg-[#E8F4ED] hover:text-[#006837]"
                }`}
              >
                {m.slice(0, 3)}
              </button>
            ))}
          </div>
          <div className="max-h-36 overflow-y-auto grid grid-cols-4 gap-1.5 pt-2 border-t border-black/10">
            {yearOptions.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => {
                  setViewYear(y);
                  setShowYearGrid(false);
                }}
                className={`py-1.5 rounded-lg text-xs font-mono cursor-pointer ${
                  y === viewYear
                    ? "bg-[#006837] text-white font-bold"
                    : isDark
                      ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                      : "bg-[#F7F8FA] text-[#374151] hover:bg-[#E8F4ED]"
                }`}
              >
                {y}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="p-3">
          {/* Weekday Row */}
          <div className="grid grid-cols-7 gap-1 mb-1">
            {WEEKDAYS.map((wd) => (
              <div
                key={wd}
                className={`text-center text-[11px] font-semibold py-1 ${
                  isDark ? "text-slate-400" : "text-[#6B7280]"
                }`}
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Day Cells Grid */}
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((cell) => {
              const isSelected = value === cell.ymd;
              const isTodayCell = today === cell.ymd;
              return (
                <button
                  key={cell.ymd}
                  type="button"
                  disabled={cell.disabled}
                  onClick={() => handlePickDate(cell.ymd)}
                  className={`h-9 sm:h-8 rounded-lg text-xs tabular-nums flex items-center justify-center transition-colors ${
                    cell.disabled
                      ? "opacity-25 cursor-not-allowed"
                      : "cursor-pointer"
                  } ${
                    isSelected
                      ? "bg-[#006837] text-white font-bold shadow-xs"
                      : isTodayCell
                        ? isDark
                          ? "border border-indigo-400 text-indigo-300 font-semibold"
                          : "border border-[#006837] text-[#006837] font-semibold bg-[#E8F4ED]/60"
                        : !cell.inCurrentMonth
                          ? isDark
                            ? "text-slate-600 hover:bg-slate-800/60"
                            : "text-[#9CA3AF] hover:bg-[#F7F8FA]"
                          : isDark
                            ? "text-slate-200 hover:bg-slate-800"
                            : "text-[#111827] hover:bg-[#E8F4ED] hover:text-[#006837]"
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Footer Actions */}
      <div
        className={`px-3.5 py-2.5 border-t flex items-center justify-between text-xs ${
          isDark ? "border-slate-800 bg-slate-950/40" : "border-[#F1F3F5] bg-[#F7F8FA]"
        }`}
      >
        {!required ? (
          <button
            type="button"
            onClick={() => handlePickDate("")}
            className="font-semibold text-[#DC2626] hover:underline cursor-pointer"
          >
            Clear
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className={`font-medium cursor-pointer ${
              isDark ? "text-slate-400 hover:text-white" : "text-[#6B7280] hover:text-[#111827]"
            }`}
          >
            Close
          </button>
        )}

        <button
          type="button"
          disabled={isTodayDisabled}
          onClick={() => handlePickDate(today)}
          className={`font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
            isDark ? "text-indigo-400 hover:underline" : "text-[#006837] hover:underline"
          }`}
        >
          Today
        </button>
      </div>
    </div>
  );

  const formatted = formatDisplayDate(value);

  return (
    <div className="relative w-full min-w-0">
      {required && (
        <input
          type="text"
          tabIndex={-1}
          aria-hidden="true"
          required
          value={value}
          onChange={() => {}}
          className="sr-only"
        />
      )}

      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!disabled) setIsOpen((prev) => !prev);
        }}
        className={`${className} flex items-center justify-between gap-2 text-left min-w-0 cursor-pointer disabled:cursor-not-allowed`}
      >
        <span
          className={`truncate tabular-nums flex-1 min-w-0 ${
            !formatted
              ? isDark
                ? "text-slate-400"
                : "text-[#6B7280]"
              : ""
          }`}
        >
          {formatted || placeholder}
        </span>
        <Calendar
          className={`w-4 h-4 shrink-0 ${
            isDark ? "text-slate-400" : "text-[#6B7280]"
          }`}
        />
      </button>

      {isMounted &&
        isOpen &&
        createPortal(
          isMobile ? (
            <div
              data-responsive-portal="true"
              className="fixed inset-0 z-[9999] bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-3 animate-in fade-in duration-150"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) setIsOpen(false);
              }}
            >
              {calendarCard}
            </div>
          ) : (
            <div
              data-responsive-portal="true"
              style={{
                position: "fixed",
                top: coords.top,
                bottom: coords.bottom,
                left: coords.left,
                zIndex: 9999,
              }}
            >
              {calendarCard}
            </div>
          ),
          document.body
        )}
    </div>
  );
}
