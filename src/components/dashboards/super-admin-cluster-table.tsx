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
    <div className="bg-white border border-neutral-200 rounded-md shadow-xs overflow-hidden">
      {/* Table Header */}
      <div className="px-5 py-3.5 border-b border-neutral-200 bg-neutral-50/70 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-neutral-700" />
          <h2 className="text-xs font-bold font-sans text-neutral-900 uppercase tracking-wider">
            Regional Clusters & Branch Attendance
          </h2>
        </div>
        <span className="text-xs text-neutral-500 font-sans">
          Click any cluster to view its branches
        </span>
      </div>

      {/* High-Density Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-600 font-sans text-[11px]">
            <tr>
              <th className="py-2.5 px-4 font-semibold w-8"></th>
              <th className="py-2.5 px-4 font-semibold">REGION / CLUSTER</th>
              <th className="py-2.5 px-4 font-semibold">MANAGER</th>
              <th className="py-2.5 px-4 font-semibold text-center">BRANCHES</th>
              <th className="py-2.5 px-4 font-semibold text-center">EMPLOYEES</th>
              <th className="py-2.5 px-4 font-semibold text-center">PRESENT</th>
              <th className="py-2.5 px-4 font-semibold text-center">OUTDOOR</th>
              <th className="py-2.5 px-4 font-semibold text-center">ABSENT</th>
              <th className="py-2.5 px-4 font-semibold text-right">ATTENDANCE</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200 font-sans">
            {clusters.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-neutral-500 text-xs">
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
                      className="hover:bg-neutral-50/80 cursor-pointer transition-colors bg-white font-medium"
                    >
                      <td className="py-3 px-4 text-neutral-500">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-neutral-700" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-neutral-400" />
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-neutral-900">{cluster.name}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-neutral-800 font-medium">
                          {cluster.clusterManager}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center text-neutral-700">
                        {cluster.totalBranches}
                      </td>
                      <td className="py-3 px-4 text-center font-semibold text-neutral-900">
                        {cluster.totalStaff}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {cluster.present}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                          {cluster.field}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                            cluster.absent > 0
                              ? "bg-rose-50 text-rose-700 border border-rose-200"
                              : "text-neutral-400"
                          }`}
                        >
                          {cluster.absent}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <span
                            className={`text-xs font-bold ${
                              rate >= 80 ? "text-emerald-700" : "text-rose-700"
                            }`}
                          >
                            {cluster.attendanceRate}%
                          </span>
                        </div>
                      </td>
                    </tr>

                    {/* Expandable Constituent Branches */}
                    {isExpanded && (
                      <tr className="bg-neutral-50/60 border-t border-neutral-100">
                        <td colSpan={9} className="p-0">
                          <div className="py-2.5 px-6 space-y-2 border-l-2 border-neutral-900 ml-4 my-2">
                            <div className="flex items-center gap-2 text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-2">
                              <Building className="w-3.5 h-3.5 text-neutral-500" />
                              <span>Branches in {cluster.name}</span>
                            </div>

                            {cluster.branches.length === 0 ? (
                              <div className="text-xs text-neutral-500 py-2">
                                No physical branches currently assigned to this cluster.
                              </div>
                            ) : (
                              <table className="w-full text-left border-collapse text-xs bg-white rounded border border-neutral-200 overflow-hidden shadow-2xs">
                                <thead className="bg-neutral-100/70 border-b border-neutral-200 text-neutral-600 font-mono text-[10px]">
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
                                <tbody className="divide-y divide-neutral-100 text-[11px]">
                                  {cluster.branches.map((b) => (
                                    <tr key={b.id} className="hover:bg-neutral-50/50">
                                      <td className="py-2 px-3">
                                        <div className="font-semibold text-neutral-900">{b.name}</div>
                                        <div className="text-[10px] text-neutral-400 font-mono">{b.code}</div>
                                      </td>
                                      <td className="py-2 px-3 text-neutral-700">{b.branchManager}</td>
                                      <td className="py-2 px-3 text-center font-mono font-medium text-neutral-800">
                                        {b.totalStaff}
                                      </td>
                                      <td className="py-2 px-3 text-center font-mono text-emerald-700">
                                        {b.present}
                                      </td>
                                      <td className="py-2 px-3 text-center font-mono text-blue-700">
                                        {b.field}
                                      </td>
                                      <td className="py-2 px-3 text-center font-mono text-amber-700">
                                        {b.onLeave}
                                      </td>
                                      <td className="py-2 px-3 text-center font-mono">
                                        <span className={b.absent > 0 ? "text-rose-700 font-semibold" : "text-neutral-400"}>
                                          {b.absent}
                                        </span>
                                      </td>
                                      <td className="py-2 px-3 text-right font-mono font-bold">
                                        <span
                                          className={
                                            parseFloat(b.attendanceRate) >= 80
                                              ? "text-emerald-700"
                                              : "text-rose-700"
                                          }
                                        >
                                          {b.attendanceRate}%
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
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
