"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Loader2, Search, X } from "lucide-react";

export interface BranchManagerOption {
  id: string;
  name: string;
  employeeId: string;
  email: string;
}

interface BranchManagerSelectProps {
  value: string;
  selectedManager: BranchManagerOption | null;
  editingBranchId?: string | null;
  onChange: (manager: BranchManagerOption | null) => void;
  error?: string;
  disabled?: boolean;
}

export function formatBranchManagerLabel(manager: BranchManagerOption): string {
  return `${manager.name} | ${manager.employeeId} | ${manager.email}`;
}

export function BranchManagerSelect({
  value,
  selectedManager,
  editingBranchId,
  onChange,
  error,
  disabled = false,
}: BranchManagerSelectProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [results, setResults] = useState<BranchManagerOption[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  // Close dropdown on outside click
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  // Focus search input when opened
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Fetch eligible branch managers from backend as user types
  useEffect(() => {
    if (!isOpen) return;

    const controller = new AbortController();
    const trimmedQuery = searchTerm.trim();

    const debounceTimer = setTimeout(async () => {
      setIsLoading(true);
      setFetchError(null);

      try {
        const params = new URLSearchParams();
        if (trimmedQuery) params.set("q", trimmedQuery);
        if (editingBranchId) params.set("branchId", editingBranchId);

        const response = await fetch(
          `/api/branches/managers?${params.toString()}`,
          {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
          }
        );

        const data = await response.json();
        if (!response.ok || !data.success) {
          throw new Error(data.error || "Failed to load eligible Branch Managers");
        }

        const list: BranchManagerOption[] = Array.isArray(data.managers)
          ? data.managers
          : [];
        setResults(list);
        setHighlightedIndex(list.length > 0 ? 0 : -1);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
        setResults([]);
        setFetchError(
          err instanceof Error
            ? err.message
            : "Failed to load eligible Branch Managers"
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }, 200);

    return () => {
      clearTimeout(debounceTimer);
      controller.abort();
    };
  }, [isOpen, searchTerm, editingBranchId]);

  const handleOpen = () => {
    if (disabled) return;
    setSearchTerm("");
    setIsOpen(true);
  };

  const handleSelect = (manager: BranchManagerOption) => {
    onChange(manager);
    setIsOpen(false);
    setSearchTerm("");
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled) return;
    onChange(null);
    setSearchTerm("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setIsOpen(false);
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (results.length > 0) {
        setHighlightedIndex((prev) => (prev + 1) % results.length);
      }
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (results.length > 0) {
        setHighlightedIndex((prev) =>
          prev <= 0 ? results.length - 1 : prev - 1
        );
      }
      return;
    }

    if (e.key === "Enter" && highlightedIndex >= 0 && results[highlightedIndex]) {
      e.preventDefault();
      handleSelect(results[highlightedIndex]);
    }
  };

  const displayLabel = selectedManager
    ? formatBranchManagerLabel(selectedManager)
    : "";

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger / Selected Value Display */}
      {!isOpen ? (
        <div
          role="combobox"
          aria-expanded={false}
          aria-controls="branch-manager-listbox"
          aria-haspopup="listbox"
          tabIndex={disabled ? -1 : 0}
          onClick={handleOpen}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
              e.preventDefault();
              handleOpen();
            }
          }}
          className={`w-full px-3 py-2 text-xs border rounded-md bg-white flex items-center justify-between gap-2 transition-colors ${
            disabled
              ? "bg-neutral-100 text-neutral-400 cursor-not-allowed border-neutral-200"
              : "cursor-pointer hover:border-neutral-300 focus:outline-none focus:ring-1 focus:ring-neutral-400"
          } ${error ? "border-red-400" : "border-neutral-200"}`}
        >
          <span
            className={`truncate ${
              displayLabel ? "text-neutral-900 font-medium" : "text-neutral-400"
            }`}
          >
            {displayLabel || "-- Search & Select Branch Manager (Optional) --"}
          </span>

          <div className="flex items-center gap-1 shrink-0">
            {value && !disabled && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Clear selected branch manager"
                className="p-0.5 rounded hover:bg-neutral-100 text-neutral-400 hover:text-neutral-700 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
          </div>
        </div>
      ) : (
        /* Active Search Input */
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search by Name, Employee ID, or Email..."
            aria-label="Search eligible Branch Managers"
            className="w-full pl-8 pr-8 py-2 text-xs border border-[#006837] rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-[#006837] text-neutral-900"
          />
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {isLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#006837]" />
            ) : searchTerm ? (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                aria-label="Clear search"
                className="p-0.5 rounded hover:bg-neutral-100 text-neutral-400 hover:text-neutral-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>
        </div>
      )}

      {/* Dropdown Results Panel */}
      {isOpen && (
        <div
          id="branch-manager-listbox"
          role="listbox"
          className="absolute left-0 right-0 mt-1 z-50 bg-white border border-neutral-200 rounded-md shadow-lg max-h-56 overflow-y-auto"
        >
          {isLoading && results.length === 0 ? (
            <div className="px-3 py-3 text-xs text-neutral-500 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#006837]" />
              <span>Loading eligible Branch Managers...</span>
            </div>
          ) : fetchError ? (
            <div className="px-3 py-3 text-xs text-red-600">{fetchError}</div>
          ) : results.length === 0 ? (
            <div className="px-3 py-3 text-xs text-neutral-500">
              No eligible Branch Managers found
              {searchTerm.trim() ? ` matching "${searchTerm.trim()}"` : ""}.
            </div>
          ) : (
            <div className="py-1">
              {value && (
                <button
                  type="button"
                  onClick={() => {
                    onChange(null);
                    setIsOpen(false);
                    setSearchTerm("");
                  }}
                  className="w-full text-left px-3 py-1.5 text-[11px] text-neutral-500 hover:bg-neutral-50 border-b border-neutral-100"
                >
                  -- Unassign Branch Manager --
                </button>
              )}
              {results.map((bm, index) => {
                const isSelected = bm.id === value;
                const isHighlighted = index === highlightedIndex;
                return (
                  <button
                    key={bm.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onClick={() => handleSelect(bm)}
                    className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 transition-colors ${
                      isSelected
                        ? "bg-[#E8F4ED] text-[#006837] font-semibold"
                        : isHighlighted
                          ? "bg-neutral-100 text-neutral-900"
                          : "text-neutral-800 hover:bg-neutral-50"
                    }`}
                  >
                    <span className="truncate font-mono text-[11px]">
                      {formatBranchManagerLabel(bm)}
                    </span>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-[#006837] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
