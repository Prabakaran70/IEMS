export interface RoleWithCount {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  canViewEmployees: boolean;
  canCreateEmployees: boolean;
  canEditEmployees: boolean;
  canDeleteEmployees: boolean;
  canViewBranches: boolean;
  canCreateBranches: boolean;
  canEditBranches: boolean;
  canDeleteBranches: boolean;
  canViewAttendance: boolean;
  canExportAttendance: boolean;
  scopeAttendanceAll: boolean;
  canViewLeaves: boolean;
  canApproveLeaves: boolean;
  scopeLeavesAll: boolean;
  canManageLeavePolicies: boolean;
  canViewOnDuty: boolean;
  canApproveOnDuty: boolean;
  scopeOnDutyAll: boolean;
  canViewReports: boolean;
  canExportReports: boolean;
  canManageRoles: boolean;
  canManageDepartments: boolean;
  canViewAssets: boolean;
  canRequestAssets: boolean;
  canApproveL1Assets: boolean;
  canApproveL2Assets: boolean;
  canManageAssetPayments: boolean;
  canManageInventory: boolean;
  createdAt?: string | Date;
  updatedAt?: string | Date;
  _count: {
    users: number;
  };
}

export interface DesignationRoleOption {
  id: string;
  title: string;
  roleLevel: string;
  departmentId: string | null;
  department?: {
    id: string;
    name: string;
    code: string;
  } | null;
}

export interface DepartmentRoleOption {
  id: string;
  name: string;
  code: string;
}

export interface BranchRoleOption {
  id: string;
  name: string;
  code: string;
}

export interface RoleFormData {
  name: string;
  description: string;
  designationId?: string; // Optional job title association
  accessScope: "ASSIGNED" | "COMPANY_WIDE"; // Access scope selection

  // 1. Employee Directory
  canViewEmployees: boolean;
  canCreateEmployees: boolean;
  canEditEmployees: boolean;
  canDeleteEmployees: boolean;

  // 2. Branches & Geofences
  canViewBranches: boolean;
  canCreateBranches: boolean;
  canEditBranches: boolean;
  canDeleteBranches: boolean;

  // 3. Attendance & Biometric Audit
  canViewAttendance: boolean;
  canExportAttendance: boolean;
  scopeAttendanceAll: boolean;

  // 4. Leaves & Permissions
  canViewLeaves: boolean;
  canApproveLeaves: boolean;
  scopeLeavesAll: boolean;
  canManageLeavePolicies: boolean;

  // 5. Outdoor Duty (OD)
  canViewOnDuty: boolean;
  canApproveOnDuty: boolean;
  scopeOnDutyAll: boolean;

  // 6. Payroll Reports & Analytics
  canViewReports: boolean;
  canExportReports: boolean;

  // 7. Administration & Governance
  canManageRoles: boolean;
  canManageDepartments: boolean;

  // 8. IT Asset & Stock Management (6 submodules)
  canViewAssets: boolean;
  canRequestAssets: boolean;
  canApproveL1Assets: boolean;
  canManageInventory: boolean;
  canApproveL2Assets: boolean;
  canManageAssetPayments: boolean;
}

export const defaultRoleFormData: RoleFormData = {
  name: "",
  description: "",
  designationId: "",
  accessScope: "ASSIGNED",

  canViewEmployees: true,
  canCreateEmployees: false,
  canEditEmployees: false,
  canDeleteEmployees: false,

  canViewBranches: true,
  canCreateBranches: false,
  canEditBranches: false,
  canDeleteBranches: false,

  canViewAttendance: true,
  canExportAttendance: false,
  scopeAttendanceAll: false,

  canViewLeaves: true,
  canApproveLeaves: false,
  scopeLeavesAll: false,
  canManageLeavePolicies: false,

  canViewOnDuty: true,
  canApproveOnDuty: false,
  scopeOnDutyAll: false,

  canViewReports: false,
  canExportReports: false,

  canManageRoles: false,
  canManageDepartments: false,

  canViewAssets: true,
  canRequestAssets: false,
  canApproveL1Assets: false,
  canManageInventory: false,
  canApproveL2Assets: false,
  canManageAssetPayments: false,
};

export type PermissionKey = keyof Omit<
  RoleFormData,
  "name" | "description" | "designationId" | "accessScope"
>;

export type ModuleAccessLevel =
  | "NO_ACCESS"
  | "VIEW_ONLY"
  | "MANAGE"
  | "APPROVE"
  | "CUSTOM";

export interface PermissionItem {
  key: PermissionKey;
  label: string;
  description: string;
  isSensitive?: boolean;
  sensitiveWarning?: string;
}

export interface PermissionModuleGroup {
  id: string;
  name: string;
  description: string;
  iconName: string;
  supportedLevels: ModuleAccessLevel[];
  permissions: PermissionItem[];
}

export const PERMISSION_MODULES: PermissionModuleGroup[] = [
  {
    id: "employee_directory",
    name: "Employee Directory",
    description: "Manage personnel profiles, onboarding, employee records, and credentials.",
    iconName: "Users",
    supportedLevels: ["NO_ACCESS", "VIEW_ONLY", "MANAGE", "CUSTOM"],
    permissions: [
      {
        key: "canViewEmployees",
        label: "View Employee Records",
        description: "Access employee directory, profile info, and organizational tree.",
      },
      {
        key: "canCreateEmployees",
        label: "Create / Onboard Employees",
        description: "Onboard new hires and generate employee master records.",
      },
      {
        key: "canEditEmployees",
        label: "Edit Employee Records",
        description: "Update staff details, phone, designations, and personal data.",
      },
      {
        key: "canDeleteEmployees",
        label: "Delete / Deactivate Records",
        description: "Permanently delete or purge employee profiles.",
        isSensitive: true,
        sensitiveWarning:
          "High Impact: Deleting employee records can cause irrecoverable loss of audit history. Deactivation is preferred.",
      },
    ],
  },
  {
    id: "branches_geofences",
    name: "Branches & Geofences",
    description: "Physical field branches, GPS coordinates, and biometric geofence boundary radii.",
    iconName: "Building2",
    supportedLevels: ["NO_ACCESS", "VIEW_ONLY", "MANAGE", "CUSTOM"],
    permissions: [
      {
        key: "canViewBranches",
        label: "View Branches",
        description: "Inspect branch locations, office codes, and assigned geofences.",
      },
      {
        key: "canCreateBranches",
        label: "Create Branches",
        description: "Establish new company branch sites and physical locations.",
      },
      {
        key: "canEditBranches",
        label: "Edit Branches & Geofences",
        description: "Update physical branch parameters, latitude, longitude, and geofence radius.",
      },
      {
        key: "canDeleteBranches",
        label: "Delete Branches",
        description: "Remove branch entities from the organization.",
        isSensitive: true,
        sensitiveWarning:
          "High Impact: Deleting a branch affects all employees and punches linked to that branch.",
      },
    ],
  },
  {
    id: "attendance_biometric",
    name: "Attendance & Biometric Audit",
    description: "Daily punch logs, reverse-geocoded physical addresses, selfie audits, and CSV export.",
    iconName: "Clock",
    supportedLevels: ["NO_ACCESS", "VIEW_ONLY", "MANAGE", "CUSTOM"],
    permissions: [
      {
        key: "canViewAttendance",
        label: "View Attendance Records",
        description: "Review staff daily check-ins, check-outs, and biometric selfie audits.",
      },
      {
        key: "canExportAttendance",
        label: "Export Attendance CSV",
        description: "Download attendance logs and punch timestamps as spreadsheets.",
        isSensitive: true,
        sensitiveWarning:
          "Data Export: Grants authority to download bulk workforce movement data.",
      },
      {
        key: "scopeAttendanceAll",
        label: "Company-Wide Attendance Scope",
        description: "View punch records across all company branches, bypassing local branch boundaries.",
        isSensitive: true,
        sensitiveWarning:
          "Elevated Scope: Bypasses branch-level restrictions to view company-wide attendance.",
      },
    ],
  },
  {
    id: "leaves_permissions",
    name: "Leaves & Permissions",
    description: "Leave policies, quotas, requests, and decision workflows.",
    iconName: "Calendar",
    supportedLevels: ["NO_ACCESS", "VIEW_ONLY", "APPROVE", "MANAGE", "CUSTOM"],
    permissions: [
      {
        key: "canViewLeaves",
        label: "View Leave & Permission Requests",
        description: "Inspect submitted leave applications and current leave balance quotas.",
      },
      {
        key: "canApproveLeaves",
        label: "Approve / Reject Requests",
        description: "Authorize or decline formal leave and permission requests.",
      },
      {
        key: "scopeLeavesAll",
        label: "Company-Wide Leave Scope",
        description: "Review and action leave applications across all departments and branches.",
        isSensitive: true,
        sensitiveWarning:
          "Elevated Scope: Allows approving leaves outside the user's assigned department.",
      },
      {
        key: "canManageLeavePolicies",
        label: "Leave Policies & Quotas",
        description: "Configure organization-wide leave categories, policies, and quotas.",
        isSensitive: true,
        sensitiveWarning:
          "Policy changes affect leave categories and quotas across the organization.",
      },
    ],
  },
  {
    id: "outdoor_duty",
    name: "Outdoor Duty (OD)",
    description: "Field visit permissions, client site visits, and external duty approval workflows.",
    iconName: "Compass",
    supportedLevels: ["NO_ACCESS", "VIEW_ONLY", "APPROVE", "CUSTOM"],
    permissions: [
      {
        key: "canViewOnDuty",
        label: "View OD Applications",
        description: "Inspect on-duty field visit requests and historical journey logs.",
      },
      {
        key: "canApproveOnDuty",
        label: "Approve / Reject OD",
        description: "Make approval decisions on employee outdoor duty submissions.",
      },
      {
        key: "scopeOnDutyAll",
        label: "Company-Wide OD Scope",
        description: "Review outdoor duty applications across all company branch operations.",
        isSensitive: true,
        sensitiveWarning:
          "Elevated Scope: Grants visibility and approval rights on field visits across all locations.",
      },
    ],
  },
  {
    id: "payroll_reports",
    name: "Payroll Reports & Analytics",
    description: "Aggregated payroll hours, overtime metrics, and Excel/CSV data exports.",
    iconName: "BarChart3",
    supportedLevels: ["NO_ACCESS", "VIEW_ONLY", "MANAGE", "CUSTOM"],
    permissions: [
      {
        key: "canViewReports",
        label: "View Analytics & Summaries",
        description: "View aggregated work hours, biometric regularizations, and payroll summaries.",
      },
      {
        key: "canExportReports",
        label: "Export Payroll CSV / Excel",
        description: "Download detailed salary and work hour spreadsheets.",
        isSensitive: true,
        sensitiveWarning:
          "Data Export: Grants permission to download financial and workforce payroll spreadsheets.",
      },
    ],
  },
  {
    id: "it_assets",
    name: "IT Asset & Stock Management",
    description: "Enterprise IT asset tracking, hardware register, stock inwarding, and audit logs.",
    iconName: "Laptop",
    supportedLevels: ["NO_ACCESS", "VIEW_ONLY", "MANAGE", "CUSTOM"],
    permissions: [
      {
        key: "canViewAssets",
        label: "1. View Dashboard & Assets",
        description: "Access IT Command Center, view assets registry, and review hardware status.",
      },
      {
        key: "canRequestAssets",
        label: "2. Register & Manage Assets",
        description: "+ New Asset entry, edit hardware specifications, maintenance tracking.",
      },
      {
        key: "canApproveL1Assets",
        label: "3. Asset Allocation & Returns",
        description: "Assign laptops/devices to employees, handle handover and return processing.",
      },
      {
        key: "canManageInventory",
        label: "4. Stock Inventory & Inwarding",
        description: "Add stock items, receive stock vouchers, and manage consumables inventory.",
      },
      {
        key: "canApproveL2Assets",
        label: "5. Stock Issue & Movements",
        description: "Issue stock items to staff, record inter-branch movements and write-offs.",
      },
      {
        key: "canManageAssetPayments",
        label: "6. Reports & Audit Governance",
        description: "Run 16 standard ITAM reports and inspect the full inventory audit trail.",
      },
    ],
  },
  {
    id: "administration",
    name: "Administration & Governance",
    description: "Master administrative authority to configure security roles and corporate departments.",
    iconName: "ShieldAlert",
    supportedLevels: ["NO_ACCESS", "MANAGE", "CUSTOM"],
    permissions: [
      {
        key: "canManageRoles",
        label: "Manage Roles & Permissions",
        description: "Create, edit, and deactivate application roles and customize access policies.",
        isSensitive: true,
        sensitiveWarning:
          "Critical Privilege: Can grant or revoke permissions for any user in the application.",
      },
      {
        key: "canManageDepartments",
        label: "Manage Corporate Departments",
        description: "Create departments, assign department heads, and modify organizational structure.",
        isSensitive: true,
        sensitiveWarning:
          "Administrative Privilege: Can modify corporate department definitions and organizational structure.",
      },
    ],
  },
];

// Determine module access level based on current form values
export function getModuleAccessLevel(
  module: PermissionModuleGroup,
  form: RoleFormData
): ModuleAccessLevel {
  const activeKeys = module.permissions.filter((p) => form[p.key]);

  if (activeKeys.length === 0) return "NO_ACCESS";

  switch (module.id) {
    case "employee_directory":
      if (
        form.canViewEmployees &&
        !form.canCreateEmployees &&
        !form.canEditEmployees &&
        !form.canDeleteEmployees
      ) {
        return "VIEW_ONLY";
      }
      if (
        form.canViewEmployees &&
        form.canCreateEmployees &&
        form.canEditEmployees &&
        !form.canDeleteEmployees
      ) {
        return "MANAGE";
      }
      return "CUSTOM";

    case "branches_geofences":
      if (
        form.canViewBranches &&
        !form.canCreateBranches &&
        !form.canEditBranches &&
        !form.canDeleteBranches
      ) {
        return "VIEW_ONLY";
      }
      if (
        form.canViewBranches &&
        form.canCreateBranches &&
        form.canEditBranches &&
        !form.canDeleteBranches
      ) {
        return "MANAGE";
      }
      return "CUSTOM";

    case "attendance_biometric":
      if (
        form.canViewAttendance &&
        !form.canExportAttendance &&
        !form.scopeAttendanceAll
      ) {
        return "VIEW_ONLY";
      }
      if (
        form.canViewAttendance &&
        form.canExportAttendance &&
        !form.scopeAttendanceAll
      ) {
        return "MANAGE";
      }
      return "CUSTOM";

    case "leaves_permissions":
      if (
        form.canManageLeavePolicies &&
        !form.canViewLeaves &&
        !form.canApproveLeaves &&
        !form.scopeLeavesAll
      ) {
        return "MANAGE";
      }
      if (
        form.canViewLeaves &&
        !form.canApproveLeaves &&
        !form.scopeLeavesAll &&
        !form.canManageLeavePolicies
      ) {
        return "VIEW_ONLY";
      }
      if (
        form.canViewLeaves &&
        form.canApproveLeaves &&
        !form.scopeLeavesAll &&
        !form.canManageLeavePolicies
      ) {
        return "APPROVE";
      }
      return "CUSTOM";

    case "outdoor_duty":
      if (form.canViewOnDuty && !form.canApproveOnDuty && !form.scopeOnDutyAll) {
        return "VIEW_ONLY";
      }
      if (form.canViewOnDuty && form.canApproveOnDuty && !form.scopeOnDutyAll) {
        return "APPROVE";
      }
      return "CUSTOM";

    case "payroll_reports":
      if (form.canViewReports && !form.canExportReports) {
        return "VIEW_ONLY";
      }
      if (form.canViewReports && form.canExportReports) {
        return "MANAGE";
      }
      return "CUSTOM";

    case "it_assets":
      if (
        form.canViewAssets &&
        !form.canRequestAssets &&
        !form.canApproveL1Assets &&
        !form.canManageInventory &&
        !form.canApproveL2Assets &&
        !form.canManageAssetPayments
      ) {
        return "VIEW_ONLY";
      }
      if (
        form.canViewAssets &&
        form.canRequestAssets &&
        form.canApproveL1Assets &&
        form.canManageInventory &&
        form.canApproveL2Assets &&
        !form.canManageAssetPayments
      ) {
        return "MANAGE";
      }
      return "CUSTOM";

    case "administration":
      if (form.canManageRoles && form.canManageDepartments) {
        return "MANAGE";
      }
      return "CUSTOM";

    default:
      return "CUSTOM";
  }
}

// Apply an access level shortcut to a module
export function applyModuleAccessLevel(
  moduleId: string,
  level: ModuleAccessLevel,
  prev: RoleFormData
): RoleFormData {
  const next = { ...prev };

  switch (moduleId) {
    case "employee_directory":
      if (level === "NO_ACCESS") {
        next.canViewEmployees = false;
        next.canCreateEmployees = false;
        next.canEditEmployees = false;
        next.canDeleteEmployees = false;
      } else if (level === "VIEW_ONLY") {
        next.canViewEmployees = true;
        next.canCreateEmployees = false;
        next.canEditEmployees = false;
        next.canDeleteEmployees = false;
      } else if (level === "MANAGE") {
        next.canViewEmployees = true;
        next.canCreateEmployees = true;
        next.canEditEmployees = true;
        next.canDeleteEmployees = false; // Does not automatically grant delete
      }
      break;

    case "branches_geofences":
      if (level === "NO_ACCESS") {
        next.canViewBranches = false;
        next.canCreateBranches = false;
        next.canEditBranches = false;
        next.canDeleteBranches = false;
      } else if (level === "VIEW_ONLY") {
        next.canViewBranches = true;
        next.canCreateBranches = false;
        next.canEditBranches = false;
        next.canDeleteBranches = false;
      } else if (level === "MANAGE") {
        next.canViewBranches = true;
        next.canCreateBranches = true;
        next.canEditBranches = true;
        next.canDeleteBranches = false; // Does not automatically grant delete
      }
      break;

    case "attendance_biometric":
      if (level === "NO_ACCESS") {
        next.canViewAttendance = false;
        next.canExportAttendance = false;
        next.scopeAttendanceAll = false;
      } else if (level === "VIEW_ONLY") {
        next.canViewAttendance = true;
        next.canExportAttendance = false;
        next.scopeAttendanceAll = false;
      } else if (level === "MANAGE") {
        next.canViewAttendance = true;
        next.canExportAttendance = true;
        next.scopeAttendanceAll = false; // Does not grant company-wide scope
      }
      break;

    case "leaves_permissions":
      if (level === "NO_ACCESS") {
        next.canViewLeaves = false;
        next.canApproveLeaves = false;
        next.scopeLeavesAll = false;
        next.canManageLeavePolicies = false;
      } else if (level === "VIEW_ONLY") {
        next.canViewLeaves = true;
        next.canApproveLeaves = false;
        next.scopeLeavesAll = false;
        next.canManageLeavePolicies = false;
      } else if (level === "APPROVE") {
        next.canViewLeaves = true;
        next.canApproveLeaves = true;
        next.scopeLeavesAll = false;
        next.canManageLeavePolicies = false;
      } else if (level === "MANAGE") {
        next.canViewLeaves = false;
        next.canApproveLeaves = false;
        next.scopeLeavesAll = false;
        next.canManageLeavePolicies = true;
      }
      break;

    case "outdoor_duty":
      if (level === "NO_ACCESS") {
        next.canViewOnDuty = false;
        next.canApproveOnDuty = false;
        next.scopeOnDutyAll = false;
      } else if (level === "VIEW_ONLY") {
        next.canViewOnDuty = true;
        next.canApproveOnDuty = false;
        next.scopeOnDutyAll = false;
      } else if (level === "APPROVE") {
        next.canViewOnDuty = true;
        next.canApproveOnDuty = true;
        next.scopeOnDutyAll = false;
      }
      break;

    case "payroll_reports":
      if (level === "NO_ACCESS") {
        next.canViewReports = false;
        next.canExportReports = false;
      } else if (level === "VIEW_ONLY") {
        next.canViewReports = true;
        next.canExportReports = false;
      } else if (level === "MANAGE") {
        next.canViewReports = true;
        next.canExportReports = true;
      }
      break;

    case "it_assets":
      if (level === "NO_ACCESS") {
        next.canViewAssets = false;
        next.canRequestAssets = false;
        next.canApproveL1Assets = false;
        next.canManageInventory = false;
        next.canApproveL2Assets = false;
        next.canManageAssetPayments = false;
      } else if (level === "VIEW_ONLY") {
        next.canViewAssets = true;
        next.canRequestAssets = false;
        next.canApproveL1Assets = false;
        next.canManageInventory = false;
        next.canApproveL2Assets = false;
        next.canManageAssetPayments = false;
      } else if (level === "MANAGE") {
        next.canViewAssets = true;
        next.canRequestAssets = true;
        next.canApproveL1Assets = true;
        next.canManageInventory = true;
        next.canApproveL2Assets = true;
        next.canManageAssetPayments = false; // Does not automatically grant reports
      }
      break;

    case "administration":
      if (level === "NO_ACCESS") {
        next.canManageRoles = false;
        next.canManageDepartments = false;
      } else if (level === "MANAGE") {
        next.canManageRoles = true;
        next.canManageDepartments = true;
      }
      break;
  }

  return next;
}

// Preset definitions
export type AccessPresetKey = "readonly" | "department" | "clear";

export function applyPresetToForm(
  preset: AccessPresetKey,
  prev: RoleFormData
): RoleFormData {
  if (preset === "readonly") {
    return {
      ...prev,
      canViewEmployees: true,
      canCreateEmployees: false,
      canEditEmployees: false,
      canDeleteEmployees: false,

      canViewBranches: true,
      canCreateBranches: false,
      canEditBranches: false,
      canDeleteBranches: false,

      canViewAttendance: true,
      canExportAttendance: false,
      scopeAttendanceAll: false,

      canViewLeaves: true,
      canApproveLeaves: false,
      scopeLeavesAll: false,
      canManageLeavePolicies: false,

      canViewOnDuty: true,
      canApproveOnDuty: false,
      scopeOnDutyAll: false,

      canViewReports: true,
      canExportReports: false,

      canManageRoles: false,
      canManageDepartments: false,

      canViewAssets: true,
      canRequestAssets: false,
      canApproveL1Assets: false,
      canManageInventory: false,
      canApproveL2Assets: false,
      canManageAssetPayments: false,
    };
  }

  if (preset === "department") {
    return {
      ...prev,
      canViewEmployees: true,
      canCreateEmployees: false,
      canEditEmployees: true,
      canDeleteEmployees: false,

      canViewBranches: true,
      canCreateBranches: false,
      canEditBranches: false,
      canDeleteBranches: false,

      canViewAttendance: true,
      canExportAttendance: false,
      scopeAttendanceAll: false,

      canViewLeaves: true,
      canApproveLeaves: true,
      scopeLeavesAll: false,
      canManageLeavePolicies: false,

      canViewOnDuty: true,
      canApproveOnDuty: true,
      scopeOnDutyAll: false,

      canViewReports: true,
      canExportReports: false,

      canManageRoles: false,
      canManageDepartments: false,

      canViewAssets: true,
      canRequestAssets: true,
      canApproveL1Assets: false,
      canManageInventory: false,
      canApproveL2Assets: false,
      canManageAssetPayments: false,
    };
  }

  // Clear all
  return {
    ...prev,
    canViewEmployees: false,
    canCreateEmployees: false,
    canEditEmployees: false,
    canDeleteEmployees: false,

    canViewBranches: false,
    canCreateBranches: false,
    canEditBranches: false,
    canDeleteBranches: false,

    canViewAttendance: false,
    canExportAttendance: false,
    scopeAttendanceAll: false,

    canViewLeaves: false,
    canApproveLeaves: false,
    scopeLeavesAll: false,
    canManageLeavePolicies: false,

    canViewOnDuty: false,
    canApproveOnDuty: false,
    scopeOnDutyAll: false,

    canViewReports: false,
    canExportReports: false,

    canManageRoles: false,
    canManageDepartments: false,

    canViewAssets: false,
    canRequestAssets: false,
    canApproveL1Assets: false,
    canManageInventory: false,
    canApproveL2Assets: false,
    canManageAssetPayments: false,
  };
}

// Metric computations
export function computePermissionStats(form: RoleFormData) {
  let enabledPermissionsCount = 0;
  let enabledModulesCount = 0;
  let viewOnlyModulesCount = 0;
  let manageModulesCount = 0;
  let approveModulesCount = 0;
  let exportPermissionsCount = 0;
  const sensitivePermissionsList: string[] = [];

  for (const module of PERMISSION_MODULES) {
    const activeInModule = module.permissions.filter((p) => form[p.key]);
    if (activeInModule.length > 0) {
      enabledModulesCount++;
      enabledPermissionsCount += activeInModule.length;
    }

    const level = getModuleAccessLevel(module, form);
    if (level === "VIEW_ONLY") viewOnlyModulesCount++;
    if (level === "MANAGE") manageModulesCount++;
    if (level === "APPROVE") approveModulesCount++;

    for (const p of activeInModule) {
      if (p.isSensitive) {
        sensitivePermissionsList.push(p.label);
      }
    }
  }

  if (form.canExportAttendance) exportPermissionsCount++;
  if (form.canExportReports) exportPermissionsCount++;

  const isCompanyWide =
    form.accessScope === "COMPANY_WIDE" ||
    form.scopeAttendanceAll ||
    form.scopeLeavesAll ||
    form.scopeOnDutyAll;

  const hasHighRiskPermissions =
    form.canManageRoles ||
    form.canDeleteEmployees ||
    form.canDeleteBranches ||
    form.scopeAttendanceAll ||
    form.scopeLeavesAll ||
    form.scopeOnDutyAll ||
    form.canExportReports ||
    form.canManageLeavePolicies;

  return {
    enabledModulesCount,
    totalModulesCount: PERMISSION_MODULES.length,
    enabledPermissionsCount,
    totalPermissionsCount: 28,
    viewOnlyModulesCount,
    manageModulesCount,
    approveModulesCount,
    exportPermissionsCount,
    isCompanyWide,
    sensitivePermissionsList,
    hasHighRiskPermissions,
  };
}
