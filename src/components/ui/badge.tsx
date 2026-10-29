import React from "react";

export type BadgeVariant =
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "neutral"
  | "accent"
  | "primary";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  dot?: boolean;
  size?: "xs" | "sm";
}

export function Badge({
  className = "",
  variant = "neutral",
  dot = false,
  size = "sm",
  children,
  ...props
}: BadgeProps) {
  const sizeClasses = {
    xs: "px-1.5 py-0.2 text-[10px]",
    sm: "px-2 py-0.5 text-xs",
  }[size];

  const variantClasses: Record<BadgeVariant, { container: string; dot: string }> = {
    success: {
      container: "bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC]",
      dot: "bg-[#006837]",
    },
    warning: {
      container: "bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]",
      dot: "bg-[#F59E0B]",
    },
    danger: {
      container: "bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]",
      dot: "bg-[#DC2626]",
    },
    info: {
      container: "bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE]",
      dot: "bg-[#2563EB]",
    },
    neutral: {
      container: "bg-[#F1F3F5] text-[#374151] border border-[#E5E7EB]",
      dot: "bg-[#6B7280]",
    },
    accent: {
      container: "bg-[#FFF1B8] text-[#7A5C00] border border-[#FFD200]/60 font-semibold",
      dot: "bg-[#7A5C00]",
    },
    primary: {
      container: "bg-[#004D29] text-white border border-[#004D29]",
      dot: "bg-white",
    },
  };

  const selectedVariant = variantClasses[variant] || variantClasses.neutral;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium tracking-tight whitespace-nowrap select-none ${sizeClasses} ${selectedVariant.container} ${className}`}
      {...props}
    >
      {dot && (
        <span
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${selectedVariant.dot}`}
        />
      )}
      {children}
    </span>
  );
}

/** Standard Status Badge Helper for domain statuses */
export function StatusBadge({ status }: { status: string }) {
  const upper = (status || "").toUpperCase();

  let variant: BadgeVariant = "neutral";
  const label = status;

  if (
    ["APPROVED", "PRESENT", "COMPLETED", "ACTIVE", "ACCEPTED", "AVAILABLE", "NORMAL"].includes(upper)
  ) {
    variant = "success";
  } else if (
    ["PENDING", "PENDING_APPROVAL", "UNDER_REVIEW", "IN_PROGRESS", "LOW_STOCK", "ATTENTION"].includes(upper)
  ) {
    variant = "warning";
  } else if (
    ["REJECTED", "ABSENT", "CANCELLED", "FAILED", "OUT_OF_STOCK", "DEFECTIVE", "INACTIVE", "TERMINATED"].includes(upper)
  ) {
    variant = "danger";
  } else if (
    ["DISPATCHED", "ASSIGNED", "ON_DUTY", "TRANSFERRED", "INFO", "MAINTENANCE"].includes(upper)
  ) {
    variant = "info";
  } else if (["HALF_DAY", "RESTRICTED", "ESCALATED"].includes(upper)) {
    variant = "accent";
  }

  return (
    <Badge variant={variant} dot size="xs">
      {label}
    </Badge>
  );
}
