import React from "react";
import { FolderOpen } from "lucide-react";

export interface EmptyStateProps {
  title?: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  title = "No records found",
  description = "There is currently no data available to display in this view.",
  icon,
  action,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`p-8 text-center flex flex-col items-center justify-center bg-white rounded-xl border border-[#E5E7EB] ${className}`}
    >
      <div className="w-12 h-12 rounded-xl bg-[#E8F4ED] text-[#006837] flex items-center justify-center mb-3">
        {icon || <FolderOpen className="w-6 h-6 text-[#006837]" />}
      </div>
      <h4 className="text-sm font-semibold text-[#111827]">{title}</h4>
      <p className="text-xs text-[#6B7280] max-w-sm mt-1 leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
