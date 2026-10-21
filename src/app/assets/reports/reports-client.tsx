"use client";

import React, { useState } from "react";
import {
  BarChart3,
  Filter,
  Download,
  IndianRupee,
  Building,
  Laptop,
  Printer,
  Smartphone,
  Headphones,
  Package,
} from "lucide-react";
import { AssetCategory, AssetLocationType } from "@/types/assets";
import { getAssetReportsAction } from "@/actions/assets";

interface ReportsData {
  totalAssets: number;
  totalValuation: number;
  categoryBreakdown: Record<string, { count: number; totalValue: number }>;
  locationBreakdown: Record<string, { count: number; totalValue: number }>;
  deliveryStats: {
    received: number;
    moved: number;
    unmoved: number;
  };
  assets: any[];
}

interface Props {
  user: {
    id: string;
    name?: string | null;
  };
  branches: { id: string; name: string; code: string }[];
  initialData?: ReportsData;
}

export function AssetReportsClient({ user, branches, initialData }: Props) {
  const [data, setData] = useState<ReportsData | undefined>(initialData);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [locationType, setLocationType] = useState<string>("ALL");
  const [branchId, setBranchId] = useState<string>("ALL");
  const [category, setCategory] = useState<string>("ALL");
  const [isLoading, setIsLoading] = useState(false);

  const handleApplyFilter = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    const res = await getAssetReportsAction({
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      locationType:
        locationType !== "ALL" ? (locationType as AssetLocationType) : undefined,
      branchId: branchId !== "ALL" ? branchId : undefined,
      category: category !== "ALL" ? (category as AssetCategory) : undefined,
    });

    setIsLoading(false);
    if (res.success && res.data) {
      setData(res.data);
    }
  };

  const getCategoryIcon = (cat: string) => {
    switch (cat) {
      case "LAPTOP":
        return <Laptop className="w-4 h-4 text-blue-600" />;
      case "PRINTER":
        return <Printer className="w-4 h-4 text-purple-600" />;
      case "MOBILE":
        return <Smartphone className="w-4 h-4 text-emerald-600" />;
      case "ACCESSORY":
        return <Headphones className="w-4 h-4 text-amber-600" />;
      default:
        return <Package className="w-4 h-4 text-neutral-500" />;
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-neutral-200 gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-neutral-100 text-neutral-600 border border-neutral-200">
              Executive Audit
            </span>
            <span className="text-xs text-neutral-500 font-mono">Capital Asset Valuation</span>
          </div>
          <h1 className="text-base font-bold text-neutral-900 font-sans tracking-tight mt-1 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#087443]" />
            IT Asset Stock & Valuation Reports
          </h1>
          <p className="text-xs text-neutral-500 font-mono mt-0.5">
            Filter stock by date range, branch breakdown, and calculate total capitalized hardware valuation.
          </p>
        </div>

        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-semibold shadow-2xs transition-colors self-start sm:self-auto"
        >
          <Download className="w-4 h-4 text-neutral-500" />
          Print / Export Report
        </button>
      </div>

      {/* Date & Filter Bar (Spreadsheet criteria) */}
      <form
        onSubmit={handleApplyFilter}
        className="bg-white border border-neutral-200 p-4 rounded-md shadow-2xs space-y-3"
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-neutral-800">
          <Filter className="w-4 h-4 text-[#087443]" />
          <span>Audit Filters (Date From, Date To, Location, Branch, Category)</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 text-xs">
          <div>
            <label className="block text-neutral-600 font-medium mb-1">Date From</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400 text-xs"
            />
          </div>

          <div>
            <label className="block text-neutral-600 font-medium mb-1">Date To</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400 text-xs"
            />
          </div>

          <div>
            <label className="block text-neutral-600 font-medium mb-1">Location Office</label>
            <select
              value={locationType}
              onChange={(e) => setLocationType(e.target.value)}
              className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400 text-xs"
            >
              <option value="ALL">All Locations</option>
              <option value={AssetLocationType.BRANCH}>Branch Wise</option>
              <option value={AssetLocationType.HEAD_OFFICE}>Head Office (HO)</option>
              <option value={AssetLocationType.BACK_OFFICE}>Back Office</option>
              <option value={AssetLocationType.ADMINISTRATIVE}>Administrative</option>
              <option value={AssetLocationType.CHENNAI_OFFICE}>Chennai Office</option>
            </select>
          </div>

          <div>
            <label className="block text-neutral-600 font-medium mb-1">Branch</label>
            <select
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400 text-xs"
            >
              <option value="ALL">All Branches</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} - {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2 rounded-md bg-[#087443] hover:bg-[#075B36] text-white font-medium shadow-xs transition-colors text-xs"
            >
              {isLoading ? "Generating..." : "Apply Filter"}
            </button>
          </div>
        </div>
      </form>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-neutral-200 p-4 rounded-md shadow-2xs">
          <p className="text-xs text-neutral-500 font-medium">Total Capital Valuation</p>
          <p className="text-xl font-bold text-emerald-700 mt-1 flex items-center">
            <IndianRupee className="w-5 h-5 mr-0.5" />
            {(data?.totalValuation || 0).toLocaleString("en-IN")}
          </p>
          <span className="text-[11px] text-neutral-400 mt-1 block">
            Capitalized hardware assets
          </span>
        </div>

        <div className="bg-white border border-neutral-200 p-4 rounded-md shadow-2xs">
          <p className="text-xs text-neutral-500 font-medium">Total Stocked Hardware</p>
          <p className="text-xl font-bold text-neutral-900 mt-1">
            {data?.totalAssets || 0} Units
          </p>
          <span className="text-[11px] text-neutral-400 mt-1 block">
            Physical units registered
          </span>
        </div>

        <div className="bg-white border border-neutral-200 p-4 rounded-md shadow-2xs">
          <p className="text-xs text-emerald-700 font-medium">Received at Destination</p>
          <p className="text-xl font-bold text-emerald-700 mt-1">
            {data?.deliveryStats.received || 0} Units
          </p>
          <span className="text-[11px] text-neutral-400 mt-1 block">
            Confirmed on-premise
          </span>
        </div>

        <div className="bg-white border border-neutral-200 p-4 rounded-md shadow-2xs">
          <p className="text-xs text-amber-700 font-medium">Moved / In-Transit</p>
          <p className="text-xl font-bold text-amber-700 mt-1">
            {data?.deliveryStats.moved || 0} Units
          </p>
          <span className="text-[11px] text-neutral-400 mt-1 block">
            Dispatched & in delivery
          </span>
        </div>
      </div>

      {/* Category Breakdown Cards */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold text-neutral-700 uppercase tracking-wider">
          Category Capitalization Breakdown
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {Object.entries(data?.categoryBreakdown || {}).map(([cat, info]) => (
            <div
              key={cat}
              className="bg-white border border-neutral-200 p-4 rounded-md shadow-2xs space-y-1.5"
            >
              <div className="flex items-center gap-2">
                {getCategoryIcon(cat)}
                <span className="text-xs font-bold text-neutral-900">{cat}</span>
              </div>
              <p className="text-lg font-bold text-neutral-900">
                ₹{info.totalValue.toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-neutral-500 font-mono">{info.count} active units</p>
            </div>
          ))}
        </div>
      </div>

      {/* Location Breakdown Table */}
      <div className="bg-white border border-neutral-200 rounded-md overflow-hidden shadow-2xs">
        <div className="p-4 border-b border-neutral-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building className="w-4 h-4 text-[#087443]" />
            <h3 className="text-xs font-bold text-neutral-900">
              Location & Branch Stock Valuation Breakdown
            </h3>
          </div>
          <span className="text-xs text-neutral-500 font-mono">
            {Object.keys(data?.locationBreakdown || {}).length} Locations Reported
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-50 text-neutral-600 border-b border-neutral-200 font-semibold">
              <tr>
                <th className="p-3.5 font-medium">Location / Branch</th>
                <th className="p-3.5 font-medium text-center">Unit Count</th>
                <th className="p-3.5 font-medium text-right">Total Capital Valuation (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {Object.entries(data?.locationBreakdown || {}).map(([loc, info]) => (
                <tr key={loc} className="hover:bg-neutral-50/80 transition-colors">
                  <td className="p-3.5 font-medium text-neutral-900 flex items-center gap-2">
                    <Building className="w-3.5 h-3.5 text-neutral-400" />
                    <span>{loc.replace(/_/g, " ")}</span>
                  </td>
                  <td className="p-3.5 text-center text-neutral-700 font-mono">
                    {info.count}
                  </td>
                  <td className="p-3.5 text-right font-mono font-bold text-emerald-700">
                    ₹{info.totalValue.toLocaleString("en-IN")}
                  </td>
                </tr>
              ))}
              {Object.keys(data?.locationBreakdown || {}).length === 0 && (
                <tr>
                  <td colSpan={3} className="p-8 text-center text-neutral-400 font-mono text-xs">
                    No location breakdown data available for the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
