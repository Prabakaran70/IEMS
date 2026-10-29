"use client";

import React from "react";
import { Loader2 } from "lucide-react";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "tertiary" | "destructive" | "outline" | "accent";
  size?: "xs" | "sm" | "md" | "lg";
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className = "",
      variant = "primary",
      size = "sm",
      isLoading = false,
      disabled,
      children,
      leftIcon,
      rightIcon,
      type = "button",
      ...props
    },
    ref
  ) => {
    const sizeClasses = {
      xs: "px-2.5 py-1 text-xs gap-1.5 h-7",
      sm: "px-3 py-1.5 text-xs gap-2 h-8",
      md: "px-4 py-2 text-sm gap-2 h-9",
      lg: "px-5 py-2.5 text-sm gap-2.5 h-10 font-bold",
    }[size];

    const variantClasses = {
      primary:
        "bg-[#006837] text-white hover:bg-[#004D29] active:bg-[#003B1F] shadow-xs focus-visible:ring-2 focus-visible:ring-[#FFD200] border border-transparent",
      secondary:
        "bg-white text-[#374151] hover:text-[#111827] hover:bg-[#F1F3F5] border border-[#E5E7EB] shadow-xs focus-visible:ring-2 focus-visible:ring-[#006837]/30",
      tertiary:
        "bg-transparent text-[#6B7280] hover:text-[#111827] hover:bg-[#F1F3F5] border border-transparent focus-visible:ring-1 focus-visible:ring-[#006837]/30",
      destructive:
        "bg-[#DC2626] text-white hover:bg-[#B91C1C] active:bg-[#991B1B] shadow-xs focus-visible:ring-2 focus-visible:ring-[#DC2626]/30 border border-transparent",
      outline:
        "bg-transparent text-[#006837] hover:bg-[#E8F4ED] border border-[#006837]/40 shadow-xs focus-visible:ring-2 focus-visible:ring-[#FFD200]",
      accent:
        "bg-[#FFF1B8] text-[#7A5C00] hover:bg-[#FFD200] border border-[#FFD200]/60 shadow-xs focus-visible:ring-2 focus-visible:ring-[#7A5C00]/30 font-bold",
    }[variant];

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        className={`inline-flex items-center justify-center rounded-lg font-semibold transition-all duration-150 disabled:opacity-50 disabled:pointer-events-none cursor-pointer select-none ${sizeClasses} ${variantClasses} ${className}`}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        ) : (
          leftIcon
        )}
        {children}
        {!isLoading && rightIcon}
      </button>
    );
  }
);

Button.displayName = "Button";
