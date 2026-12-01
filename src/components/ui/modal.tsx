"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: string;
}

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  maxWidth = "max-w-lg",
}: ModalProps) {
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
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-neutral-900/50 backdrop-blur-2xs transition-opacity"
          onClick={onClose}
        />

        {/* Modal Dialog Content */}
        <div
          className={`relative w-full ${maxWidth} bg-white border border-[#E5E7EB] rounded-xl shadow-xl overflow-hidden z-10 flex flex-col max-h-[92dvh] sm:max-h-[90vh] animate-in fade-in zoom-in-95 duration-150`}
          role="dialog"
          aria-modal="true"
        >
              <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[#E5E7EB] flex items-start justify-between gap-2 bg-white shrink-0">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#111827] leading-tight">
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
                  className="text-[#6B7280] hover:text-[#111827] p-1.5 rounded-lg hover:bg-[#F1F3F5] transition-colors cursor-pointer shrink-0"
                  aria-label="Close dialog"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 sm:p-5 overflow-y-auto">{children}</div>
            </div>
          </div>
          );
}
