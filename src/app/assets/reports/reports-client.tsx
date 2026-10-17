"use client";

import React, { useState } from "react";
import {
  BarChart3,
  Calendar,
  Filter,
  Download,
  IndianRupee,
  Boxes,
  Building,
  Laptop,
  Printer,
  Smartphone,
  Headphones,
  Package,
  Truck,
  CheckCircle2,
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
        return <Laptop className="w-4 h-4 text-blue-400" />;
      case "PRINTER":
        return <Printer className="w-4 h-4 text-purple-400" />;
      case "MOBILE":
        return <Smartphone className="w-4 h-4 text-emerald-400" />;
      case "ACCESSORY":
        return <Headphones className="w-4 h-4 text-amber-400" />;
      default:
        return <Package className="w-4 h-4 text-slate-400" />;
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-indigo-500/20 p-6 rounded-2xl shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              Executive Audit
            </span>
            <span className="text-xs text-slate-400">Capital Asset Valuation</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <BarChart3 className="w-7 h-7 text-indigo-400" />
            IT Asset Stock & Valuation Reports
          </h1>
          <p className="text-sm text-slate-400">
            Manager Specification: Filter stock by Date From, Date To, branch breakdown, and calculate total capitalized hardware valuation.
          </p>
        </div>

        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 shadow transition-all"
        >
          <Download className="w-4 h-4 text-indigo-400" />
          Print / Export Report
        </button>
      </div>

      {/* Date & Filter Bar (Spreadsheet criteria) */}
      <form
        onSubmit={handleApplyFilter}
        className="bg-slate-900/80 border border-slate-800 p-4 rounded-2xl shadow-sm space-y-3"
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
          <Filter className="w-4 h-4 text-indigo-400" />
          <span>Audit Filters (Date From, Date To, Location, Category)</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 text-xs">
          <div>
            <label className="block text-slate-400 mb-1">Date From</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-slate-400 mb-1">Date To</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-slate-400 mb-1">Location Office</label>
            <select
              value={locationType}
              onChange={(e) => setLocationType(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-indigo-500"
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
            <label className="block text-slate-400 mb-1">Branch</label>
            <select
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-indigo-500"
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
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium shadow-md shadow-indigo-600/30 transition-all text-xs"
            >
              {isLoading ? "Generating..." : "Apply Filter"}
            </button>
          </div>
        </div>
      </form>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-slate-900/70 border border-slate-800 p-5 rounded-2xl">
          <p className="text-xs text-slate-400 font-medium">Total Capital Valuation</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1 flex items-center">
            <IndianRupee className="w-5 h-5 mr-0.5" />
            {(data?.totalValuation || 0).toLocaleString("en-IN")}
          </p>
          <span className="text-[11px] text-slate-500 mt-1 block">
            Capitalized hardware assets
          </span>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 p-5 rounded-2xl">
          <p className="text-xs text-slate-400 font-medium">Total Stocked Hardware</p>
          <p className="text-2xl font-bold text-white mt-1">
            {data?.totalAssets || 0} Units
          </p>
          <span className="text-[11px] text-slate-500 mt-1 block">
            Physical units registered
          </span>
        </div>

        <div className="bg-slate-900/70 border border-emerald-500/20 p-5 rounded-2xl">
          <p className="text-xs text-emerald-400 font-medium">Received at Destination</p>
          <p className="text-2xl font-bold text-emerald-300 mt-1">
            {data?.deliveryStats.received || 0} Units
          </p>
          <span className="text-[11px] text-slate-500 mt-1 block">
            Confirmed on-premise
          </span>
        </div>

        <div className="bg-slate-900/70 border border-amber-500/20 p-5 rounded-2xl">
          <p className="text-xs text-amber-400 font-medium">Moved / In-Transit</p>
          <p className="text-2xl font-bold text-amber-300 mt-1">
            {data?.deliveryStats.moved || 0} Units
          </p>
          <span className="text-[11px] text-slate-500 mt-1 block">
            Dispatched & in delivery
          </span>
        </div>
      </div>

      {/* Category Breakdown Cards */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold text-slate-300 tracking-wide uppercase">
          Category Capitalization Breakdown
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {Object.entries(data?.categoryBreakdown || {}).map(([cat, info]) => (
            <div
              key={cat}
              className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl space-y-1.5"
            >
              <div className="flex items-center gap-2">
                {getCategoryIcon(cat)}
                <span className="text-xs font-bold text-white">{cat}</span>
              </div>
              <p className="text-lg font-bold text-white">
                ₹{info.totalValue.toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-slate-400">{info.count} active units</p>
            </div>
          ))}
        </div>
      </div>

      {/* Location Breakdown Table (Manager Spreadsheet Column) */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building className="w-4 h-4 text-indigo-400" />
            <h3 className="text-sm font-semibold text-white">
              Location & Branch Stock Valuation Breakdown
            </h3>
          </div>
          <span className="text-xs text-slate-400">
            {Object.keys(data?.locationBreakdown || {}).length} Locations Reported
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="p-3.5 font-medium">Location / Branch</th>
                <th className="p-3.5 font-medium text-center">Unit Count</th>
                <th className="p-3.5 font-medium text-right">Total Capital Valuation (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {Object.entries(data?.locationBreakdown || {}).map(([loc, info]) => (
                <tr key={loc} className="hover:bg-slate-800/30 transition-colors">
                  <td className="p-3.5 font-medium text-white flex items-center gap-2">
                    <Building className="w-3.5 h-3.5 text-slate-500" />
                    <span>{loc.replace(/_/g, " ")}</span>
                  </td>
                  <td className="p-3.5 text-center text-slate-300 font-mono">
                    {info.count}
                  </td>
                  <td className="p-3.5 text-right font-mono font-bold text-emerald-400">
                    ₹{info.totalValue.toLocaleString("en-IN")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
