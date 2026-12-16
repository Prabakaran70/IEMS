"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  isHRTeam,
  canAccessAssetModule,
  canAccessOnDutyModule,
  isDepartmentManager,
  canViewITAssets,
  canAccessStockInventory,
  canAccessAssetReports,
} from "@/lib/rbac";
import { canViewPayrollReports } from "@/lib/report-access";
import { RoleLevel } from "@prisma/client";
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
  CheckCircle2,
  UserRound,
} from "lucide-react";
import {
  getPendingApprovalsSummary,
  PendingApprovalsSummary,
} from "@/actions/approvals-summary";
import { PwaInstallButton } from "@/components/pwa/pwa-provider";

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

interface SubNavItem {
  name: string;
  href: string;
  tab?: string;
  icon?: React.ComponentType<{ className?: string }>;
  permissionCheck?: (user: AppShellProps["user"]) => boolean;
}

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  allowedRoles?: RoleLevel[];
  hideForSuperAdmin?: boolean;
  permissionCheck?: (user: AppShellProps["user"]) => boolean;
  subItems?: SubNavItem[];
}

interface NavSection {
  title: string;
  items: NavItem[];
}

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [approvalsSummary, setApprovalsSummary] = useState<PendingApprovalsSummary | null>(null);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const notificationsRef = React.useRef<HTMLDivElement>(null);
  const approvalsInFlightRef = React.useRef(false);
  const approvalsRequestSeqRef = React.useRef(0);

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (
      pathname.startsWith("/assets/register") ||
      pathname.startsWith("/assets/assignments") ||
      pathname.startsWith("/assets/maintenance") ||
      pathname.startsWith("/assets/tickets")
    ) {
      initial["Assets"] = true;
    }
    if (
      pathname.startsWith("/assets/inventory") ||
      pathname.startsWith("/assets/stock") ||
      pathname.startsWith("/assets/receipts") ||
      pathname.startsWith("/assets/movements")
    ) {
      initial["Inventory"] = true;
    }
    if (
      pathname.startsWith("/assets/reports") ||
      pathname.startsWith("/assets/alerts") ||
      pathname.startsWith("/assets/settings")
    ) {
      initial["Reports & Audit"] = true;
    }
    return initial;
  });

  const [currentTab, setCurrentTab] = useState<string | null>(null);

  // Sync expanded groups, close overlays, and sync URL tab parameter on route changes
  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsNotificationsOpen(false);

    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      setCurrentTab(sp.get("tab"));
    }

    setExpandedGroups((prev) => {
      const next = { ...prev };
      if (
        pathname.startsWith("/assets/register") ||
        pathname.startsWith("/assets/assignments") ||
        pathname.startsWith("/assets/maintenance") ||
        pathname.startsWith("/assets/tickets")
      ) {
        next["Assets"] = true;
      }
      if (
        pathname.startsWith("/assets/inventory") ||
        pathname.startsWith("/assets/stock") ||
        pathname.startsWith("/assets/receipts") ||
        pathname.startsWith("/assets/movements")
      ) {
        next["Inventory"] = true;
      }
      if (
        pathname.startsWith("/assets/reports") ||
        pathname.startsWith("/assets/alerts") ||
        pathname.startsWith("/assets/settings")
      ) {
        next["Reports & Audit"] = true;
      }
      return next;
    });
  }, [pathname]);

  const toggleGroup = (groupName: string) => {
    if (isCollapsed) {
      setIsCollapsed(false);
      setExpandedGroups((prev) => ({ ...prev, [groupName]: true }));
      return;
    }
    setExpandedGroups((prev) => ({
      ...prev,
      [groupName]: !prev[groupName],
    }));
  };

  // Fetch live pending approval summary once on shell mount, on explicit approval events, or periodic visible refresh
  useEffect(() => {
    let isMounted = true;

    const loadSummary = () => {
      if (approvalsInFlightRef.current) return;
      approvalsInFlightRef.current = true;
      const reqId = ++approvalsRequestSeqRef.current;

      getPendingApprovalsSummary()
        .then((res) => {
          if (
            isMounted &&
            reqId === approvalsRequestSeqRef.current &&
            res.success &&
            res.data
          ) {
            setApprovalsSummary(res.data);
          }
        })
        .catch(() => {
          // Ignore transient fetch errors
        })
        .finally(() => {
          approvalsInFlightRef.current = false;
        });
    };

    loadSummary();

    const handleRefreshEvent = () => loadSummary();
    window.addEventListener("iems:approvals-updated", handleRefreshEvent);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadSummary();
      }
    }, 180_000);

    return () => {
      isMounted = false;
      window.removeEventListener("iems:approvals-updated", handleRefreshEvent);
      window.clearInterval(intervalId);
    };
  }, []);

  // Handle outside click to dismiss notification popover
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        notificationsRef.current &&
        !notificationsRef.current.contains(e.target as Node)
      ) {
        setIsNotificationsOpen(false);
      }
    };
    if (isNotificationsOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isNotificationsOpen]);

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

  const mainMenuRoles: RoleLevel[] = [
    RoleLevel.STAFF,
    RoleLevel.BRANCH_STAFF,
    RoleLevel.MANAGER,
    RoleLevel.BRANCH_MANAGER,
    RoleLevel.CLUSTER_MANAGER,
    RoleLevel.SUPER_ADMIN,
  ];

  const navSections: NavSection[] = [
    {
      title: "MAIN MENU",
      items: [
        {
          name: "Dashboard",
          href: "/dashboard",
          icon: LayoutDashboard,
          allowedRoles: mainMenuRoles,
        },
        {
          name: "My Profile",
          href: "/profile",
          icon: UserRound,
          allowedRoles: mainMenuRoles,
        },
        {
          name: "Attendance",
          href: "/attendance",
          icon: Clock,
          allowedRoles: mainMenuRoles,
        },
        {
          name: "Leaves",
          href: "/leaves",
          icon: CalendarCheck,
          allowedRoles: mainMenuRoles,
        },
        {
          name: "Outdoor Duty",
          href: "/on-duty",
          icon: Briefcase,
          allowedRoles: mainMenuRoles,
        },
        {
          name: "Office Requests",
          href: "/office-requests",
          icon: ClipboardList,
          allowedRoles: mainMenuRoles,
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
          permissionCheck: (u) => canViewPayrollReports(u),
        },
        {
          name: "Leave Policies & Quotas",
          href: "/admin/leave-policies",
          icon: Sliders,
          allowedRoles: [RoleLevel.SUPER_ADMIN],
          permissionCheck: (u) =>
            u.roleLevel === RoleLevel.SUPER_ADMIN ||
            Boolean(u.appRole?.canManageLeavePolicies),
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
          permissionCheck: (u) => canViewITAssets(u),
          subItems: [
            {
              name: "Asset Register",
              href: "/assets/register?tab=register",
              tab: "register",
            },
            {
              name: "Assignments & Returns",
              href: "/assets/register?tab=assignments",
              tab: "assignments",
            },
            {
              name: "Maintenance & Repairs",
              href: "/assets/register?tab=maintenance",
              tab: "maintenance",
            },
            {
              name: "Asset Requests",
              href: "/assets/tickets",
            },
          ],
        },
        {
          name: "Inventory",
          href: "/assets/inventory",
          icon: Boxes,
          permissionCheck: (u) => canAccessStockInventory(u),
          subItems: [
            {
              name: "Stock Inventory",
              href: "/assets/inventory?tab=stock",
              tab: "stock",
            },
            {
              name: "Receive Stock",
              href: "/assets/inventory?tab=receipts",
              tab: "receipts",
            },
            {
              name: "Issue & Return",
              href: "/assets/inventory?tab=issue-return",
              tab: "issue-return",
            },
            {
              name: "Movement History",
              href: "/assets/inventory?tab=movements",
              tab: "movements",
            },
          ],
        },
        {
          name: "Reports & Audit",
          href: "/assets/reports",
          icon: BarChart3,
          permissionCheck: (u) => canAccessAssetReports(u),
          subItems: [
            {
              name: "Reports Overview",
              href: "/assets/reports",
            },
            {
              name: "System Alerts",
              href: "/assets/alerts",
            },
            {
              name: "Settings & Policies",
              href: "/assets/settings",
            },
          ],
        },
      ],
    },
  ];

  // Filter sections and items based on user's SuperAdmin status, RoleLevel, and dynamic AppRole
  const filteredSections = navSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        // Super Admin has master unrestricted access to every module
        if (user.roleLevel === RoleLevel.SUPER_ADMIN) return true;
        if (item.href.startsWith("/assets") && !canAccessAssetModule(user)) return false;
        if (item.href.startsWith("/on-duty") && !canAccessOnDutyModule(user)) return false;
        if (item.permissionCheck) return item.permissionCheck(user);
        if (item.allowedRoles && item.allowedRoles.includes(user.roleLevel)) return true;
        return false;
      }),
    }))
    .filter((section) => section.items.length > 0);

  const roleBadgeStyles: Record<RoleLevel, string> = {
    [RoleLevel.SUPER_ADMIN]: "bg-[#004D29] text-white",
    [RoleLevel.CLUSTER_MANAGER]: "bg-[#006837] text-white",
    [RoleLevel.BRANCH_MANAGER]: "bg-accent-100 text-accent-800 border border-accent-500/50",
    [RoleLevel.MANAGER]: "bg-[#ECFDF5] text-[#004D29] border border-[#6EE7B7]",
    [RoleLevel.BRANCH_STAFF]: "bg-primary-50 text-primary-700 border border-primary-200",
    [RoleLevel.STAFF]: "bg-primary-50 text-primary-700 border border-primary-200",
  };

  const roleLabels: Record<RoleLevel, string> = {
    [RoleLevel.SUPER_ADMIN]: "SUPER ADMIN",
    [RoleLevel.CLUSTER_MANAGER]: "CLUSTER MGR",
    [RoleLevel.BRANCH_MANAGER]: "BRANCH MANAGER",
    [RoleLevel.MANAGER]: "MANAGER",
    [RoleLevel.BRANCH_STAFF]: "STAFF",
    [RoleLevel.STAFF]: "STAFF",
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

  const isSubItemActive = (sub: SubNavItem) => {
    if (sub.href.startsWith("/assets/register")) {
      if (pathname === "/assets/register") {
        if (sub.tab) {
          return currentTab === sub.tab || (!currentTab && sub.tab === "register");
        }
        return !currentTab || currentTab === "register";
      }
      if (pathname === "/assets/assignments" && sub.tab === "assignments") return true;
      if (pathname === "/assets/maintenance" && sub.tab === "maintenance") return true;
      return false;
    }

    if (sub.href.startsWith("/assets/inventory")) {
      if (pathname === "/assets/inventory") {
        if (sub.tab) {
          return currentTab === sub.tab || (!currentTab && sub.tab === "stock");
        }
        return !currentTab || currentTab === "stock";
      }
      if (pathname === "/assets/receipts" && sub.tab === "receipts") return true;
      if (pathname === "/assets/movements" && sub.tab === "movements") return true;
      return false;
    }

    if (sub.href === "/assets/reports") {
      return pathname === "/assets/reports";
    }

    if (sub.href === "/assets/alerts") {
      return pathname === "/assets/alerts";
    }

    if (sub.href === "/assets/settings") {
      return pathname === "/assets/settings";
    }

    if (sub.href === "/assets/tickets") {
      return pathname === "/assets/tickets";
    }

    return pathname === sub.href;
  };

  const renderNavLinks = (isMobile = false) => (
    <div className="space-y-4">
      {filteredSections.map((section) => (
        <div key={section.title} className="space-y-1">
          {(!isCollapsed || isMobile) && (
            <div className="px-3 py-1 text-[10px] font-bold tracking-wider text-[#6B7280] uppercase">
              {section.title}
            </div>
          )}
          <div className="space-y-0.5">
            {section.items.map((item) => {
              const hasSubItems = Boolean(item.subItems && item.subItems.length > 0);
              const isExpanded = Boolean(expandedGroups[item.name]);

              const isAssetMatch =
                item.href === "/assets"
                  ? pathname === "/assets"
                  : item.href === "/assets/register"
                    ? pathname.startsWith("/assets/register") ||
                    pathname.startsWith("/assets/assignments") ||
                    pathname.startsWith("/assets/maintenance") ||
                    pathname.startsWith("/assets/tickets")
                    : item.href === "/assets/inventory"
                      ? pathname.startsWith("/assets/inventory") ||
                      pathname.startsWith("/assets/stock") ||
                      pathname.startsWith("/assets/receipts") ||
                      pathname.startsWith("/assets/movements")
                      : item.href === "/assets/reports"
                        ? pathname.startsWith("/assets/reports") ||
                        pathname.startsWith("/assets/alerts") ||
                        pathname.startsWith("/assets/settings")
                        : false;

              const isActive = item.href.startsWith("/assets")
                ? isAssetMatch
                : pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(item.href));

              let badgeCount = 0;
              if (item.name === "Leaves") {
                badgeCount = approvalsSummary?.pendingLeavesCount || 0;
              } else if (item.name === "Outdoor Duty") {
                badgeCount = approvalsSummary?.pendingODCount || 0;
              } else if (item.name === "Approvals") {
                badgeCount = approvalsSummary?.totalPendingCount || 0;
              }

              const Icon = item.icon;

              if (hasSubItems) {
                return (
                  <div key={item.name} className="space-y-0.5">
                    {/* Parent Navigation Item */}
                    <div
                      className={`flex items-center justify-between rounded-lg text-xs transition-all relative ${isActive && !isExpanded
                        ? "bg-[#E8F4ED] text-[#006837] font-bold border-l-[3px] border-[#006837] shadow-2xs"
                        : isActive
                          ? "bg-[#E8F4ED]/50 text-[#006837] font-semibold border-l-[3px] border-[#006837]"
                          : "text-gray-700 font-medium hover:text-[#006837] hover:bg-[#F7F8FA]"
                        } ${isCollapsed && !isMobile ? "justify-center px-2 py-2" : "px-3 py-2"}`}
                    >
                      <Link
                        href={item.href}
                        scroll={false}
                        data-active={isActive ? "true" : undefined}
                        onClick={() => {
                          if (isCollapsed) {
                            setIsCollapsed(false);
                          }
                          if (!isExpanded) {
                            setExpandedGroups((prev) => ({ ...prev, [item.name]: true }));
                          }
                          if (item.subItems?.[0]?.tab) {
                            setCurrentTab(item.subItems[0].tab);
                          } else {
                            setCurrentTab(null);
                          }
                          if (desktopNavRef.current) {
                            sessionStorage.setItem("sidebar_scroll_pos", String(desktopNavRef.current.scrollTop));
                          }
                        }}
                        className="flex items-center gap-2.5 flex-1 min-w-0"
                        title={isCollapsed && !isMobile ? item.name : undefined}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 transition-colors ${isActive ? "text-[#006837]" : "text-[#6B7280]"
                            }`}
                        />
                        {(!isCollapsed || isMobile) && (
                          <span className="truncate flex-1">{item.name}</span>
                        )}
                      </Link>

                      {(!isCollapsed || isMobile) && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            toggleGroup(item.name);
                          }}
                          className="p-1 rounded-md text-[#6B7280] hover:text-[#111827] hover:bg-black/5 transition-colors cursor-pointer"
                          aria-label={`Toggle ${item.name}`}
                        >
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform duration-200 ${isExpanded ? "rotate-0 text-[#006837]" : "-rotate-90 text-[#9CA3AF]"
                              }`}
                          />
                        </button>
                      )}
                    </div>

                    {/* Sub-Items Accordion */}
                    {(!isCollapsed || isMobile) && isExpanded && (
                      <div className="pl-5 pr-1 py-1 space-y-0.5 border-l-2 border-[#E5E7EB] ml-5 my-0.5 animate-in fade-in duration-150">
                        {item.subItems!.map((sub) => {
                          const subActive = isSubItemActive(sub);
                          return (
                            <Link
                              key={sub.name}
                              href={sub.href}
                              scroll={false}
                              data-active={subActive ? "true" : undefined}
                              onClick={() => {
                                if (sub.tab) {
                                  setCurrentTab(sub.tab);
                                } else {
                                  setCurrentTab(null);
                                }
                                setIsMobileMenuOpen(false);
                                if (desktopNavRef.current) {
                                  sessionStorage.setItem("sidebar_scroll_pos", String(desktopNavRef.current.scrollTop));
                                }
                              }}
                              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[11px] transition-colors relative ${subActive
                                ? "bg-[#E8F4ED] text-[#006837] font-bold shadow-2xs"
                                : "text-[#6B7280] font-medium hover:text-[#111827] hover:bg-gray-100"
                                }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 transition-colors ${subActive ? "bg-[#006837]" : "bg-[#D1D5DB]"
                                  }`}
                              />
                              <span className="truncate">{sub.name}</span>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              // Standard Item without Sub-items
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
                  title={isCollapsed && !isMobile ? `${item.name}${badgeCount > 0 ? ` (${badgeCount} pending)` : ""}` : undefined}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs transition-all relative ${isActive
                    ? "bg-[#E8F4ED] text-[#006837] font-bold border-l-[3px] border-[#006837] shadow-2xs"
                    : "text-gray-700 font-medium hover:text-[#006837] hover:bg-[#F7F8FA]"
                    } ${isCollapsed && !isMobile ? "justify-center px-2" : ""}`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-colors ${isActive ? "text-[#006837]" : "text-[#6B7280]"
                      }`}
                  />
                  {(!isCollapsed || isMobile) ? (
                    <>
                      <span className="truncate flex-1">{item.name}</span>
                      {badgeCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FFF1B8] text-accent-800 border border-[#FFD200]/50 animate-pulse">
                          {badgeCount}
                        </span>
                      )}
                    </>
                  ) : (
                    badgeCount > 0 && (
                      <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-accent-800 ring-2 ring-white" />
                    )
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
    <div className="flex h-dvh w-full bg-[#F7F8FA] overflow-hidden font-sans">
      {/* 1. DESKTOP SIDEBAR */}
      <aside
        className={`hidden md:flex flex-col justify-between h-full bg-white border-r border-[#E5E7EB] transition-all duration-200 select-none shrink-0 relative ${isCollapsed ? "w-17" : "w-60"
          }`}
      >
        {/* Brand Header */}
        <div className="flex-1 flex flex-col min-h-0">
          {isCollapsed ? (
            <div className="h-16 border-b border-[#E5E7EB] flex items-center justify-center relative bg-white px-2">
              <Link
                href="/dashboard"
                className="flex items-center justify-center p-1.5 rounded-lg hover:bg-[#E8F4ED] transition-colors"
                title="Rupeeapex Dashboard"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/rupeeapex-icon.png"
                  alt="Rupeeapex"
                  className="h-8 w-8 object-contain transition-transform hover:scale-105"
                />
              </Link>

              {/* Expand Toggle Button */}
              <button
                type="button"
                onClick={() => setIsCollapsed(false)}
                className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-white border border-[#E5E7EB] text-[#6B7280] hover:text-[#006837] hover:bg-[#E8F4ED] shadow-2xs flex items-center justify-center z-30 transition-all cursor-pointer"
                title="Expand sidebar"
                aria-label="Expand sidebar"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="h-16 px-3.5 border-b border-[#E5E7EB] flex items-center justify-between bg-white">
              <Link
                href="/dashboard"
                className="flex items-center min-w-0"
                title="Rupeeapex HR Portal"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/rupeeapex-logo.png"
                  alt="Rupeeapex"
                  className="h-10 w-auto max-w-42.5 object-contain transition-all"
                />
              </Link>

              {/* Collapse Toggle Button */}
              <button
                type="button"
                onClick={() => setIsCollapsed(true)}
                className="p-1.5 rounded-md text-[#6B7280] hover:text-[#006837] hover:bg-[#E8F4ED] transition-colors shrink-0 cursor-pointer"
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
            className="p-3 overflow-y-auto flex-1"
          >
            {renderNavLinks()}
          </nav>
        </div>

        {/* Sign Out Action Button */}
          <div className="p-3 border-t border-[#E5E7EB] bg-[#F7F8FA]/60 space-y-2">
            <PwaInstallButton variant="sidebar" collapsed={isCollapsed} />
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/login" })}
              title="Log out"
              className={`w-full flex items-center ${isCollapsed ? "justify-center px-2 py-2.5" : "justify-center gap-2 px-3 py-2.5"
                } rounded-lg text-xs font-semibold text-[#DC2626] hover:text-white bg-[#FEF2F2] hover:bg-[#DC2626] border border-[#FECACA] hover:border-[#DC2626] shadow-2xs transition-all cursor-pointer`}
            >
              <LogOut className="w-4 h-4 shrink-0" />
              {!isCollapsed && <span>Log out</span>}
            </button>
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
          <div className="relative w-70 max-w-[85vw] h-full bg-white border-r border-[#E5E7EB] shadow-2xl flex flex-col justify-between z-10 animate-in slide-in-from-left duration-200">
            <div className="flex-1 flex flex-col min-h-0">
              <div className="h-16 px-4 border-b border-[#E5E7EB] flex items-center justify-between bg-white shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/rupeeapex-logo.png"
                  alt="Rupeeapex"
                  className="h-9 w-auto max-w-40 object-contain"
                />
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="p-1.5 rounded-md text-[#6B7280] hover:text-[#111827] hover:bg-[#F7F8FA] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="p-3 overflow-y-auto flex-1">
                {renderNavLinks(true)}
              </nav>
            </div>

            {/* Mobile Sign Out Footer */}
              <div className="p-4 border-t border-[#E5E7EB] bg-[#F7F8FA] space-y-2">
                <PwaInstallButton variant="sidebar" />
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/login" })}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-[#FEF2F2] hover:bg-[#DC2626] text-[#DC2626] hover:text-white text-xs font-semibold border border-[#FECACA] hover:border-[#DC2626] transition-all cursor-pointer"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>Log out</span>
                </button>
              </div>
            </div>
          </div>
      )}

          {/* 3. MAIN WORKSPACE / CONTENT FRAME */}
          <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
            {/* Top Header */}
            <header className="h-16 bg-white border-b border-[#E5E7EB] px-3 sm:px-6 flex items-center justify-between gap-2 shrink-0 z-10 shadow-2xs">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                {/* Mobile Menu Trigger */}
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(true)}
                  className="md:hidden p-2 rounded-lg text-[#6B7280] hover:text-[#006837] hover:bg-[#E8F4ED] transition-colors cursor-pointer shrink-0"
                  aria-label="Open mobile navigation"
                >
                  <Menu className="w-5 h-5" />
                </button>

                {/* Page Title & Breadcrumb */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-sm sm:text-base text-[#111827] truncate">
                      {getPageTitle()}
                    </span>
                    <span className="hidden sm:inline-block text-[#E5E7EB]">&bull;</span>
                    <span className="hidden sm:inline-block text-xs font-medium text-[#6B7280] truncate">
                      Rupeeapex HR Portal
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Header Badges and Actions */}
              <div className="flex items-center gap-1.5 sm:gap-4 shrink-0">
                <PwaInstallButton variant="header" />
                {/* Interactive Notification Bell & Dropdown Popover */}
                <div className="relative" ref={notificationsRef}>
                  <button
                    type="button"
                    onClick={() => setIsNotificationsOpen((prev) => !prev)}
                    className={`p-2 rounded-lg transition-colors cursor-pointer relative ${isNotificationsOpen
                      ? "bg-[#E8F4ED] text-[#006837]"
                      : "text-[#6B7280] hover:text-[#006837] hover:bg-[#E8F4ED]"
                      }`}
                    title="Pending Approvals & Notifications"
                    aria-label="Pending Approvals & Notifications"
                  >
                    <Bell className="w-4 h-4" />
                    {approvalsSummary && approvalsSummary.totalPendingCount > 0 ? (
                      <span className="absolute -top-1 -right-1 min-w-4.5 h-4.5 px-1 flex items-center justify-center text-[10px] font-black text-white bg-[#DC2626] rounded-full ring-2 ring-white">
                        {approvalsSummary.totalPendingCount}
                      </span>
                    ) : (
                      <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#E5E7EB]" />
                    )}
                  </button>

                  {/* Notification Popover Dropdown */}
                  {isNotificationsOpen && (
                    <div className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 w-auto sm:w-96 bg-white border border-[#E5E7EB] rounded-xl shadow-xl z-50 overflow-hidden text-left">
                      {/* Dropdown Header */}
                      <div className="p-3.5 border-b border-[#E5E7EB] bg-[#F7F8FA] flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="p-1.5 rounded-md bg-[#E8F4ED] text-[#006837]">
                            <CheckSquare className="w-4 h-4" />
                          </span>
                          <div>
                            <h4 className="text-xs font-bold text-[#111827]">Pending Authorizations</h4>
                            <p className="text-[10px] text-[#6B7280]">Requests waiting for your decision</p>
                          </div>
                        </div>
                        {approvalsSummary && approvalsSummary.totalPendingCount > 0 ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FFF1B8] text-accent-800 border border-[#FFD200]/50">
                            {approvalsSummary.totalPendingCount} Action{approvalsSummary.totalPendingCount === 1 ? "" : "s"}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E8F4ED] text-[#006837] border border-primary-200">
                            All Clear
                          </span>
                        )}
                      </div>

                      {/* Dropdown Content Body */}
                      <div className="max-h-85 overflow-y-auto divide-y divide-[#E5E7EB]">
                        {!approvalsSummary || approvalsSummary.totalPendingCount === 0 ? (
                          <div className="p-6 text-center">
                            <div className="w-10 h-10 mx-auto rounded-full bg-[#E8F4ED] text-[#006837] flex items-center justify-center mb-2">
                              <CheckCircle2 className="w-5 h-5" />
                            </div>
                            <p className="text-xs font-bold text-[#111827]">All caught up!</p>
                            <p className="text-[11px] text-[#6B7280] mt-0.5">
                              There are no pending leaves or movement passes waiting for your action.
                            </p>
                          </div>
                        ) : (
                          <>
                            {/* Leaves preview list */}
                            {approvalsSummary.recentLeaves.map((leave) => (
                              <div
                                key={leave.id}
                                className="p-3 hover:bg-[#F7F8FA] transition-colors flex flex-col gap-1.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="w-1.5 h-1.5 rounded-full bg-semantic-warning shrink-0" />
                                    <span className="text-xs font-bold text-[#111827] truncate">
                                      {leave.userName}
                                    </span>
                                    <span className="text-[10px] text-[#6B7280] truncate">
                                      ({leave.userDesignation})
                                    </span>
                                  </div>
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#EFF6FF] text-semantic-info border border-[#BFDBFE] uppercase shrink-0">
                                    {leave.leaveType}
                                  </span>
                                </div>

                                <p className="text-[11px] text-gray-700 line-clamp-1 italic">
                                  &ldquo;{leave.reason}&rdquo;
                                </p>

                                <div className="flex items-center justify-between pt-1">
                                  <span className="text-[10px] text-[#6B7280] flex items-center gap-1">
                                    <CalendarCheck className="w-3 h-3 text-[#006837]" />
                                    {new Date(leave.startDate).toLocaleDateString("en-US", {
                                      month: "short",
                                      day: "numeric",
                                    })}
                                    {leave.startDate !== leave.endDate &&
                                      ` - ${new Date(leave.endDate).toLocaleDateString("en-US", {
                                        month: "short",
                                        day: "numeric",
                                      })}`}
                                  </span>
                                  <Link
                                    href="/leaves/approvals"
                                    onClick={() => setIsNotificationsOpen(false)}
                                    className="text-[11px] font-bold text-[#006837] hover:underline flex items-center gap-0.5"
                                  >
                                    Review & Decide
                                    <ChevronRight className="w-3 h-3" />
                                  </Link>
                                </div>
                              </div>
                            ))}

                            {/* On-Duty preview list */}
                            {approvalsSummary.recentODs.map((od) => (
                              <div
                                key={od.id}
                                className="p-3 hover:bg-[#F7F8FA] transition-colors flex flex-col gap-1.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#006837] shrink-0" />
                                    <span className="text-xs font-bold text-[#111827] truncate">
                                      {od.userName}
                                    </span>
                                    <span className="text-[10px] text-[#6B7280] truncate">
                                      ({od.userDesignation})
                                    </span>
                                  </div>
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#EFF6FF] text-blue-600 border border-[#BFDBFE] shrink-0">
                                    On-Duty
                                  </span>
                                </div>

                                <p className="text-[11px] text-gray-700 line-clamp-1">
                                  To: {od.destination} • {od.purpose}
                                </p>

                                <div className="flex items-center justify-between pt-1">
                                  <span className="text-[10px] text-[#6B7280] flex items-center gap-1">
                                    <Clock className="w-3 h-3 text-[#006837]" />
                                    {new Date(od.date).toLocaleDateString("en-US", {
                                      month: "short",
                                      day: "numeric",
                                    })}
                                  </span>
                                  <Link
                                    href="/on-duty/approvals"
                                    onClick={() => setIsNotificationsOpen(false)}
                                    className="text-[11px] font-bold text-[#006837] hover:underline flex items-center gap-0.5"
                                  >
                                    Review & Decide
                                    <ChevronRight className="w-3 h-3" />
                                  </Link>
                                </div>
                              </div>
                            ))}
                          </>
                        )}
                      </div>

                      {/* Dropdown Footer */}
                      <div className="p-2.5 border-t border-[#E5E7EB] bg-[#F7F8FA] text-center">
                        <Link
                          href="/branch/approvals"
                          onClick={() => setIsNotificationsOpen(false)}
                          className="text-xs font-bold text-[#006837] hover:text-[#004D29] transition-colors inline-flex items-center gap-1"
                        >
                          Open Full Approvals Hub
                          <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  )}
                </div>

                {/* User Quick Info */}
                <div className="hidden sm:flex flex-col text-right">
                  <span className="text-xs font-bold text-[#111827] leading-tight">
                    {user.name || "Employee"}
                  </span>
                  <span className="text-[11px] text-[#6B7280]">
                    {user.designationTitle}
                  </span>
                </div>

                {/* Role Chip */}
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-tight shadow-2xs truncate max-w-26.25 sm:max-w-none ${roleBadgeStyles[user.roleLevel]
                    }`}
                >
                  {user.appRole?.name ? user.appRole.name.toUpperCase() : roleLabels[user.roleLevel]}
                </span>
              </div>
            </header>

            {/* Scrollable Content Viewport */}
            <main className="flex-1 overflow-y-auto p-3 sm:p-6 lg:p-8 bg-[#F7F8FA]">
              <div className="max-w-7xl mx-auto w-full">
                {children}
              </div>
            </main>
          </div>
        </div>
      );
}
