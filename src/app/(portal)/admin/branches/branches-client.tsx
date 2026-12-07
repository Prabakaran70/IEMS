"use client";

import React, { useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  MapPin,
  Building2,
  GitBranch,
  Plus,
  Search,
  Filter,
  Navigation,
  Edit2,
  Eye,
  Users,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Compass,
  AlertTriangle,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { SlideOver } from "@/components/ui/slide-over";
import { toast } from "@/components/ui/toast";
import { createBranchAction, updateBranchAction } from "@/actions/branches";
import { createClusterAction } from "@/actions/clusters";
import {
  BranchManagerOption,
  BranchManagerSelect,
} from "@/components/branches/branch-manager-select";

interface ClusterItem {
  id: string;
  name: string;
  clusterManagerId: string | null;
  clusterManager: {
    id: string;
    name: string;
    employeeId: string;
    email: string;
  } | null;
  _count: {
    branches: number;
  };
}

interface BranchItem {
  id: string;
  code: string;
  name: string;
  clusterId: string | null;
  cluster: {
    id: string;
    name: string;
  } | null;
  branchManagerId: string | null;
  branchManager: {
    id: string;
    name: string;
    employeeId: string;
    email: string;
  } | null;
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number;
  _count: {
    users: number;
  };
}

interface ManagerCandidate {
  id: string;
  name: string;
  employeeId: string;
  email: string;
  managedCluster?: { id: string; name: string } | null;
  managedBranch?: { id: string; name: string } | null;
}

interface BranchesClientProps {
  clusters: ClusterItem[];
  branches: BranchItem[];
  availableClusterManagers: ManagerCandidate[];
  isSuperAdmin: boolean;
  canManageBranches?: boolean;
  currentUserClusterId?: string | null;
}

export function BranchesClient({
  clusters,
  branches,
  availableClusterManagers,
  isSuperAdmin,
  canManageBranches = false,
}: BranchesClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  // Search & Filter state
  const selectedClusterFilter = searchParams.get("cluster") || "ALL";
  const [searchQuery, setSearchQuery] = useState(searchParams.get("q") || "");

  // Modals & Slide-overs
  const [isCreateClusterOpen, setIsCreateClusterOpen] = useState(false);
  const [isBranchSlideOverOpen, setIsBranchSlideOverOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<BranchItem | null>(null);
  const [viewingBranch, setViewingBranch] = useState<BranchItem | null>(null);

  // Cluster Form State
  const [clusterForm, setClusterForm] = useState({
    name: "",
    clusterManagerId: "",
  });
  const [clusterErrors, setClusterErrors] = useState<Record<string, string>>({});

  // Branch Form State
  const [branchForm, setBranchForm] = useState({
    code: "",
    name: "",
    clusterId: clusters[0]?.id || "",
    branchManagerId: "",
    latitude: 12.9716,
    longitude: 77.5946,
    geofenceRadiusMeters: 100,
  });
  const [branchErrors, setBranchErrors] = useState<Record<string, string>>({});
  const [selectedBranchManager, setSelectedBranchManager] =
    useState<BranchManagerOption | null>(null);
  const [isLoadingNextCode, setIsLoadingNextCode] = useState(false);
  const hasManuallyEditedCodeRef = useRef(false);
  const nextCodeAbortRef = useRef<AbortController | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  // URL query updater
  const updateUrlParams = (cluster: string, query: string) => {
    const params = new URLSearchParams();
    if (cluster && cluster !== "ALL") params.set("cluster", cluster);
    if (query.trim()) params.set("q", query.trim());
    router.push(`/admin/branches?${params.toString()}`);
  };

  const handleClusterFilterChange = (clusterId: string) => {
    updateUrlParams(clusterId, searchQuery);
  };

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    updateUrlParams(selectedClusterFilter, val);
  };

  // Filter branches
  const filteredBranches = branches.filter((branch) => {
    const matchesCluster =
      selectedClusterFilter === "ALL" || branch.clusterId === selectedClusterFilter;
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      branch.code.toLowerCase().includes(q) ||
      branch.name.toLowerCase().includes(q) ||
      (branch.cluster && branch.cluster.name.toLowerCase().includes(q)) ||
      (branch.branchManager && branch.branchManager.name.toLowerCase().includes(q));

    return matchesCluster && matchesSearch;
  });

  // Open Add Branch Slide-over
  const handleOpenAddBranch = () => {
    nextCodeAbortRef.current?.abort();
    hasManuallyEditedCodeRef.current = false;

    setEditingBranch(null);
    setSelectedBranchManager(null);
    setBranchForm({
      code: "",
      name: "",
      clusterId: selectedClusterFilter !== "ALL" ? selectedClusterFilter : clusters[0]?.id || "",
      branchManagerId: "",
      latitude: 13.0827,
      longitude: 80.2707,
      geofenceRadiusMeters: 100,
    });
    setBranchErrors({});
    setLocationNotice(null);
    setIsBranchSlideOverOpen(true);

    const controller = new AbortController();
    nextCodeAbortRef.current = controller;
    setIsLoadingNextCode(true);

    fetch("/api/branches/next-code", {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || !data.success || !data.code) {
          throw new Error(data.error || "Unable to generate branch code");
        }
        if (!hasManuallyEditedCodeRef.current && !controller.signal.aborted) {
          setBranchForm((prev) => ({ ...prev, code: data.code }));
        }
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        toast.error(
          err instanceof Error
            ? err.message
            : "Could not auto-generate branch code. Please enter one manually."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingNextCode(false);
        }
      });
  };

  // Open Edit Branch Slide-over
  const handleOpenEditBranch = (branch: BranchItem) => {
    nextCodeAbortRef.current?.abort();
    hasManuallyEditedCodeRef.current = true;
    setIsLoadingNextCode(false);

    setEditingBranch(branch);
    setSelectedBranchManager(
      branch.branchManager
        ? {
            id: branch.branchManager.id,
            name: branch.branchManager.name,
            employeeId: branch.branchManager.employeeId,
            email: branch.branchManager.email,
          }
        : null
    );
    setBranchForm({
      code: branch.code,
      name: branch.name,
      clusterId: branch.clusterId || "",
      branchManagerId: branch.branchManagerId || "",
      latitude: branch.latitude,
      longitude: branch.longitude,
      geofenceRadiusMeters: branch.geofenceRadiusMeters,
    });
    setBranchErrors({});
    setLocationNotice(null);
    setIsBranchSlideOverOpen(true);
  };

  // Browser Geolocation Helper
  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocationNotice("Geolocation is not supported by your browser");
      return;
    }

    setIsLocating(true);
    setLocationNotice(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = parseFloat(position.coords.latitude.toFixed(6));
        const lng = parseFloat(position.coords.longitude.toFixed(6));
        setBranchForm((prev) => ({
          ...prev,
          latitude: lat,
          longitude: lng,
        }));
        setIsLocating(false);
        setLocationNotice(`Acquired GPS accuracy ~${Math.round(position.coords.accuracy)}m`);
      },
      (error) => {
        setIsLocating(false);
        setLocationNotice(`Location acquisition failed: ${error.message}`);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Submit Cluster
  const handleClusterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setClusterErrors({});

    startTransition(async () => {
      const res = await createClusterAction(clusterForm);
      if (res.success) {
        setIsCreateClusterOpen(false);
        setClusterForm({ name: "", clusterManagerId: "" });
        toast.success("Cluster created successfully.");
        router.refresh();
      } else {
        if (res.fieldErrors) setClusterErrors(res.fieldErrors);
        if (res.error) toast.error(res.error);
      }
    });
  };

  // Submit Branch
  const handleBranchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setBranchErrors({});

    startTransition(async () => {
      let res;
      if (editingBranch) {
        res = await updateBranchAction(editingBranch.id, branchForm);
      } else {
        res = await createBranchAction(branchForm);
      }

      if (res.success) {
        setIsBranchSlideOverOpen(false);
        toast.success(
          editingBranch
            ? `Branch "${branchForm.code}" updated successfully.`
            : `Branch "${branchForm.code}" created successfully with ${branchForm.geofenceRadiusMeters}m geofence.`
        );
        router.refresh();
      } else {
        if (res.fieldErrors) setBranchErrors(res.fieldErrors);
        if (res.error) toast.error(res.error);
      }
    });
  };

  // Filter manager candidates who are not already leading another cluster
  const availableCMs = availableClusterManagers.filter((cm) => !cm.managedCluster);

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-neutral-200 gap-3">
        <div>
          <h1 className="text-base font-bold text-neutral-900 font-sans tracking-tight">
            Network Topology & Geofences
          </h1>
          <p className="text-xs text-neutral-500 font-mono mt-0.5">
            Physical branch coordinates (Lat/Lng), geofence radii, and regional cluster governance
          </p>
        </div>

        {canManageBranches && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setClusterForm({ name: "", clusterManagerId: "" });
                  setClusterErrors({});
                  setIsCreateClusterOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-semibold shadow-xs transition-colors"
              >
                <GitBranch className="w-3.5 h-3.5 text-neutral-500" />
                Create Cluster
              </button>
              <button
                type="button"
                onClick={handleOpenAddBranch}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#006837] text-white hover:bg-[#004D29] text-xs font-semibold shadow-xs transition-colors focus:ring-2 focus:ring-[#FFD200]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add New Branch
              </button>
            </div>
        )}
          </div>



      {/* SECTION 1: CLUSTER MANAGEMENT OVERVIEW (TOP STRIP) */}
        <div className="bg-white border border-neutral-200 rounded-md p-3.5 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-neutral-500" />
                <h2 className="text-xs font-bold text-neutral-900 uppercase tracking-tight">
                  Operational Regional Clusters ({clusters.length})
                </h2>
              </div>
              <span className="text-[11px] font-mono text-neutral-400">
                Click cluster to scope view
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
              {/* "All Clusters" chip */}
              <div
                onClick={() => handleClusterFilterChange("ALL")}
                className={`p-2.5 rounded-lg border cursor-pointer transition-all ${selectedClusterFilter === "ALL"
                    ? "bg-[#006837] text-white border-[#006837] shadow-sm"
                    : "bg-[#F7F8FA] hover:bg-[#E8F4ED]/40 text-[#111827] border-[#E5E7EB]"
                  }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold truncate">All Network Clusters</span>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${selectedClusterFilter === "ALL"
                        ? "bg-[#004D29] text-white"
                        : "bg-[#E5E7EB] text-[#374151]"
                      }`}
                  >
                    {branches.length} Branches
                  </span>
                </div>
                <p
                  className={`text-[11px] font-mono truncate ${selectedClusterFilter === "ALL" ? "text-[#E8F4ED]" : "text-[#6B7280]"
                    }`}
                >
                  Enterprise Whole Network
                </p>
              </div>

              {/* Individual Clusters */}
              {clusters.map((cluster) => {
                const isSelected = selectedClusterFilter === cluster.id;
                return (
                  <div
                    key={cluster.id}
                    onClick={() => handleClusterFilterChange(cluster.id)}
                    className={`p-2.5 rounded-lg border cursor-pointer transition-all ${isSelected
                        ? "bg-[#006837] text-white border-[#006837] shadow-sm"
                        : "bg-[#F7F8FA] hover:bg-[#E8F4ED]/40 text-[#111827] border-[#E5E7EB]"
                      }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold truncate" title={cluster.name}>
                        {cluster.name}
                      </span>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${isSelected
                            ? "bg-[#004D29] text-white"
                            : "bg-[#E5E7EB] text-[#374151]"
                          }`}
                      >
                        {cluster._count.branches} Branches
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-[11px] font-mono truncate">
                      <span
                        className={isSelected ? "text-[#A9D8BC]" : "text-[#6B7280]"}
                      >
                        Lead:
                      </span>
                      {cluster.clusterManager ? (
                        <span
                          className={`truncate font-medium ${isSelected ? "text-white" : "text-[#111827]"
                            }`}
                          title={`${cluster.clusterManager.name} (${cluster.clusterManager.employeeId})`}
                        >
                          {cluster.clusterManager.name}
                        </span>
                      ) : (
                        <span className="text-amber-700 bg-amber-50 px-1 rounded text-[10px] border border-amber-200">
                          Unassigned
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* FILTER & SEARCH TOOLBAR */}
          <div className="bg-white p-2.5 rounded-md border border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
                {/* Search Input */}
                <div className="relative w-full sm:w-72">
                  <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    placeholder="Search branch code, name, cluster, manager..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900 placeholder:text-neutral-400"
                  />
                </div>

                {/* Cluster Dropdown selector */}
                  <div className="flex items-center gap-1.5 w-full sm:w-auto">
                    <Filter className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    <select
                      value={selectedClusterFilter}
                      onChange={(e) => handleClusterFilterChange(e.target.value)}
                      className="w-full sm:w-auto px-2.5 py-1.5 text-xs rounded border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-800"
                    >
                      <option value="ALL">All Clusters ({clusters.length})</option>
                      {clusters.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c._count.branches})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs font-mono text-neutral-500">
                  <span>
                    Displaying <strong className="text-neutral-900">{filteredBranches.length}</strong> of {branches.length} branches
                  </span>
                </div>
              </div>

              {/* SECTION 2: HIGH-DENSITY BRANCH MANAGEMENT TABLE */}
              <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[820px] text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#E5E7EB] bg-[#F1F3F5] text-[11px] font-mono font-medium text-[#374151] uppercase tracking-wider h-9">
                          <th className="px-4 py-2 font-medium">Branch Code</th>
                          <th className="px-4 py-2 font-medium">Branch Name</th>
                          <th className="px-4 py-2 font-medium">Cluster</th>
                          <th className="px-4 py-2 font-medium">Branch Manager</th>
                          <th className="px-4 py-2 font-medium">Location (Lat, Lng)</th>
                          <th className="px-4 py-2 font-medium text-center">Geofence</th>
                          <th className="px-4 py-2 font-medium text-right">Staff Count</th>
                          <th className="px-4 py-2 font-medium text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E7EB] text-xs">
                        {filteredBranches.length === 0 ? (
                          <tr>
                            <td
                              colSpan={8}
                              className="px-4 py-10 text-center text-xs text-[#6B7280] font-mono"
                            >
                              No branches matched the selected cluster and search filter.
                            </td>
                          </tr>
                        ) : (
                          filteredBranches.map((branch) => (
                            <tr
                              key={branch.id}
                              className="hover:bg-[#E8F4ED]/20 transition-colors h-9"
                            >
                              <td className="px-4 py-1.5 font-mono font-bold text-[#111827]">
                                {branch.code}
                              </td>
                              <td className="px-4 py-1.5 font-medium text-[#111827]">
                                <div className="flex items-center gap-1.5">
                                  <Building2 className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                                  <span className="truncate">{branch.name}</span>
                                </div>
                              </td>
                              <td className="px-4 py-1.5 text-[#374151] font-medium">
                                {branch.cluster?.name || "Independent"}
                              </td>
                              <td className="px-4 py-1.5">
                                {branch.branchManager ? (
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-medium text-[#111827]">
                                      {branch.branchManager.name}
                                    </span>
                                    <span className="text-[10px] font-mono text-[#6B7280]">
                                      ({branch.branchManager.employeeId})
                                    </span>
                                  </div>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium border bg-amber-50 text-amber-800 border-amber-200 font-mono">
                                    <AlertTriangle className="w-3 h-3 text-amber-600" />
                                    Unassigned
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-1.5 font-mono text-[#6B7280] text-[11px]">
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="w-3 h-3 text-neutral-400" />
                                  {branch.latitude.toFixed(4)}, {branch.longitude.toFixed(4)}
                                </span>
                              </td>
                              <td className="px-4 py-1.5 text-center font-mono">
                                <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium border bg-[#E8F4ED] text-[#006837] border-[#A9D8BC]">
                                  <Compass className="w-3 h-3 text-[#006837]" />
                                  {branch.geofenceRadiusMeters}m
                                </span>
                              </td>
                              <td className="px-4 py-1.5 text-right font-mono text-neutral-700">
                                <span className="inline-flex items-center gap-1">
                                  <Users className="w-3 h-3 text-neutral-400" />
                                  {branch._count.users}
                                </span>
                              </td>
                              <td className="px-4 py-1.5 text-right">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setViewingBranch(branch)}
                                    title="View branch details"
                                    className="p-1 rounded text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 border border-transparent hover:border-neutral-200 transition-colors"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                  {canManageBranches && (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenEditBranch(branch)}
                                      title="Edit branch configuration"
                                      className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-700 hover:text-neutral-900 px-2 py-0.5 rounded hover:bg-neutral-100 border border-neutral-200 transition-colors"
                                    >
                                      <Edit2 className="w-3 h-3" />
                                      Edit
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                </div>
                  <div className="px-4 py-2 border-t border-neutral-200 bg-neutral-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] font-mono text-neutral-500">
                    <span>Default geofence perimeter: 100 meters &bull; GPS verified on punch</span>
                    <span>Role-scoped access enforced</span>
                  </div>
                </div>

                {/* MODAL: CREATE CLUSTER */}
                <Modal
                  isOpen={isCreateClusterOpen}
                  onClose={() => setIsCreateClusterOpen(false)}
                  title="Create Operational Cluster"
                  description="Establish a regional administrative cluster and designate cluster leadership"
                >
                  <form onSubmit={handleClusterSubmit} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">
                        Cluster Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={clusterForm.name}
                        onChange={(e) =>
                          setClusterForm({ ...clusterForm, name: e.target.value })
                        }
                        placeholder="e.g. South Metro Cluster, Western Region"
                        className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                        required
                      />
                      {clusterErrors.name && (
                        <p className="text-[11px] text-red-600 mt-1">
                          {clusterErrors.name}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">
                        Assign Cluster Manager
                      </label>
                      <select
                        value={clusterForm.clusterManagerId}
                        onChange={(e) =>
                          setClusterForm({
                            ...clusterForm,
                            clusterManagerId: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                      >
                        <option value="">-- Leave Unassigned for now --</option>
                        {availableCMs.map((cm) => (
                          <option key={cm.id} value={cm.id}>
                            {cm.name} ({cm.employeeId}) &bull; {cm.email}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-neutral-500 font-mono mt-1">
                        Filtered to users designated as CLUSTER_MANAGER not currently heading another cluster.
                      </p>
                      {clusterErrors.clusterManagerId && (
                        <p className="text-[11px] text-red-600 mt-1">
                          {clusterErrors.clusterManagerId}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
                      <button
                        type="button"
                        onClick={() => setIsCreateClusterOpen(false)}
                        className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-medium transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isPending}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#006837] text-white hover:bg-[#004D29] text-xs font-semibold shadow-xs transition-colors focus:ring-2 focus:ring-[#FFD200] disabled:opacity-50"
                      >
                        {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        Create Cluster
                      </button>
                    </div>
                  </form>
                </Modal>

                {/* SLIDE-OVER: ADD / EDIT BRANCH */}
                <SlideOver
                  isOpen={isBranchSlideOverOpen}
                  onClose={() => setIsBranchSlideOverOpen(false)}
                  title={editingBranch ? `Edit Branch: ${editingBranch.code}` : "Add New Branch"}
                  description="Configure physical branch location, geofence radius, and assigned branch manager"
                  width="max-w-xl"
                >
                  <form onSubmit={handleBranchSubmit} className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-neutral-700 mb-1">
                            Branch Code <span className="text-red-500">*</span>
                          </label>
                          <div className="relative">
                            <input
                              type="text"
                              value={branchForm.code}
                              onChange={(e) => {
                                hasManuallyEditedCodeRef.current = true;
                                setBranchForm((prev) => ({
                                  ...prev,
                                  code: e.target.value.toUpperCase(),
                                }));
                                if (branchErrors.code) {
                                  setBranchErrors((prev) => ({ ...prev, code: "" }));
                                }
                              }}
                              placeholder={isLoadingNextCode ? "Generating..." : "e.g. BR-001"}
                              className="w-full px-3 py-2 pr-8 text-xs font-mono uppercase border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                              required
                            />
                            {isLoadingNextCode && (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-neutral-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            )}
                          </div>
                          {branchErrors.code && (
                            <p className="text-[11px] text-red-600 mt-1">
                              {branchErrors.code}
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-neutral-700 mb-1">
                            Branch Name <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={branchForm.name}
                            onChange={(e) =>
                              setBranchForm({ ...branchForm, name: e.target.value })
                            }
                            placeholder="e.g. Branch 003 - Chennai Central"
                            className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                            required
                          />
                          {branchErrors.name && (
                            <p className="text-[11px] text-red-600 mt-1">
                              {branchErrors.name}
                            </p>
                          )}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1">
                          Parent Cluster <span className="text-neutral-400 font-normal">(Optional)</span>
                        </label>
                        <select
                          value={branchForm.clusterId}
                          onChange={(e) =>
                            setBranchForm({ ...branchForm, clusterId: e.target.value })
                          }
                          className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                        >
                          <option value="">-- None / Standalone Branch --</option>
                          {clusters.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                        {branchErrors.clusterId && (
                          <p className="text-[11px] text-red-600 mt-1">
                            {branchErrors.clusterId}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1">
                          Branch Manager
                        </label>
                        <BranchManagerSelect
                          value={branchForm.branchManagerId}
                          selectedManager={selectedBranchManager}
                          editingBranchId={editingBranch?.id ?? null}
                          onChange={(manager) => {
                            setSelectedBranchManager(manager);
                            setBranchForm((prev) => ({
                              ...prev,
                              branchManagerId: manager?.id || "",
                            }));
                            if (branchErrors.branchManagerId) {
                              setBranchErrors((prev) => ({
                                ...prev,
                                branchManagerId: "",
                              }));
                            }
                          }}
                          error={branchErrors.branchManagerId}
                          disabled={isPending}
                        />
                        <p className="text-[11px] text-neutral-500 font-mono mt-1">
                          Only active employees with Branch Manager role level are eligible.
                        </p>
                        {branchErrors.branchManagerId && (
                          <p className="text-[11px] text-red-600 mt-1">
                            {branchErrors.branchManagerId}
                          </p>
                        )}
                      </div>

                      {/* Location & GPS Helper */}
                      <div className="p-3 bg-neutral-50 rounded-md border border-neutral-200 space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <span className="text-xs font-bold text-neutral-900 flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-neutral-600" />
                              Physical Geofence Coordinates
                            </span>
                            <button
                              type="button"
                              onClick={handleGetCurrentLocation}
                              disabled={isLocating}
                              className="self-start sm:self-auto inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white hover:bg-neutral-100 border border-neutral-200 text-[11px] font-semibold text-neutral-700 shadow-2xs transition-colors disabled:opacity-50"
                            >
                              {isLocating ? (
                                <Loader2 className="w-3 h-3 animate-spin text-neutral-500" />
                              ) : (
                                <Navigation className="w-3 h-3 text-neutral-600" />
                              )}
                              Use Current Browser Location
                            </button>
                          </div>

                          {locationNotice && (
                            <p className="text-[11px] font-mono text-neutral-600 bg-white p-1.5 rounded border border-neutral-200">
                              {locationNotice}
                            </p>
                          )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-[11px] font-mono text-neutral-600 mb-1">
                                  Latitude (Float) <span className="text-red-500">*</span>
                                </label>
                                <input
                                  type="number"
                                  step="0.000001"
                                  value={branchForm.latitude}
                                  onChange={(e) =>
                                    setBranchForm({
                                      ...branchForm,
                                      latitude: parseFloat(e.target.value) || 0,
                                    })
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-neutral-200 rounded bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                                  required
                                />
                                {branchErrors.latitude && (
                                  <p className="text-[11px] text-red-600 mt-1">
                                    {branchErrors.latitude}
                                  </p>
                                )}
                              </div>

                              <div>
                                <label className="block text-[11px] font-mono text-neutral-600 mb-1">
                                  Longitude (Float) <span className="text-red-500">*</span>
                                </label>
                                <input
                                  type="number"
                                  step="0.000001"
                                  value={branchForm.longitude}
                                  onChange={(e) =>
                                    setBranchForm({
                                      ...branchForm,
                                      longitude: parseFloat(e.target.value) || 0,
                                    })
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-neutral-200 rounded bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                                  required
                                />
                                {branchErrors.longitude && (
                                  <p className="text-[11px] text-red-600 mt-1">
                                    {branchErrors.longitude}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* Geofence Radius Slider */}
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <label className="text-xs font-semibold text-neutral-700">
                                  Geofence Boundary Radius
                                </label>
                                <span className="text-xs font-mono font-bold text-neutral-900 px-1.5 py-0.5 rounded bg-white border border-neutral-200">
                                  {branchForm.geofenceRadiusMeters} meters
                                </span>
                              </div>
                              <input
                                type="range"
                                min="50"
                                max="500"
                                step="10"
                                value={branchForm.geofenceRadiusMeters}
                                onChange={(e) =>
                                  setBranchForm({
                                    ...branchForm,
                                    geofenceRadiusMeters: parseInt(e.target.value, 10),
                                  })
                                }
                                className="w-full h-1.5 bg-neutral-200 rounded-lg appearance-none cursor-pointer accent-[#006837]"
                              />
                              <div className="flex justify-between text-[10px] font-mono text-neutral-400 mt-0.5">
                                <span>50m (Strict)</span>
                                <span>100m (Standard)</span>
                                <span>250m</span>
                                <span>500m (Max)</span>
                              </div>
                              {branchErrors.geofenceRadiusMeters && (
                                <p className="text-[11px] text-red-600 mt-1">
                                  {branchErrors.geofenceRadiusMeters}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-2 pt-4 border-t border-neutral-200">
                            <button
                              type="button"
                              onClick={() => setIsBranchSlideOverOpen(false)}
                              className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-medium transition-colors"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={isPending}
                              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#006837] text-white hover:bg-[#004D29] text-xs font-semibold shadow-xs transition-colors focus:ring-2 focus:ring-[#FFD200] disabled:opacity-50"
                            >
                              {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                              {editingBranch ? "Update Branch" : "Deploy Branch"}
                            </button>
                          </div>
                        </form>
                      </SlideOver>

                      {/* MODAL: VIEW BRANCH DETAILS */}
                      <Modal
                        isOpen={!!viewingBranch}
                        onClose={() => setViewingBranch(null)}
                        title={`Branch Details: ${viewingBranch?.name || ""}`}
                        description="Operational overview and staff allocations"
                      >
                        {viewingBranch && (
                          <div className="space-y-4">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-neutral-50 p-3 rounded-md border border-neutral-200 font-mono">
                                <div>
                                  <span className="text-neutral-500 block text-[11px]">Branch Code:</span>
                                  <span className="font-bold text-neutral-900">{viewingBranch.code}</span>
                                </div>
                                <div>
                                  <span className="text-neutral-500 block text-[11px]">Cluster:</span>
                                  <span className="font-semibold text-neutral-900">{viewingBranch.cluster?.name || "Independent"}</span>
                                </div>
                                <div>
                                  <span className="text-neutral-500 block text-[11px]">Branch Manager:</span>
                                  <span className="font-semibold text-neutral-900">
                                    {viewingBranch.branchManager
                                      ? `${viewingBranch.branchManager.name} (${viewingBranch.branchManager.employeeId})`
                                      : "Unassigned"}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-neutral-500 block text-[11px]">Total Stationed Staff:</span>
                                  <span className="font-bold text-neutral-900">{viewingBranch._count.users} members</span>
                                </div>
                                <div>
                                  <span className="text-neutral-500 block text-[11px]">GPS Coordinates:</span>
                                  <span className="text-neutral-900">
                                    {viewingBranch.latitude.toFixed(6)}, {viewingBranch.longitude.toFixed(6)}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-neutral-500 block text-[11px]">Geofence Perimeter:</span>
                                  <span className="text-emerald-700 font-bold">{viewingBranch.geofenceRadiusMeters} meters</span>
                                </div>
                              </div>

                              <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-200">
                                <button
                                  type="button"
                                  onClick={() => setViewingBranch(null)}
                                  className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-medium"
                                >
                                  Close
                                </button>
                                {isSuperAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const branch = viewingBranch;
                                      setViewingBranch(null);
                                      handleOpenEditBranch(branch);
                                    }}
                                    className="px-3 py-1.5 rounded-md bg-neutral-900 text-white hover:bg-neutral-800 text-xs font-semibold"
                                  >
                                    Edit Configuration
                                  </button>
                                )}
                              </div>
                            </div>
        )}
                          </Modal>
    </div>
                    );
}
