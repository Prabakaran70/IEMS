import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function Table({
  className = "",
  children,
  ...props
}: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <div className="w-full overflow-x-auto rounded-xl border border-[#E5E7EB] bg-white shadow-xs">
      <table
        className={`w-full text-left border-collapse text-xs text-[#111827] ${className}`}
        {...props}
      >
        {children}
      </table>
    </div>
  );
}

export function TableHeader({
  className = "",
  children,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead
      className={`bg-[#F1F3F5] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#374151] uppercase tracking-wider ${className}`}
      {...props}
    >
      {children}
    </thead>
  );
}

export function TableBody({
  className = "",
  children,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <tbody className={`divide-y divide-[#E5E7EB] ${className}`} {...props}>
      {children}
    </tbody>
  );
}

export function TableRow({
  className = "",
  isSelected = false,
  children,
  ...props
}: React.HTMLAttributes<HTMLTableRowElement> & { isSelected?: boolean }) {
  return (
    <tr
      className={`transition-colors h-10 ${isSelected
          ? "bg-[#E8F4ED]"
          : "hover:bg-[#E8F4ED]/35 bg-white"
        } ${className}`}
      {...props}
    >
      {children}
    </tr>
  );
}

export function TableHead({
  className = "",
  children,
  ...props
}: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={`px-4 py-2.5 font-semibold text-[#374151] select-none ${className}`}
      {...props}
    >
      {children}
    </th>
  );
}

export function TableCell({
  className = "",
  children,
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td className={`px-4 py-2.5 ${className}`} {...props}>
      {children}
    </td>
  );
}

export function TablePagination({
  currentPage,
  totalPages,
  onPageChange,
  totalItems,
  startIndex,
  endIndex,
}: {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  totalItems?: number;
  startIndex?: number;
  endIndex?: number;
}) {
  return (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 border-t border-[#E5E7EB] bg-[#F7F8FA]/60 text-xs text-[#6B7280]">
        <div>
          {totalItems !== undefined && startIndex !== undefined && endIndex !== undefined ? (
            <span>
              Showing <strong className="text-[#111827]">{startIndex}</strong> to{" "}
              <strong className="text-[#111827]">{endIndex}</strong> of{" "}
              <strong className="text-[#111827]">{totalItems}</strong> records
            </span>
          ) : (
            <span>
              Page <strong className="text-[#111827]">{currentPage}</strong> of{" "}
              <strong className="text-[#111827]">{totalPages}</strong>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage <= 1}
            className="p-1.5 rounded-md border border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F1F3F5] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            title="Previous Page"
            aria-label="Previous Page"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="px-2 font-medium text-[#111827]">{currentPage}</span>
          <button
            type="button"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage >= totalPages}
            className="p-1.5 rounded-md border border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F1F3F5] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            title="Next Page"
            aria-label="Next Page"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      );
}
