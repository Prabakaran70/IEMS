import React from "react";
import { Search, X } from "lucide-react";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className = "",
      error,
      leftIcon,
      rightIcon,
      disabled,
      type = "text",
      ...props
    },
    ref
  ) => {
    return (
      <div className="w-full">
        <div className="relative flex items-center">
          {leftIcon && (
            <div className="absolute left-3 text-[#6B7280] pointer-events-none flex items-center">
              {leftIcon}
            </div>
          )}
          <input
            ref={ref}
            type={type}
            disabled={disabled}
            className={`w-full h-9 rounded-lg border text-xs text-[#111827] placeholder:text-[#6B7280]/60 transition-colors bg-white focus:outline-hidden focus:border-[#006837] focus:ring-2 focus:ring-[#006837]/20 disabled:bg-[#F1F3F5] disabled:text-[#6B7280] disabled:cursor-not-allowed ${
              leftIcon ? "pl-9" : "px-3"
            } ${rightIcon ? "pr-9" : "px-3"} ${
              error
                ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/20"
                : "border-[#E5E7EB]"
            } ${className}`}
            {...props}
          />
          {rightIcon && (
            <div className="absolute right-3 text-[#6B7280] flex items-center">
              {rightIcon}
            </div>
          )}
        </div>
        {error && (
          <p className="text-[11px] font-medium text-[#DC2626] mt-1">{error}</p>
        )}
      </div>
    );
  }
);
Input.displayName = "Input";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className = "", error, disabled, rows = 3, ...props }, ref) => {
    return (
      <div className="w-full">
        <textarea
          ref={ref}
          rows={rows}
          disabled={disabled}
          className={`w-full p-2.5 rounded-lg border text-xs text-[#111827] placeholder:text-[#6B7280]/60 transition-colors bg-white focus:outline-hidden focus:border-[#006837] focus:ring-2 focus:ring-[#006837]/20 disabled:bg-[#F1F3F5] disabled:text-[#6B7280] disabled:cursor-not-allowed ${
            error
              ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/20"
              : "border-[#E5E7EB]"
          } ${className}`}
          {...props}
        />
        {error && (
          <p className="text-[11px] font-medium text-[#DC2626] mt-1">{error}</p>
        )}
      </div>
    );
  }
);
Textarea.displayName = "Textarea";

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className = "", error, disabled, children, ...props }, ref) => {
    return (
      <div className="w-full">
        <select
          ref={ref}
          disabled={disabled}
          className={`w-full h-9 px-3 rounded-lg border text-xs text-[#111827] transition-colors bg-white focus:outline-hidden focus:border-[#006837] focus:ring-2 focus:ring-[#006837]/20 disabled:bg-[#F1F3F5] disabled:text-[#6B7280] disabled:cursor-not-allowed ${
            error
              ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/20"
              : "border-[#E5E7EB]"
          } ${className}`}
          {...props}
        >
          {children}
        </select>
        {error && (
          <p className="text-[11px] font-medium text-[#DC2626] mt-1">{error}</p>
        )}
      </div>
    );
  }
);
Select.displayName = "Select";

export function FormLabel({
  children,
  required,
  className = "",
  htmlFor,
}: {
  children: React.ReactNode;
  required?: boolean;
  className?: string;
  htmlFor?: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={`block text-xs font-medium text-[#374151] mb-1 select-none ${className}`}
    >
      {children}
      {required && <span className="text-[#DC2626] ml-0.5">*</span>}
    </label>
  );
}

export function SearchInput({
  value,
  onChange,
  onClear,
  placeholder = "Search...",
  className = "",
}: {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClear?: () => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={`relative flex items-center ${className}`}>
      <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-3 pointer-events-none" />
      <input
        type="text"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="w-full h-9 pl-9 pr-8 text-xs bg-[#F1F3F5]/60 hover:bg-[#F1F3F5] focus:bg-white rounded-lg border border-[#E5E7EB] text-[#111827] placeholder:text-[#6B7280] focus:outline-hidden focus:border-[#006837] focus:ring-2 focus:ring-[#006837]/20 transition-all"
      />
      {value && onClear && (
        <button
          type="button"
          onClick={onClear}
          className="absolute right-2.5 text-[#6B7280] hover:text-[#111827] p-0.5 rounded cursor-pointer"
          aria-label="Clear search"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
