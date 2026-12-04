"use client";

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search, X } from "lucide-react";

interface ParsedOption {
  kind: "option";
  value: string;
  label: string;
  disabled?: boolean;
}

interface ParsedGroup {
  kind: "group";
  label: string;
  options: ParsedOption[];
}

type ParsedItem = ParsedOption | ParsedGroup;

function extractText(node: React.ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractText(node.props.children);
  }
  return "";
}

function parseChildren(children: React.ReactNode): ParsedItem[] {
  const items: ParsedItem[] = [];

  const visit = (node: React.ReactNode) => {
    React.Children.forEach(node, (child) => {
      if (!React.isValidElement(child)) return;

      if (child.type === React.Fragment) {
        const fragProps = child.props as { children?: React.ReactNode };
        visit(fragProps.children);
        return;
      }

      if (child.type === "option") {
        const optProps = child.props as React.OptionHTMLAttributes<HTMLOptionElement>;
        const label = extractText(optProps.children).trim();
        const val = optProps.value !== undefined ? String(optProps.value) : label;
        items.push({
          kind: "option",
          value: val,
          label,
          disabled: !!optProps.disabled,
        });
        return;
      }

      if (child.type === "optgroup") {
        const grpProps = child.props as React.OptgroupHTMLAttributes<HTMLOptGroupElement>;
        const groupOptions: ParsedOption[] = [];
        React.Children.forEach(grpProps.children, (sub) => {
          if (React.isValidElement(sub) && sub.type === "option") {
            const optProps = sub.props as React.OptionHTMLAttributes<HTMLOptionElement>;
            const label = extractText(optProps.children).trim();
            const val = optProps.value !== undefined ? String(optProps.value) : label;
            groupOptions.push({
              kind: "option",
              value: val,
              label,
              disabled: !!optProps.disabled || !!grpProps.disabled,
            });
          }
        });
        items.push({
          kind: "group",
          label: grpProps.label || "",
          options: groupOptions,
        });
      }
    });
  };

  visit(children);
  return items;
}

export interface ResponsiveSelectProps {
  id?: string;
  value?: string | number;
  onChange?: (e: { target: { value: string } }) => void;
  children?: React.ReactNode;
  className?: string;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  title?: string;
  label?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
}

const subscribeNoop = () => () => { };

export function ResponsiveSelect({
  id,
  value = "",
  onChange,
  children,
  className = "",
  disabled = false,
  required = false,
  placeholder = "Select...",
  title,
  label,
  searchable = false,
  searchPlaceholder = "Type to search...",
}: ResponsiveSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const isMounted = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const [isMobile, setIsMobile] = useState(false);
  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    maxHeight: number;
  }>({ left: 0, width: 220, maxHeight: 240 });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const items = useMemo(() => parseChildren(children), [children]);

  const filteredItems = useMemo(() => {
    const q = searchable ? searchQuery.trim().toLowerCase() : "";
    if (!q) return items;

    const out: ParsedItem[] = [];
    for (const item of items) {
      if (item.kind === "option") {
        if (item.label.toLowerCase().includes(q) || item.value.toLowerCase().includes(q)) {
          out.push(item);
        }
      } else {
        const matched = item.options.filter(
          (o) =>
            o.label.toLowerCase().includes(q) ||
            o.value.toLowerCase().includes(q)
        );
        if (matched.length > 0) {
          out.push({ ...item, options: matched });
        }
      }
    }
    return out;
  }, [items, searchable, searchQuery]);

  const flatOptions = useMemo(() => {
    const out: ParsedOption[] = [];
    for (const item of items) {
      if (item.kind === "option") out.push(item);
      else out.push(...item.options);
    }
    return out;
  }, [items]);

  const strValue = String(value ?? "");
  const selectedOption = flatOptions.find((o) => o.value === strValue);
  const isDark = className.includes("bg-slate-") || className.includes("text-white");

  const updatePosition = () => {
    if (!triggerRef.current || typeof window === "undefined") return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setIsMobile(vw < 640);

    if (vw >= 640) {
      const rect = triggerRef.current.getBoundingClientRect();
      const spaceBelow = vh - rect.bottom - 12;
      const spaceAbove = rect.top - 12;
      const openUp = spaceBelow < 200 && spaceAbove > spaceBelow;
      const menuWidth = Math.min(Math.max(rect.width, 200), vw - 16);
      const clampedLeft = Math.max(8, Math.min(rect.left, vw - menuWidth - 8));

      setCoords({
        top: openUp ? undefined : rect.bottom + 4,
        bottom: openUp ? vh - rect.top + 4 : undefined,
        left: clampedLeft,
        width: menuWidth,
        maxHeight: Math.min(260, Math.max(140, openUp ? spaceAbove : spaceBelow)),
      });
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();

    if (searchable && !isMobile) {
      const t = window.setTimeout(() => searchInputRef.current?.focus(), 20);
      return () => {
        window.clearTimeout(t);
      };
    }
  }, [isOpen, searchable, isMobile]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchQuery("");
        setIsOpen(false);
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setSearchQuery("");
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

  const handleSelect = (opt: ParsedOption) => {
    if (opt.disabled) return;
    onChange?.({ target: { value: opt.value } });
    setSearchQuery("");
    setIsOpen(false);
  };

  const renderOptionButton = (opt: ParsedOption, idx: number) => {
    const isSelected = opt.value === strValue;
    return (
      <button
        key={`${opt.value}-${idx}`}
        type="button"
        disabled={opt.disabled}
        onClick={() => handleSelect(opt)}
        className={`w-full text-left px-3.5 py-2.5 sm:py-2 flex items-start justify-between gap-2 text-sm sm:text-xs transition-colors whitespace-normal break-words ${opt.disabled
            ? "opacity-45 cursor-not-allowed"
            : "cursor-pointer"
          } ${isDark
            ? isSelected
              ? "bg-indigo-600/30 text-white font-semibold"
              : "text-slate-200 hover:bg-slate-800"
            : isSelected
              ? "bg-[#E8F4ED] text-[#006837] font-semibold"
              : "text-[#111827] hover:bg-[#F7F8FA]"
          }`}
      >
        <span className="leading-snug flex-1 min-w-0">{opt.label}</span>
        {isSelected && (
          <Check
            className={`w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0 mt-0.5 ${isDark ? "text-indigo-400" : "text-[#006837]"
              }`}
          />
        )}
      </button>
    );
  };

  const menuContent = (
                <>
                  {searchable && (
                    <div
                      className={`sticky top-0 z-10 p-2 border-b ${isDark
                          ? "bg-slate-900 border-slate-800"
                          : "bg-white border-[#E5E7EB]"
                        }`}
                    >
                      <div className="relative">
                        <Search
                          className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${isDark ? "text-slate-400" : "text-[#6B7280]"
                            }`}
                        />
                        <input
                          ref={searchInputRef}
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder={searchPlaceholder}
                          className={`w-full pl-8 pr-2.5 py-1.5 text-xs rounded-md border focus:outline-none focus:ring-1 ${isDark
                              ? "bg-slate-800 border-slate-700 text-white focus:ring-indigo-400 placeholder:text-slate-400"
                              : "bg-[#F7F8FA] border-[#E5E7EB] text-[#111827] focus:bg-white focus:ring-[#006837] placeholder:text-[#6B7280]"
                            }`}
                        />
                      </div>
                    </div>
                  )}
                  <div className="divide-y divide-black/5">
                    {filteredItems.length === 0 ? (
                      <div
                        className={`px-3.5 py-4 text-center text-xs ${isDark ? "text-slate-400" : "text-[#6B7280]"
                          }`}
                      >
                        No matching options found
                      </div>
                    ) : (
                      filteredItems.map((item, i) => {
                        if (item.kind === "option") {
                          return renderOptionButton(item, i);
                        }
                        return (
                          <div key={`grp-${item.label}-${i}`} className="py-1">
                            {item.label && (
                              <div
                                className={`px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider ${isDark
                                    ? "text-slate-400 bg-slate-950/60"
                                    : "text-[#6B7280] bg-[#F7F8FA]"
                                  }`}
                              >
                                {item.label}
                              </div>
                            )}
                            {item.options.map((opt, oi) => renderOptionButton(opt, oi))}
                          </div>
                );
          })
        )}
              </div>
    </>
        );

        return (
          <div className="relative w-full min-w-0">
            {required && (
              <input
                type="text"
                tabIndex={-1}
                aria-hidden="true"
                required
                value={strValue}
                onChange={() => { }}
                className="sr-only"
              />
            )}

            <button
              ref={triggerRef}
              id={id}
              type="button"
              disabled={disabled}
              title={title || selectedOption?.label}
              aria-haspopup="listbox"
              aria-expanded={isOpen}
              onClick={() => {
                if (!disabled) {
                  if (isOpen) setSearchQuery("");
                  setIsOpen((prev) => !prev);
                }
              }}
              className={`${className} flex items-center justify-between gap-2 text-left min-w-0 cursor-pointer disabled:cursor-not-allowed`}
            >
              <span className="truncate flex-1 min-w-0">
                {selectedOption ? selectedOption.label : placeholder}
              </span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 transition-transform duration-150 ${isDark ? "text-slate-400" : "text-[#6B7280]"
                  } ${isOpen ? "rotate-180" : ""}`}
              />
            </button>

            {isMounted &&
              isOpen &&
              createPortal(
                isMobile ? (
                  <div
                    data-responsive-portal="true"
                    className="fixed inset-0 z-[9999] bg-black/45 backdrop-blur-[1px] flex items-end justify-center animate-in fade-in duration-150"
                    onMouseDown={(e) => {
                      if (e.target === e.currentTarget) {
                        setSearchQuery("");
                        setIsOpen(false);
                      }
                    }}
                  >
                    <div
                      ref={menuRef}
                      role="listbox"
                      className={`w-full max-w-full rounded-t-2xl shadow-2xl overflow-hidden flex flex-col max-h-[70dvh] animate-in slide-in-from-bottom duration-200 border-t ${isDark
                          ? "bg-slate-900 border-slate-700 text-white"
                          : "bg-white border-[#E5E7EB] text-[#111827]"
                        }`}
                    >
                      <div
                        className={`px-4 py-3 border-b flex items-center justify-between shrink-0 ${isDark ? "border-slate-800" : "border-[#E5E7EB]"
                          }`}
                      >
                        <span className="text-xs font-bold uppercase tracking-wider truncate pr-2">
                          {label || title || "Select Option"}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSearchQuery("");
                            setIsOpen(false);
                          }}
                          className={`p-1.5 rounded-lg ${isDark
                              ? "text-slate-400 hover:bg-slate-800 hover:text-white"
                              : "text-[#6B7280] hover:bg-[#F1F3F5] hover:text-[#111827]"
                            }`}
                          aria-label="Close options"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="overflow-y-auto overscroll-contain pb-4">
                        {menuContent}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    ref={menuRef}
                    data-responsive-portal="true"
                    role="listbox"
                    style={{
                      position: "fixed",
                      top: coords.top,
                      bottom: coords.bottom,
                      left: coords.left,
                      width: coords.width,
                      maxHeight: coords.maxHeight,
                      zIndex: 9999,
                    }}
                    className={`rounded-xl shadow-xl overflow-y-auto border ${isDark
                        ? "bg-slate-900 border-slate-700 text-white"
                        : "bg-white border-[#E5E7EB] text-[#111827]"
                      }`}
                  >
                    {menuContent}
                  </div>
                ),
                document.body
              )}
          </div>
        );
      }
