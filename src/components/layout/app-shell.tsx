"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { RoleLevel } from "@prisma/client";
import { isHRTeam, canAccessAssetModule, canAccessOnDutyModule, isDepartmentManager } from "@/lib/rbac";
import {
  LayoutDashboard,
  Clock,
  CalendarCheck,
  Briefcase,
  Users,
  CheckSquare,
  Building2,
  GitBranch,
  LogOut,
  MapPin,
  Sliders,
  FileSpreadsheet,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Bell,
  ChevronDown,
  Laptop,
  Boxes,
  BarChart3,
  Search,
  Shield,
  ClipboardList,
} from "lucide-react";

interface AppShellProps {
  user: {
    id: string;
    name?: string | null;
    email?: string | null;
    employeeId: string;
    roleLevel: RoleLevel;
    designationTitle: string;
    branchId: string | null;
    clusterId: string | null;
    productId: string | null;
    departmentId?: string | null;
    departmentName?: string | null;
    appRole?: any | null;
  };
  children: React.ReactNode;
}

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  allowedRoles?: RoleLevel[];
  hideForSuperAdmin?: boolean;
  permissionCheck?: (user: AppShellProps["user"]) => boolean;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  // Close mobile drawer on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  const desktopNavRef = React.useRef<HTMLElement>(null);

  // Preserve sidebar scroll position across route navigations
  useEffect(() => {
    const saved = sessionStorage.getItem("sidebar_scroll_pos");
    if (saved && desktopNavRef.current) {
      desktopNavRef.current.scrollTop = Number(saved);
    } else if (desktopNavRef.current) {
      const activeEl = desktopNavRef.current.querySelector<HTMLElement>('[data-active="true"]');
      if (activeEl) {
        activeEl.scrollIntoView({ block: "nearest", behavior: "auto" });
      }
    }
  }, [pathname]);

  const handleNavScroll = (e: React.UIEvent<HTMLElement>) => {
    sessionStorage.setItem("sidebar_scroll_pos", String(e.currentTarget.scrollTop));
  };

  const navSections: NavSection[] = [
    {
      title: "MAIN MENU",
      items: [
        {
          name: "Dashboard",
          href: "/dashboard",
          icon: LayoutDashboard,
          allowedRoles: [
            RoleLevel.BRANCH_STAFF,
            RoleLevel.BRANCH_MANAGER,
            RoleLevel.CLUSTER_MANAGER,
            RoleLevel.SUPER_ADMIN,
          ],
        },
        {
          name: "Attendance",
          href: "/attendance",
          icon: Clock,
          allowedRoles: [
            RoleLevel.BRANCH_STAFF,
            RoleLevel.BRANCH_MANAGER,
            RoleLevel.CLUSTER_MANAGER,
          ],
          hideForSuperAdmin: true,
        },
        {
          name: "Leaves",
          href: "/leaves",
          icon: CalendarCheck,
          allowedRoles: [
            RoleLevel.BRANCH_STAFF,
            RoleLevel.BRANCH_MANAGER,
            RoleLevel.CLUSTER_MANAGER,
            RoleLevel.SUPER_ADMIN,
          ],
          hideForSuperAdmin: true,
        },
        {
          name: "Outdoor Duty",
          href: "/on-duty",
          icon: Briefcase,
          allowedRoles: [
            RoleLevel.BRANCH_STAFF,
            RoleLevel.BRANCH_MANAGER,
            RoleLevel.CLUSTER_MANAGER,
            RoleLevel.SUPER_ADMIN,
          ],
          hideForSuperAdmin: true,
        },
        {
          name: "Office Requests",
          href: "/office-requests",
          icon: ClipboardList,
          allowedRoles: [
            RoleLevel.BRANCH_STAFF,
            RoleLevel.BRANCH_MANAGER,
            RoleLevel.CLUSTER_MANAGER,
            RoleLevel.SUPER_ADMIN,
          ],
        },
      ],
    },
    {
      title: "ADMINISTRATION",
      items: [
        {
          name: "Employees",
          href: "/admin/employees",
          icon: FileSpreadsheet,
          allowedRoles: [
            RoleLevel.SUPER_ADMIN,
            RoleLevel.CLUSTER_MANAGER,
            RoleLevel.BRANCH_MANAGER,
            RoleLevel.BRANCH_STAFF,
          ],
          permissionCheck: (u) =>
            u.roleLevel === RoleLevel.SUPER_ADMIN ||
            u.roleLevel === RoleLevel.BRANCH_MANAGER ||
            u.roleLevel === RoleLevel.CLUSTER_MANAGER ||
            (u.appRole ? Boolean(u.appRole.canViewEmployees) : isHRTeam(u)),
        },
        {
          name: "Branches",
          href: "/admin/branches",
          icon: MapPin,
          allowedRoles: [
            RoleLevel.SUPER_ADMIN,
            RoleLevel.CLUSTER_MANAGER,
            RoleLevel.BRANCH_STAFF,
            RoleLevel.BRANCH_MANAGER,
          ],
          permissionCheck: (u) =>
            u.roleLevel === RoleLevel.SUPER_ADMIN ||
            u.roleLevel === RoleLevel.CLUSTER_MANAGER ||
            (u.appRole ? Boolean(u.appRole.canViewBranches) : isHRTeam(u)),
        },
        {
          name: "Departments",
          href: "/admin/departments",
          icon: Building2,
          allowedRoles: [
            RoleLevel.SUPER_ADMIN,
            RoleLevel.BRANCH_STAFF,
            RoleLevel.BRANCH_MANAGER,
            RoleLevel.CLUSTER_MANAGER,
          ],
          permissionCheck: (u) =>
            u.roleLevel === RoleLevel.SUPER_ADMIN ||
            (u.appRole ? Boolean(u.appRole.canManageDepartments) : isHRTeam(u)),
        },
        {
          name: "Roles & Access",
          href: "/admin/roles",
          icon: Shield,
          allowedRoles: [
            RoleLevel.SUPER_ADMIN,
            RoleLevel.BRANCH_STAFF,
            RoleLevel.BRANCH_MANAGER,
            RoleLevel.CLUSTER_MANAGER,
          ],
          permissionCheck: (u) =>
            u.roleLevel === RoleLevel.SUPER_ADMIN ||
            (u.appRole ? Boolean(u.appRole.canManageRoles) : isHRTeam(u)),
        },
        {
          name: "Master Data",
          href: "/admin/masters",
          icon: Briefcase,
          allowedRoles: [
            RoleLevel.SUPER_ADMIN,
            RoleLevel.BRANCH_STAFF,
            RoleLevel.BRANCH_MANAGER,
            RoleLevel.CLUSTER_MANAGER,
          ],
          permissionCheck: (u) =>
            u.roleLevel === RoleLevel.SUPER_ADMIN ||
            (u.appRole ? Boolean(u.appRole.canManageDepartments || u.appRole.canManageRoles) : isHRTeam(u)),
        },
        {
          name: "Payroll Reports",
          href: "/admin/reports",
          icon: FileSpreadsheet,
          allowedRoles: [
            RoleLevel.SUPER_ADMIN,
            RoleLevel.CLUSTER_MANAGER,
            RoleLevel.BRANCH_STAFF,
            RoleLevel.BRANCH_MANAGER,
          ],
          permissionCheck: (u) =>
            u.roleLevel === RoleLevel.SUPER_ADMIN ||
            u.roleLevel === RoleLevel.CLUSTER_MANAGER ||
            (u.appRole ? Boolean(u.appRole.canViewReports) : isHRTeam(u)),
        },
        {
          name: "Settings",
          href: "/admin/settings",
          icon: Sliders,
          allowedRoles: [RoleLevel.SUPER_ADMIN],
        },
      ],
    },
    {
      title: "BRANCH",
      items: [
        {
          name: "My Team",
          href: "/branch/team",
          icon: Users,
          allowedRoles: [
            RoleLevel.BRANCH_MANAGER,
            RoleLevel.CLUSTER_MANAGER,
            RoleLevel.SUPER_ADMIN,
          ],
          permissionCheck: (u) =>
            u.roleLevel === RoleLevel.BRANCH_MANAGER ||
            u.roleLevel === RoleLevel.CLUSTER_MANAGER ||
            isDepartmentManager(u),
        },
        {
          name: "Approvals",
          href: "/branch/approvals",
          icon: CheckSquare,
          allowedRoles: [
            RoleLevel.BRANCH_MANAGER,
            RoleLevel.CLUSTER_MANAGER,
            RoleLevel.SUPER_ADMIN,
          ],
        },
      ],
    },
    {
      title: "IT ASSET & STOCK",
      items: [
        {
          name: "Dashboard",
          href: "/assets",
          icon: LayoutDashboard,
          permissionCheck: (u) => canAccessAssetModule(u),
        },
        {
          name: "Assets",
          href: "/assets/register",
          icon: Laptop,
          permissionCheck: (u) =>
            canAccessAssetModule(u) &&
            (u.roleLevel === RoleLevel.SUPER_ADMIN ||
              Boolean(
                u.appRole?.canViewAssets ||
                u.appRole?.canRequestAssets ||
                u.appRole?.canApproveL1Assets ||
                u.appRole?.canApproveL2Assets
              ) ||
              !u.appRole),
        },
        {
          name: "Inventory",
          href: "/assets/inventory",
          icon: Boxes,
          permissionCheck: (u) =>
            canAccessAssetModule(u) &&
            (u.roleLevel === RoleLevel.SUPER_ADMIN ||
              Boolean(u.appRole?.canManageInventory) ||
              (!u.appRole && (u.roleLevel === RoleLevel.CLUSTER_MANAGER || u.roleLevel === RoleLevel.BRANCH_MANAGER))),
        },
        {
          name: "Reports & Audit",
          href: "/assets/reports",
          icon: BarChart3,
          permissionCheck: (u) =>
            canAccessAssetModule(u) &&
            (u.roleLevel === RoleLevel.SUPER_ADMIN ||
              Boolean(u.appRole?.canViewReports || u.appRole?.canManageInventory) ||
              (!u.appRole && (u.roleLevel === RoleLevel.CLUSTER_MANAGER || u.roleLevel === RoleLevel.BRANCH_MANAGER))),
        },
      ],
    },
  ];

  // Filter sections and items based on user's SuperAdmin status, RoleLevel, and dynamic AppRole
  const filteredSections = navSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        if (item.hideForSuperAdmin && user.roleLevel === RoleLevel.SUPER_ADMIN) return false;
        if (item.href.startsWith("/assets") && !canAccessAssetModule(user)) return false;
        if (item.href.startsWith("/on-duty") && !canAccessOnDutyModule(user)) return false;
        if (user.roleLevel === RoleLevel.SUPER_ADMIN) return true;
        if (item.permissionCheck) return item.permissionCheck(user);
        if (item.allowedRoles && item.allowedRoles.includes(user.roleLevel)) return true;
        return false;
      }),
    }))
    .filter((section) => section.items.length > 0);

  const roleBadgeStyles: Record<RoleLevel, string> = {
    [RoleLevel.SUPER_ADMIN]: "bg-[#087443] text-white",
    [RoleLevel.CLUSTER_MANAGER]: "bg-[#075B36] text-white",
    [RoleLevel.BRANCH_MANAGER]: "bg-[#FFF9D9] text-[#7A6400] border border-[#FDEB84]",
    [RoleLevel.BRANCH_STAFF]: "bg-[#EDF7F0] text-[#087443] border border-[#A6F4C5]",
  };

  const roleLabels: Record<RoleLevel, string> = {
    [RoleLevel.SUPER_ADMIN]: "SUPER ADMIN",
    [RoleLevel.CLUSTER_MANAGER]: "CLUSTER MGR",
    [RoleLevel.BRANCH_MANAGER]: "BRANCH MGR",
    [RoleLevel.BRANCH_STAFF]: "STAFF",
  };

  // Determine current page title from pathname
  const getPageTitle = () => {
    for (const section of navSections) {
      for (const item of section.items) {
        if (pathname === item.href) return item.name;
      }
    }
    if (
      pathname.startsWith("/assets/register") ||
      pathname.startsWith("/assets/assignments") ||
      pathname.startsWith("/assets/maintenance")
    ) {
      return "Assets";
    }
    if (
      pathname.startsWith("/assets/inventory") ||
      pathname.startsWith("/assets/stock") ||
      pathname.startsWith("/assets/receipts") ||
      pathname.startsWith("/assets/movements")
    ) {
      return "Inventory";
    }
    if (pathname.startsWith("/assets/reports")) {
      return "Reports & Audit";
    }
    if (pathname.startsWith("/assets")) {
      return "IT Asset & Stock Management";
    }
    for (const section of navSections) {
      for (const item of section.items) {
        if (
          item.href !== "/dashboard" &&
          item.href !== "/assets" &&
          pathname.startsWith(item.href)
        ) {
          return item.name;
        }
      }
    }
    return "Portal";
  };

  const renderNavLinks = (isMobile = false) => (
    <div className="space-y-4">
      {filteredSections.map((section) => (
        <div key={section.title} className="space-y-1">
          {(!isCollapsed || isMobile) && (
            <div className="px-3 py-1 text-[10px] font-bold tracking-wider text-[#66736A] uppercase">
              {section.title}
            </div>
          )}
          <div className="space-y-0.5">
            {section.items.map((item) => {
              const isAssetMatch =
                item.href === "/assets"
                  ? pathname === "/assets" || pathname.startsWith("/assets/alerts") || pathname.startsWith("/assets/settings")
                  : item.href === "/assets/register"
                  ? pathname.startsWith("/assets/register") || pathname.startsWith("/assets/assignments") || pathname.startsWith("/assets/maintenance")
                  : item.href === "/assets/inventory"
                  ? pathname.startsWith("/assets/inventory") || pathname.startsWith("/assets/stock") || pathname.startsWith("/assets/receipts") || pathname.startsWith("/assets/movements")
                  : item.href === "/assets/reports"
                  ? pathname.startsWith("/assets/reports")
                  : false;

              const isActive = item.href.startsWith("/assets")
                ? isAssetMatch
                : pathname === item.href ||
                  (item.href !== "/dashboard" && pathname.startsWith(item.href));

              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  scroll={false}
                  data-active={isActive ? "true" : undefined}
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    if (desktopNavRef.current) {
                      sessionStorage.setItem("sidebar_scroll_pos", String(desktopNavRef.current.scrollTop));
                    }
                  }}
                  title={isCollapsed && !isMobile ? item.name : undefined}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs transition-all ${
                    isActive
                      ? "bg-[#EDF7F0] text-[#087443] font-bold border-l-[3px] border-[#087443] shadow-2xs"
                      : "text-[#17231C] font-medium hover:text-[#087443] hover:bg-[#F7F9F8]"
                  } ${isCollapsed && !isMobile ? "justify-center px-2" : ""}`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      isActive ? "text-[#087443]" : "text-[#66736A]"
                    }`}
                  />
                  {(!isCollapsed || isMobile) && (
                    <span className="truncate">{item.name}</span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="flex h-screen w-full bg-[#F7F9F8] overflow-hidden font-sans">
      {/* 1. DESKTOP SIDEBAR */}
      <aside
        className={`hidden md:flex flex-col justify-between h-full bg-white border-r border-[#E4EAE5] transition-all duration-200 select-none shrink-0 relative ${
          isCollapsed ? "w-[68px]" : "w-[240px]"
        }`}
      >
        {/* Brand Header */}
        <div>
          {isCollapsed ? (
            <div className="h-16 border-b border-[#E4EAE5] flex items-center justify-center relative bg-white px-2">
              <Link
                href="/dashboard"
                className="flex items-center justify-center p-1.5 rounded-lg hover:bg-[#EDF7F0] transition-colors"
                title="RupeeApex Dashboard"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/rupeeapex-icon.png"
                  alt="RupeeApex"
                  className="h-8 w-8 object-contain transition-transform hover:scale-105"
                />
              </Link>

              {/* Expand Toggle Button */}
              <button
                type="button"
                onClick={() => setIsCollapsed(false)}
                className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-white border border-[#D0DCD3] text-[#66736A] hover:text-[#087443] hover:bg-[#EDF7F0] shadow-2xs flex items-center justify-center z-30 transition-all cursor-pointer"
                title="Expand sidebar"
                aria-label="Expand sidebar"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="h-16 px-3.5 border-b border-[#E4EAE5] flex items-center justify-between bg-white">
              <Link
                href="/dashboard"
                className="flex items-center min-w-0"
                title="RupeeApex HR Portal"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/rupeeapex-logo.png"
                  alt="RupeeApex"
                  className="h-10 w-auto max-w-[170px] object-contain transition-all"
                />
              </Link>

              {/* Collapse Toggle Button */}
              <button
                type="button"
                onClick={() => setIsCollapsed(true)}
                className="p-1.5 rounded-md text-[#66736A] hover:text-[#087443] hover:bg-[#EDF7F0] transition-colors shrink-0 cursor-pointer"
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Navigation Links List */}
          <nav
            ref={desktopNavRef}
            onScroll={handleNavScroll}
            className="p-3 overflow-y-auto max-h-[calc(100vh-150px)]"
          >
            {renderNavLinks()}
          </nav>
        </div>

        {/* User Profile Card & Sign Out */}
        <div className="p-3 border-t border-[#E4EAE5] bg-[#F7F9F8]/60">
          <div className="p-2.5 rounded-lg border border-[#E4EAE5] bg-white shadow-2xs">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-full bg-[#EDF7F0] text-[#087443] border border-[#A6F4C5] text-xs flex items-center justify-center font-bold shrink-0">
                  {user.name ? user.name.slice(0, 2).toUpperCase() : "RA"}
                </div>
                {!isCollapsed && (
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#17231C] truncate leading-tight">
                      {user.name || "Employee"}
                    </p>
                    <p className="text-[10px] text-[#66736A] font-mono truncate leading-none mt-0.5">
                      {user.employeeId}
                    </p>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/login" })}
                title="Log out"
                className="p-1.5 rounded-md text-[#66736A] hover:text-[#D92D20] hover:bg-[#FEF3F2] transition-colors shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>

            {!isCollapsed && (
              <div className="flex items-center justify-between pt-1.5 border-t border-[#E4EAE5] text-[10px]">
                <span className="text-[#66736A] truncate max-w-[110px]" title={user.designationTitle}>
                  {user.designationTitle}
                </span>
                <span
                  className={`text-[9px] px-1.5 py-0.2 rounded-md font-bold uppercase ${
                    roleBadgeStyles[user.roleLevel]
                  }`}
                >
                  {user.appRole?.name ? user.appRole.name.toUpperCase() : roleLabels[user.roleLevel]}
                </span>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* 2. MOBILE NAVIGATION DRAWER (SLIDE-OUT) */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          {/* Dim Backdrop */}
          <div
            className="fixed inset-0 bg-neutral-900/60 backdrop-blur-xs transition-opacity"
            onClick={() => setIsMobileMenuOpen(false)}
          />

          {/* Slide-out Menu */}
          <div className="relative w-[280px] max-w-[80%] h-full bg-white border-r border-[#E4EAE5] shadow-2xl flex flex-col justify-between z-10 animate-in slide-in-from-left duration-200">
            <div>
              <div className="h-16 px-4 border-b border-[#E4EAE5] flex items-center justify-between bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/rupeeapex-logo.png"
                  alt="RupeeApex"
                  className="h-9 w-auto max-w-[160px] object-contain"
                />
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="p-1.5 rounded-md text-[#66736A] hover:text-[#17231C] hover:bg-[#F7F9F8] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="p-3 overflow-y-auto max-h-[calc(100vh-160px)]">
                {renderNavLinks(true)}
              </nav>
            </div>

            {/* Mobile User Profile Footer */}
            <div className="p-4 border-t border-[#E4EAE5] bg-[#F7F9F8]">
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#17231C] truncate">{user.name}</p>
                  <p className="text-[10px] text-[#66736A] font-mono">{user.employeeId}</p>
                </div>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/login" })}
                  className="px-2.5 py-1.5 rounded-md bg-[#FEF3F2] text-[#D92D20] text-xs font-semibold flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Exit</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. MAIN WORKSPACE / CONTENT FRAME */}
      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-[#E4EAE5] px-4 sm:px-6 flex items-center justify-between shrink-0 z-10 shadow-2xs">
          <div className="flex items-center gap-3">
            {/* Mobile Menu Trigger */}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-lg text-[#66736A] hover:text-[#087443] hover:bg-[#EDF7F0] transition-colors"
              aria-label="Open mobile navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Page Title & Breadcrumb */}
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm sm:text-base text-[#17231C]">
                  {getPageTitle()}
                </span>
                <span className="hidden sm:inline-block text-[#E4EAE5]">&bull;</span>
                <span className="hidden sm:inline-block text-xs font-medium text-[#66736A]">
                  RupeeApex HR Portal
                </span>
              </div>
            </div>
          </div>

          {/* Right Header Badges and Actions */}
          <div className="flex items-center gap-2.5 sm:gap-4">
            {/* Notification Bell with Restrained Brand Yellow Badge */}
            <div className="relative">
              <button
                type="button"
                className="p-2 rounded-lg text-[#66736A] hover:text-[#087443] hover:bg-[#EDF7F0] transition-colors"
                title="Notifications"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#F5D000] ring-2 ring-white" />
              </button>
            </div>

            {/* User Quick Info */}
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-xs font-bold text-[#17231C] leading-tight">
                {user.name || "Employee"}
              </span>
              <span className="text-[11px] text-[#66736A]">
                {user.designationTitle}
              </span>
            </div>

            {/* Role Chip */}
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-tight shadow-2xs ${
                roleBadgeStyles[user.roleLevel]
              }`}
            >
              {user.appRole?.name ? user.appRole.name.toUpperCase() : roleLabels[user.roleLevel]}
            </span>
          </div>
        </header>

        {/* Scrollable Content Viewport */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 bg-[#F7F9F8]">
          <div className="max-w-7xl mx-auto w-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
