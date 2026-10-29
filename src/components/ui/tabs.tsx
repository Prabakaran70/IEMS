import React from "react";

export interface TabItem {
  id: string;
  label: string;
  badge?: React.ReactNode;
  icon?: React.ReactNode;
}

export function Tabs({
  tabs,
  activeTab,
  onChange,
  className = "",
}: {
  tabs: TabItem[];
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
}) {
  return (
    <div
      className={`flex items-center gap-1 border-b border-[#E5E7EB] overflow-x-auto scrollbar-none select-none ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold border-b-2 transition-all whitespace-nowrap cursor-pointer -mb-px ${
              isActive
                ? "border-[#006837] text-[#006837]"
                : "border-transparent text-[#6B7280] hover:text-[#111827] hover:border-[#E5E7EB]"
            }`}
          >
            {tab.icon && (
              <span className={isActive ? "text-[#006837]" : "text-[#6B7280]"}>
                {tab.icon}
              </span>
            )}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  isActive
                    ? "bg-[#E8F4ED] text-[#006837]"
                    : "bg-[#F1F3F5] text-[#6B7280]"
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
