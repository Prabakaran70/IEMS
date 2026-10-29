import React from "react";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  compact?: boolean;
}

export function Card({
  className = "",
  compact = false,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={`bg-white border border-[#E5E7EB] rounded-xl shadow-xs transition-shadow ${
        compact ? "p-3.5" : "p-5"
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  className = "",
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`flex items-start justify-between gap-4 pb-3 mb-3 border-b border-[#E5E7EB] ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardTitle({
  className = "",
  children,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={`text-sm font-semibold text-[#111827] tracking-tight ${className}`}
      {...props}
    >
      {children}
    </h3>
  );
}

export function CardDescription({
  className = "",
  children,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={`text-xs text-[#6B7280] mt-0.5 ${className}`} {...props}>
      {children}
    </p>
  );
}

export function CardContent({
  className = "",
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`space-y-3 ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({
  className = "",
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`pt-3 mt-3 border-t border-[#E5E7EB] flex items-center justify-between text-xs text-[#6B7280] ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

/** Professional Metric / KPI Card */
export interface MetricCardProps {
  label: string;
  value: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  trend?: {
    value: string;
    isPositive?: boolean;
  };
  onClick?: () => void;
  className?: string;
}

export function MetricCard({
  label,
  value,
  subtitle,
  icon,
  badge,
  trend,
  onClick,
  className = "",
}: MetricCardProps) {
  const isClickable = Boolean(onClick);

  return (
    <div
      onClick={onClick}
      className={`bg-white border border-[#E5E7EB] rounded-xl p-4 shadow-xs flex flex-col justify-between transition-all ${
        isClickable
          ? "cursor-pointer hover:border-[#006837]/40 hover:shadow-sm"
          : ""
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-2 text-[#6B7280] mb-2">
        <span className="text-xs font-medium uppercase tracking-wider text-[#6B7280]">
          {label}
        </span>
        {icon && (
          <div className="w-8 h-8 rounded-lg bg-[#E8F4ED] text-[#006837] flex items-center justify-center shrink-0">
            {icon}
          </div>
        )}
      </div>

      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-bold tracking-tight text-[#111827] tabular-nums">
          {value}
        </span>
        {badge}
      </div>

      {(subtitle || trend) && (
        <div className="mt-2 pt-2 border-t border-[#E5E7EB] flex items-center justify-between text-xs text-[#6B7280]">
          {subtitle && <span className="truncate">{subtitle}</span>}
          {trend && (
            <span
              className={`font-medium ${
                trend.isPositive ? "text-[#006837]" : "text-[#DC2626]"
              }`}
            >
              {trend.value}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
