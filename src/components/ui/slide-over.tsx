"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";

interface SlideOverProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  width?: string;
}

export function SlideOver({
  isOpen,
  onClose,
  title,
  description,
  children,
  width = "max-w-xl",
}: SlideOverProps) {
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div className="absolute inset-0 overflow-hidden">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-neutral-900/40 backdrop-blur-2xs transition-opacity"
          onClick={onClose}
        />

          <div className="fixed inset-y-0 right-0 max-w-full flex pl-4 sm:pl-10">
            <div
              className={`w-screen ${width} bg-white border-l border-[#E5E7EB] shadow-2xl flex flex-col transform transition ease-in-out duration-200`}
              role="dialog"
              aria-modal="true"
            >
              {/* Header */}
                  <div className="px-4 sm:px-6 py-4 sm:py-4.5 border-b border-[#E5E7EB] flex items-start justify-between gap-2 bg-[#F7F8FA] shrink-0">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#111827] uppercase tracking-tight">
                        {title}
                      </h3>
                      {description && (
                        <p className="text-xs text-[#6B7280] mt-0.5">
                          {description}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={onClose}
                      className="text-[#6B7280] hover:text-[#111827] p-1.5 rounded-lg hover:bg-[#E5E7EB]/50 transition-colors cursor-pointer shrink-0"
                      aria-label="Close panel"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Scrollable Body */}
                  <div className="flex-1 overflow-y-auto p-4 sm:p-6">{children}</div>
                </div>
              </div>
            </div>
          </div>
          );
}
