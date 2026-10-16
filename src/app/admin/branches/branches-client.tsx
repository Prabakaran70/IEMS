"use client";

import React, { useState, useTransition } from "react";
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
  Trash2,
  Layers,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { SlideOver } from "@/components/ui/slide-over";
import {
  createBranchAction,
  updateBranchAction,
  deleteBranchAction,
} from "@/actions/branches";
import {
  createClusterAction,
  updateClusterAction,
  deleteClusterAction,
} from "@/actions/clusters";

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
  availableBranchManagers: ManagerCandidate[];
  isSuperAdmin: boolean;
  currentUserClusterId?: string | null;
}

export function BranchesClient({
  clusters,
  branches,
  availableClusterManagers,
  availableBranchManagers,
  isSuperAdmin,
}: BranchesClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  // Search & Filter state
  const selectedClusterFilter = searchParams.get("cluster") || "ALL";
  const [searchQuery, setSearchQuery] = useState(searchParams.get("q") || "");

  // Notifications
  const [serverFeedback, setServerFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Modals & Slide-overs
  const [isCreateClusterOpen, setIsCreateClusterOpen] = useState(false);
  const [editingCluster, setEditingCluster] = useState<ClusterItem | null>(null);
  const [deletingCluster, setDeletingCluster] = useState<ClusterItem | null>(null);
  const [unlinkBranchesOnDelete, setUnlinkBranchesOnDelete] = useState(true);

  const [isBranchSlideOverOpen, setIsBranchSlideOverOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<BranchItem | null>(null);
  const [deletingBranch, setDeletingBranch] = useState<BranchItem | null>(null);
  const [viewingBranch, setViewingBranch] = useState<BranchItem | null>(null);

  // Cluster Form State (Create / Edit)
  const [clusterForm, setClusterForm] = useState({
    name: "",
    clusterManagerId: "",
  });
  const [clusterErrors, setClusterErrors] = useState<Record<string, string>>({});

  // Branch Form State
  const [branchForm, setBranchForm] = useState({
    code: "",
    name: "",
    clusterId: "",
    branchManagerId: "",
    latitude: 12.9716,
    longitude: 77.5946,
    geofenceRadiusMeters: 100,
  });
  const [branchErrors, setBranchErrors] = useState<Record<string, string>>({});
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
    let matchesCluster = true;
    if (selectedClusterFilter === "ALL") {
      matchesCluster = true;
    } else if (selectedClusterFilter === "INDEPENDENT") {
      matchesCluster = !branch.clusterId;
    } else {
      matchesCluster = branch.clusterId === selectedClusterFilter;
    }

    const q = searchQuery.toLowerCase().trim();
    const clusterName = branch.cluster?.name || "Independent Standalone";
    const matchesSearch =
      !q ||
      branch.code.toLowerCase().includes(q) ||
      branch.name.toLowerCase().includes(q) ||
      clusterName.toLowerCase().includes(q) ||
      (branch.branchManager && branch.branchManager.name.toLowerCase().includes(q));

    return matchesCluster && matchesSearch;
  });

  const independentBranchesCount = branches.filter((b) => !b.clusterId).length;

  // Open Add Branch Slide-over
  const handleOpenAddBranch = () => {
    setEditingBranch(null);
    setBranchForm({
      code: "",
      name: "",
      clusterId:
        selectedClusterFilter !== "ALL" && selectedClusterFilter !== "INDEPENDENT"
          ? selectedClusterFilter
          : "",
      branchManagerId: "",
      latitude: 13.0827,
      longitude: 80.2707,
      geofenceRadiusMeters: 100,
    });
    setBranchErrors({});
    setLocationNotice(null);
    setIsBranchSlideOverOpen(true);
  };

  // Open Edit Branch Slide-over
  const handleOpenEditBranch = (branch: BranchItem) => {
    setEditingBranch(branch);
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

  // Open Edit Cluster Modal
  const handleOpenEditCluster = (cluster: ClusterItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingCluster(cluster);
    setClusterForm({
      name: cluster.name,
      clusterManagerId: cluster.clusterManagerId || "",
    });
    setClusterErrors({});
  };

  // Open Delete Cluster Modal
  const handleOpenDeleteCluster = (cluster: ClusterItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingCluster(cluster);
    setUnlinkBranchesOnDelete(true);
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

  // Submit Cluster Create / Update
  const handleClusterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setClusterErrors({});
    setServerFeedback(null);

    startTransition(async () => {
      let res;
      if (editingCluster) {
        res = await updateClusterAction(editingCluster.id, clusterForm);
      } else {
        res = await createClusterAction(clusterForm);
      }

      if (res.success) {
        setIsCreateClusterOpen(false);
        setEditingCluster(null);
        setClusterForm({ name: "", clusterManagerId: "" });
        setServerFeedback({
          type: "success",
          text: editingCluster
            ? `Cluster "${clusterForm.name}" updated successfully.`
            : `Cluster "${clusterForm.name}" created successfully.`,
        });
        router.refresh();
      } else {
        if (res.fieldErrors) setClusterErrors(res.fieldErrors);
        if (res.error) setServerFeedback({ type: "error", text: res.error });
      }
    });
  };

  // Confirm Cluster Deletion
  const handleConfirmDeleteCluster = () => {
    if (!deletingCluster) return;
    setServerFeedback(null);

    startTransition(async () => {
      const res = await deleteClusterAction(
        deletingCluster.id,
        unlinkBranchesOnDelete
      );
      if (res.success) {
        setServerFeedback({
          type: "success",
          text: `Cluster "${deletingCluster.name}" deleted successfully.`,
        });
        setDeletingCluster(null);
        if (selectedClusterFilter === deletingCluster.id) {
          updateUrlParams("ALL", searchQuery);
        }
        router.refresh();
      } else {
        setServerFeedback({
          type: "error",
          text: res.error || "Failed to delete cluster",
        });
      }
    });
  };

  // Submit Branch Create / Update
  const handleBranchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setBranchErrors({});
    setServerFeedback(null);

    startTransition(async () => {
      let res;
      if (editingBranch) {
        res = await updateBranchAction(editingBranch.id, branchForm);
      } else {
        res = await createBranchAction(branchForm);
      }

      if (res.success) {
        setIsBranchSlideOverOpen(false);
        setServerFeedback({
          type: "success",
          text: editingBranch
            ? `Branch "${branchForm.code}" updated successfully.`
            : `Branch "${branchForm.code}" created successfully with ${branchForm.geofenceRadiusMeters}m geofence.`,
        });
        router.refresh();
      } else {
        if (res.fieldErrors) setBranchErrors(res.fieldErrors);
        if (res.error) setServerFeedback({ type: "error", text: res.error });
      }
    });
  };

  // Confirm Branch Deletion
  const handleConfirmDeleteBranch = () => {
    if (!deletingBranch) return;
    setServerFeedback(null);

    startTransition(async () => {
      const res = await deleteBranchAction(deletingBranch.id);
      if (res.success) {
        setServerFeedback({
          type: "success",
          text: `Branch "${deletingBranch.name}" (${deletingBranch.code}) deleted successfully.`,
        });
        setDeletingBranch(null);
        router.refresh();
      } else {
        setServerFeedback({
          type: "error",
          text: res.error || "Failed to delete branch",
        });
      }
    });
  };

  // Filter manager candidates for cluster
  const availableCMs = availableClusterManagers.filter((cm) => {
    if (!cm.managedCluster) return true;
    if (editingCluster && cm.managedCluster.id === editingCluster.id) return true;
    return false;
  });

  // Eligible branch managers for dropdown:
  const eligibleBMs = availableBranchManagers.filter((bm) => {
    if (!bm.managedBranch) return true;
    if (editingBranch && bm.managedBranch.id === editingBranch.id) return true;
    return false;
  });

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-neutral-200 gap-3">
        <div>
          <h1 className="text-base font-bold text-neutral-900 font-sans tracking-tight">
            Network Topology & Geofences
          </h1>
          <p className="text-xs text-neutral-500 font-mono mt-0.5">
            Physical branch coordinates, geofence radii, regional clusters, and standalone branches
          </p>
        </div>

        {isSuperAdmin && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingCluster(null);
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-neutral-900 text-white hover:bg-neutral-800 text-xs font-semibold shadow-xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add New Branch
            </button>
          </div>
        )}
      </div>

      {/* Server Feedback Alert */}
      {serverFeedback && (
        <div
          className={`px-3 py-2 rounded-md text-xs font-mono flex items-center justify-between border ${
            serverFeedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-800 border-red-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {serverFeedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{serverFeedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setServerFeedback(null)}
            className="text-neutral-400 hover:text-neutral-700 text-xs font-bold px-1"
          >
            &times;
          </button>
        </div>
      )}

      {/* SECTION 1: CLUSTER MANAGEMENT OVERVIEW (TOP STRIP) */}
      <div className="bg-white border border-neutral-200 rounded-md p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-neutral-500" />
            <h2 className="text-xs font-bold text-neutral-900 uppercase tracking-tight">
              Operational Regional Clusters ({clusters.length})
            </h2>
          </div>
          <span className="text-[11px] font-mono text-neutral-400">
            Click to filter &bull; Super Admins can update/delete
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {/* "All Branches" chip */}
          <div
            onClick={() => handleClusterFilterChange("ALL")}
            className={`p-2.5 rounded border cursor-pointer transition-all ${
              selectedClusterFilter === "ALL"
                ? "bg-neutral-900 text-white border-neutral-900 shadow-xs"
                : "bg-neutral-50/60 hover:bg-neutral-100 text-neutral-800 border-neutral-200"
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-semibold truncate">All Branches</span>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${
                  selectedClusterFilter === "ALL"
                    ? "bg-neutral-800 text-white"
                    : "bg-neutral-200/70 text-neutral-700"
                }`}
              >
                {branches.length} Total
              </span>
            </div>
            <p
              className={`text-[11px] font-mono truncate ${
                selectedClusterFilter === "ALL" ? "text-neutral-300" : "text-neutral-500"
              }`}
            >
              Enterprise Whole Network
            </p>
          </div>

          {/* "Independent / Standalone" chip */}
          <div
            onClick={() => handleClusterFilterChange("INDEPENDENT")}
            className={`p-2.5 rounded border cursor-pointer transition-all ${
              selectedClusterFilter === "INDEPENDENT"
                ? "bg-neutral-900 text-white border-neutral-900 shadow-xs"
                : "bg-neutral-50/60 hover:bg-neutral-100 text-neutral-800 border-neutral-200"
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-semibold truncate flex items-center gap-1">
                <Layers className="w-3.5 h-3.5 opacity-70" />
                Standalone Branches
              </span>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${
                  selectedClusterFilter === "INDEPENDENT"
                    ? "bg-neutral-800 text-white"
                    : "bg-neutral-200/70 text-neutral-700"
                }`}
              >
                {independentBranchesCount} Branches
              </span>
            </div>
            <p
              className={`text-[11px] font-mono truncate ${
                selectedClusterFilter === "INDEPENDENT"
                  ? "text-neutral-300"
                  : "text-neutral-500"
              }`}
            >
              Not attached to any cluster
            </p>
          </div>

          {/* Individual Clusters */}
          {clusters.map((cluster) => {
            const isSelected = selectedClusterFilter === cluster.id;
            return (
              <div
                key={cluster.id}
                onClick={() => handleClusterFilterChange(cluster.id)}
                className={`group relative p-2.5 rounded border cursor-pointer transition-all ${
                  isSelected
                    ? "bg-neutral-900 text-white border-neutral-900 shadow-xs"
                    : "bg-neutral-50/60 hover:bg-neutral-100 text-neutral-800 border-neutral-200"
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold truncate pr-2" title={cluster.name}>
                    {cluster.name}
                  </span>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.2 rounded shrink-0 ${
                      isSelected
                        ? "bg-neutral-800 text-white"
                        : "bg-neutral-200/70 text-neutral-700"
                    }`}
                  >
                    {cluster._count.branches} Branches
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono">
                  <div className="flex items-center gap-1 truncate pr-1">
                    <span
                      className={isSelected ? "text-neutral-400" : "text-neutral-500"}
                    >
                      Lead:
                    </span>
                    {cluster.clusterManager ? (
                      <span
                        className={`truncate font-medium ${
                          isSelected ? "text-neutral-100" : "text-neutral-900"
                        }`}
                        title={`${cluster.clusterManager.name} (${cluster.clusterManager.employeeId})`}
                      >
                        {cluster.clusterManager.name}
                      </span>
                    ) : (
                      <span className="text-amber-600 bg-amber-50 px-1 rounded text-[10px] border border-amber-200">
                        Unassigned
                      </span>
                    )}
                  </div>

                  {/* Super admin quick action buttons */}
                  {isSuperAdmin && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => handleOpenEditCluster(cluster, e)}
                        title="Edit Cluster"
                        className={`p-1 rounded transition-colors ${
                          isSelected
                            ? "hover:bg-neutral-800 text-neutral-300 hover:text-white"
                            : "hover:bg-neutral-200 text-neutral-500 hover:text-neutral-900"
                        }`}
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleOpenDeleteCluster(cluster, e)}
                        title="Delete Cluster"
                        className={`p-1 rounded transition-colors ${
                          isSelected
                            ? "hover:bg-red-950 text-red-400 hover:text-red-300"
                            : "hover:bg-red-50 text-neutral-400 hover:text-red-600"
                        }`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* FILTER & SEARCH TOOLBAR */}
      <div className="bg-white p-2.5 rounded-md border border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-1">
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
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
            <select
              value={selectedClusterFilter}
              onChange={(e) => handleClusterFilterChange(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-800"
            >
              <option value="ALL">All Network Branches ({branches.length})</option>
              <option value="INDEPENDENT">
                Standalone Branches ({independentBranchesCount})
              </option>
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
      <div className="bg-white border border-neutral-200 rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50/50 text-[11px] font-mono font-medium text-neutral-600 uppercase tracking-wider h-9">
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
            <tbody className="divide-y divide-neutral-200 text-xs">
              {filteredBranches.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-xs text-neutral-500 font-mono"
                  >
                    No branches matched the selected cluster and search filter.
                  </td>
                </tr>
              ) : (
                filteredBranches.map((branch) => (
                  <tr
                    key={branch.id}
                    className="hover:bg-neutral-50/80 transition-colors h-9"
                  >
                    <td className="px-4 py-1.5 font-mono font-bold text-neutral-900">
                      {branch.code}
                    </td>
                    <td className="px-4 py-1.5 font-medium text-neutral-900">
                      <div className="flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                        <span className="truncate">{branch.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-1.5">
                      {branch.cluster ? (
                        <span className="text-neutral-700 font-medium">
                          {branch.cluster.name}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono bg-neutral-100 text-neutral-600 border border-neutral-200">
                          Standalone
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-1.5">
                      {branch.branchManager ? (
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-neutral-900">
                            {branch.branchManager.name}
                          </span>
                          <span className="text-[10px] font-mono text-neutral-500">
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
                    <td className="px-4 py-1.5 font-mono text-neutral-600 text-[11px]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-neutral-400" />
                        {branch.latitude.toFixed(4)}, {branch.longitude.toFixed(4)}
                      </span>
                    </td>
                    <td className="px-4 py-1.5 text-center font-mono">
                      <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium border bg-emerald-50 text-emerald-800 border-emerald-200">
                        <Compass className="w-3 h-3 text-emerald-600" />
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
                        {isSuperAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenEditBranch(branch)}
                              title="Edit branch configuration"
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-700 hover:text-neutral-900 px-2 py-0.5 rounded hover:bg-neutral-100 border border-neutral-200 transition-colors"
                            >
                              <Edit2 className="w-3 h-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingBranch(branch)}
                              title="Delete branch"
                              className="p-1 rounded text-neutral-400 hover:text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2 border-t border-neutral-200 bg-neutral-50/50 flex items-center justify-between text-[11px] font-mono text-neutral-500">
          <span>Default geofence perimeter: 100 meters &bull; GPS verified on punch</span>
          <span>Role-scoped access enforced</span>
        </div>
      </div>

      {/* MODAL: CREATE / EDIT CLUSTER */}
      <Modal
        isOpen={isCreateClusterOpen || !!editingCluster}
        onClose={() => {
          setIsCreateClusterOpen(false);
          setEditingCluster(null);
        }}
        title={editingCluster ? `Edit Cluster: ${editingCluster.name}` : "Create Operational Cluster"}
        description={
          editingCluster
            ? "Update cluster name or reassign cluster leadership"
            : "Establish a regional administrative cluster and designate cluster leadership"
        }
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
                  {editingCluster && cm.managedCluster?.id === editingCluster.id
                    ? " (Current Lead)"
                    : ""}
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
              onClick={() => {
                setIsCreateClusterOpen(false);
                setEditingCluster(null);
              }}
              className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-medium transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-neutral-900 text-white hover:bg-neutral-800 text-xs font-semibold shadow-xs transition-colors disabled:opacity-50"
            >
              {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {editingCluster ? "Update Cluster" : "Create Cluster"}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: DELETE CLUSTER CONFIRMATION */}
      <Modal
        isOpen={!!deletingCluster}
        onClose={() => setDeletingCluster(null)}
        title={`Delete Cluster: ${deletingCluster?.name || ""}`}
        description="Confirm deletion of this administrative cluster"
      >
        {deletingCluster && (
          <div className="space-y-4">
            <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-red-900">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                Are you sure you want to delete this cluster?
              </div>
              <p>
                Cluster <strong>{deletingCluster.name}</strong> will be permanently removed.
              </p>
              {deletingCluster._count.branches > 0 && (
                <div className="pt-2 border-t border-red-200 space-y-2">
                  <p className="font-medium">
                    This cluster currently contains{" "}
                    <strong>{deletingCluster._count.branches} branch(es)</strong>.
                  </p>
                  <label className="flex items-center gap-2 text-neutral-900 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={unlinkBranchesOnDelete}
                      onChange={(e) => setUnlinkBranchesOnDelete(e.target.checked)}
                      className="rounded border-neutral-300 text-neutral-900 focus:ring-neutral-400"
                    />
                    <span>Automatically convert assigned branches to Standalone / Independent</span>
                  </label>
                  {!unlinkBranchesOnDelete && (
                    <p className="text-[11px] text-red-700">
                      Cannot delete until branches are unlinked or reassigned.
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setDeletingCluster(null)}
                className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteCluster}
                disabled={
                  isPending ||
                  (deletingCluster._count.branches > 0 && !unlinkBranchesOnDelete)
                }
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-red-600 text-white hover:bg-red-700 text-xs font-semibold shadow-xs transition-colors disabled:opacity-50"
              >
                {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Delete Cluster
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL: DELETE BRANCH CONFIRMATION */}
      <Modal
        isOpen={!!deletingBranch}
        onClose={() => setDeletingBranch(null)}
        title={`Delete Branch: ${deletingBranch?.code || ""}`}
        description="Confirm deletion of physical branch location and boundary"
      >
        {deletingBranch && (
          <div className="space-y-4">
            {deletingBranch._count.users > 0 ? (
              <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800 space-y-2">
                <div className="flex items-center gap-2 font-semibold text-red-900">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                  Cannot Delete Branch With Active Staff
                </div>
                <p>
                  Branch <strong>{deletingBranch.name} ({deletingBranch.code})</strong> has{" "}
                  <strong>{deletingBranch._count.users} employee(s)</strong> stationed here.
                </p>
                <p className="text-[11px] text-red-700">
                  To preserve records and prevent orphaned profiles, please reassign or transfer
                  all employees before deleting this branch.
                </p>
              </div>
            ) : (
              <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-md text-xs text-neutral-800 space-y-2">
                <div className="flex items-center gap-2 font-semibold text-neutral-900">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  Permanent Removal Warning
                </div>
                <p>
                  Are you sure you want to permanently delete{" "}
                  <strong>{deletingBranch.name} ({deletingBranch.code})</strong>?
                </p>
                <p className="text-[11px] text-neutral-500 font-mono">
                  This branch has 0 active employees. Once deleted, its geofence coordinates will
                  be cleared from the directory.
                </p>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setDeletingBranch(null)}
                className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteBranch}
                disabled={isPending || deletingBranch._count.users > 0}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-red-600 text-white hover:bg-red-700 text-xs font-semibold shadow-xs transition-colors disabled:opacity-50"
              >
                {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Delete Branch
              </button>
            </div>
          </div>
        )}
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Branch Code <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={branchForm.code}
                onChange={(e) =>
                  setBranchForm({
                    ...branchForm,
                    code: e.target.value.toUpperCase(),
                  })
                }
                placeholder="e.g. BR-003"
                className="w-full px-3 py-2 text-xs font-mono uppercase border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                required
              />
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
              <option value="">None (Standalone / Independent Branch)</option>
              {clusters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-neutral-500 font-mono mt-1">
              Standalone branches operate directly without regional cluster overhead.
            </p>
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
            <select
              value={branchForm.branchManagerId}
              onChange={(e) =>
                setBranchForm({
                  ...branchForm,
                  branchManagerId: e.target.value,
                })
              }
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
            >
              <option value="">-- Unassigned (Select Later) --</option>
              {eligibleBMs.map((bm) => (
                <option key={bm.id} value={bm.id}>
                  {bm.name} ({bm.employeeId}) &bull; {bm.email}
                  {bm.managedBranch && bm.managedBranch.id === editingBranch?.id
                    ? " (Current BM)"
                    : ""}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-neutral-500 font-mono mt-1">
              Filtered to users designated as BRANCH_MANAGER.
            </p>
            {branchErrors.branchManagerId && (
              <p className="text-[11px] text-red-600 mt-1">
                {branchErrors.branchManagerId}
              </p>
            )}
          </div>

          {/* Location & GPS Helper */}
          <div className="p-3 bg-neutral-50 rounded-md border border-neutral-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-neutral-900 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-neutral-600" />
                Physical Geofence Coordinates
              </span>
              <button
                type="button"
                onClick={handleGetCurrentLocation}
                disabled={isLocating}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white hover:bg-neutral-100 border border-neutral-200 text-[11px] font-semibold text-neutral-700 shadow-2xs transition-colors disabled:opacity-50"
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

            <div className="grid grid-cols-2 gap-3">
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
                className="w-full h-1.5 bg-neutral-200 rounded-lg appearance-none cursor-pointer accent-neutral-900"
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
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-neutral-900 text-white hover:bg-neutral-800 text-xs font-semibold shadow-xs transition-colors disabled:opacity-50"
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
            <div className="grid grid-cols-2 gap-3 text-xs bg-neutral-50 p-3 rounded-md border border-neutral-200 font-mono">
              <div>
                <span className="text-neutral-500 block text-[11px]">Branch Code:</span>
                <span className="font-bold text-neutral-900">{viewingBranch.code}</span>
              </div>
              <div>
                <span className="text-neutral-500 block text-[11px]">Cluster:</span>
                <span className="font-semibold text-neutral-900">
                  {viewingBranch.cluster?.name || "Independent / Standalone"}
                </span>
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
