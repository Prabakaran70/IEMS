"use client";

import React, { useState } from "react";
import { GitBranch, ChevronDown, ChevronRight, Building, Users } from "lucide-react";

export interface BranchStat {
  id: string;
  name: string;
  code: string;
  branchManager: string;
  totalStaff: number;
  present: number;
  field: number;
  onLeave: number;
  absent: number;
  attendanceRate: string;
}

export interface ClusterStat {
  id: string;
  name: string;
  clusterManager: string;
  totalBranches: number;
  totalStaff: number;
  present: number;
  field: number;
  onLeave: number;
  absent: number;
  attendanceRate: string;
  branches: BranchStat[];
}

interface SuperAdminClusterTableProps {
  clusters: ClusterStat[];
}

export function SuperAdminClusterTable({ clusters }: SuperAdminClusterTableProps) {
  // Set default expanded state for clusters
  const [expandedClusters, setExpandedClusters] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (clusters.length > 0) {
      initial[clusters[0].id] = true; // First cluster expanded by default
    }
    return initial;
  });

  const toggleCluster = (id: string) => {
    setExpandedClusters((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-xs overflow-hidden">
      {/* Table Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#E5E7EB] bg-[#F7F8FA] flex flex-col sm:flex-row sm:items-center justify-between gap-1">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-[#006837]" />
            <h2 className="text-xs font-bold text-[#111827] uppercase tracking-wider">
              Regional Clusters & Branch Attendance
            </h2>
          </div>
          <span className="text-xs text-[#6B7280]">
            Click any cluster to view its constituent branches
          </span>
        </div>

        {/* High-Density Table */}
        <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left border-collapse text-xs">
              <thead className="bg-[#F1F3F5] border-b border-[#E5E7EB] text-[#374151] text-[11px] uppercase tracking-wider font-semibold">
                <tr>
                  <th className="py-2.5 px-4 font-semibold w-8"></th>
                  <th className="py-2.5 px-4 font-semibold">REGION / CLUSTER</th>
                  <th className="py-2.5 px-4 font-semibold">MANAGER</th>
                  <th className="py-2.5 px-4 font-semibold text-center">BRANCHES</th>
                  <th className="py-2.5 px-4 font-semibold text-center">STAFF</th>
                  <th className="py-2.5 px-4 font-semibold text-center">PRESENT</th>
                  <th className="py-2.5 px-4 font-semibold text-center">OUTDOOR</th>
                  <th className="py-2.5 px-4 font-semibold text-center">ABSENT</th>
                  <th className="py-2.5 px-4 font-semibold text-right">ATTENDANCE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {clusters.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-[#6B7280] text-xs">
                      No regional clusters configured.
                    </td>
                  </tr>
                ) : (
                  clusters.map((cluster) => {
                    const isExpanded = !!expandedClusters[cluster.id];
                    const rate = parseFloat(cluster.attendanceRate);

                    return (
                      <React.Fragment key={cluster.id}>
                        {/* Cluster Row (Clickable) */}
                        <tr
                          onClick={() => toggleCluster(cluster.id)}
                          className="hover:bg-[#E8F4ED]/35 cursor-pointer transition-colors bg-white font-medium"
                        >
                          <td className="py-3 px-4 text-[#6B7280]">
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4 text-[#006837]" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-[#6B7280]" />
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-[#111827]">{cluster.name}</div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="text-[#374151] font-medium">
                              {cluster.clusterManager}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center text-[#374151] tabular-nums">
                            {cluster.totalBranches}
                          </td>
                          <td className="py-3 px-4 text-center font-semibold text-[#111827] tabular-nums">
                            {cluster.totalStaff}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC] tabular-nums">
                              {cluster.present}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE] tabular-nums">
                              {cluster.field}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-medium tabular-nums ${cluster.absent > 0
                                  ? "bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]"
                                  : "text-[#6B7280]"
                                }`}
                            >
                              {cluster.absent}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <span
                                className={`text-xs font-bold tabular-nums ${rate >= 80 ? "text-[#006837]" : "text-[#DC2626]"
                                  }`}
                              >
                                {cluster.attendanceRate}%
                              </span>
                            </div>
                          </td>
                        </tr>

                        {/* Expandable Constituent Branches */}
                        {isExpanded && (
                          <tr className="bg-[#F7F8FA]/80 border-t border-[#E5E7EB]">
                            <td colSpan={9} className="p-0">
                                <div className="py-3 px-3 sm:px-6 space-y-2 border-l-2 border-[#006837] ml-2 sm:ml-4 my-2">
                                  <div className="flex items-center gap-2 text-xs font-semibold text-[#374151] uppercase tracking-wider mb-2">
                                    <Building className="w-3.5 h-3.5 text-[#006837]" />
                                    <span>Branches in {cluster.name}</span>
                                  </div>

                                  {cluster.branches.length === 0 ? (
                                    <div className="text-xs text-[#6B7280] py-2">
                                      No physical branches currently assigned to this cluster.
                                    </div>
                                  ) : (
                                      <div className="overflow-x-auto rounded-lg border border-[#E5E7EB] shadow-2xs">
                                        <table className="w-full min-w-[600px] text-left border-collapse text-xs bg-white">
                                          <thead className="bg-[#F1F3F5] border-b border-[#E5E7EB] text-[#374151] text-[10px] uppercase tracking-wider font-semibold">
                                            <tr>
                                              <th className="py-2 px-3">BRANCH NAME</th>
                                              <th className="py-2 px-3">BRANCH MANAGER</th>
                                              <th className="py-2 px-3 text-center">STAFF</th>
                                              <th className="py-2 px-3 text-center">IN OFFICE</th>
                                              <th className="py-2 px-3 text-center">FIELD (OD)</th>
                                              <th className="py-2 px-3 text-center">ON LEAVE</th>
                                              <th className="py-2 px-3 text-center">ABSENT</th>
                                              <th className="py-2 px-3 text-right">RATE</th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-[#E5E7EB] text-[11px]">
                                            {cluster.branches.map((b) => (
                                              <tr key={b.id} className="hover:bg-[#E8F4ED]/30">
                                                <td className="py-2 px-3">
                                                  <div className="font-semibold text-[#111827]">{b.name}</div>
                                                  <div className="text-[10px] text-[#6B7280]">{b.code}</div>
                                                </td>
                                                <td className="py-2 px-3 text-[#374151]">{b.branchManager}</td>
                                                <td className="py-2 px-3 text-center font-medium text-[#111827] tabular-nums">
                                                  {b.totalStaff}
                                                </td>
                                                <td className="py-2 px-3 text-center text-[#006837] font-semibold tabular-nums">
                                                  {b.present}
                                                </td>
                                                <td className="py-2 px-3 text-center text-[#2563EB] tabular-nums">
                                                  {b.field}
                                                </td>
                                                <td className="py-2 px-3 text-center text-[#B45309] tabular-nums">
                                                  {b.onLeave}
                                                </td>
                                                <td className="py-2 px-3 text-center tabular-nums">
                                                  <span className={b.absent > 0 ? "text-[#DC2626] font-semibold" : "text-[#6B7280]"}>
                                                    {b.absent}
                                                  </span>
                                                </td>
                                                <td className="py-2 px-3 text-right font-bold tabular-nums">
                                                  <span
                                                    className={
                                                      parseFloat(b.attendanceRate) >= 80
                                                        ? "text-[#006837]"
                                                        : "text-[#DC2626]"
                                                    }
                                                  >
                                                    {b.attendanceRate}%
                                                  </span>
                                                </td>
                                              </tr>
                                            ))}
                                          </tbody>
                                    </table>
                              </div>
                            )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
        </div>
      </div>
      );
}
