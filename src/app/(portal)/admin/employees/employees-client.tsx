"use client";

import React, { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RoleLevel, UserStatus } from "@prisma/client";
import {
  Search,
  Download,
  UserPlus,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Lock,
  ArrowRightLeft,
  Building2,
  GitBranch,
  ShieldCheck,
  ToggleLeft,
  ToggleRight,
  User,
  Phone,
  Briefcase,
  DollarSign,
  GraduationCap,
  FileText,
  Upload,
  ChevronRight,
  ChevronLeft,
  Camera,
  Check,
  X,
  CreditCard,
  MapPin,
  Landmark,
  Eye,
  EyeOff,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { ResponsiveSelect } from "@/components/ui/responsive-select";
import { ResponsiveDateInput } from "@/components/ui/responsive-date-input";
import { toast } from "@/components/ui/toast";
import {
  createEmployeeAction,
  updateEmployeeAction,
  toggleEmployeeStatusAction,
  importEmployeesAction,
} from "@/actions/employees";
import { ImportEmployeeInput } from "@/lib/employee-schema";
import {
  EMPLOYEE_ROLE_OPTIONS,
  formatRoleLevelLabel,
  getEffectiveRoleLevel,
  normalizeEmployeeRoleSelection,
} from "@/lib/role-level";

interface DesignationOption {
  id: string;
  title: string;
  roleLevel: RoleLevel;
  departmentId?: string | null;
}

interface ClusterOption {
  id: string;
  name: string;
  branches: { id: string; name: string; code: string }[];
}

interface ProductOption {
  id: string;
  name: string;
}

export interface DepartmentOption {
  id: string;
  name: string;
  code: string;
}

interface EmployeeItem {
  id: string;
  employeeId: string;
  name: string;
  email: string;
  phone: string | null;
  status: UserStatus;
  isPrimarySuperAdmin?: boolean;
  roleLevel?: RoleLevel | null;
  workLocation?: "HEAD_OFFICE" | "ADMIN_OFFICE" | "BRANCH";
  designationId: string;
  designation: {
    id: string;
    title: string;
    roleLevel: RoleLevel;
  };
  appRoleId?: string | null;
  appRole?: {
    id: string;
    name: string;
  } | null;
  departmentId?: string | null;
  department?: {
    id: string;
    name: string;
    code: string;
  } | null;
  branchId: string | null;
  branch: {
    id: string;
    name: string;
    code: string;
    clusterId: string | null;
    cluster: {
      id: string;
      name: string;
    } | null;
  } | null;
  managedCluster: {
    id: string;
    name: string;
  } | null;
  productId: string | null;
  product: {
    id: string;
    name: string;
  } | null;
}

export interface AppRoleOption {
  id: string;
  name: string;
  description: string | null;
  canViewEmployees?: boolean;
  canCreateEmployees?: boolean;
  canEditEmployees?: boolean;
  canDeleteEmployees?: boolean;
  canViewBranches?: boolean;
  canManageDepartments?: boolean;
  canManageRoles?: boolean;
  canViewAttendance?: boolean;
  canApproveLeaves?: boolean;
  canApproveOnDuty?: boolean;
  canViewReports?: boolean;
  canViewAssets?: boolean;
  canApproveL1Assets?: boolean;
  canManageInventory?: boolean;
}

export interface BranchOption {
  id: string;
  name: string;
  code: string;
  isHeadOffice?: boolean;
  clusterId: string | null;
  cluster?: {
    id: string;
    name: string;
  } | null;
}

interface EmployeesClientProps {
  employees: EmployeeItem[];
  designations: DesignationOption[];
  clusters: ClusterOption[];
  branches?: BranchOption[];
  products: ProductOption[];
  appRoles?: AppRoleOption[];
  departments: DepartmentOption[];
  nextSuggestedEmpId: string;
  isSuperAdmin: boolean;
  canManageEmployees?: boolean;
}

const PREDEFINED_DEPARTMENTS = [
  { label: "HR Department", code: "HR", nameMatcher: /human resources|hr/i },
  { label: "Admin Department", code: "ADM", nameMatcher: /administration|admin/i },
  { label: "IT Department", code: "IT", nameMatcher: /information technology|it/i },
  { label: "Operation Department", code: "OPS", nameMatcher: /operation/i },
];

const statusBadgeStyles: Record<UserStatus, string> = {
  [UserStatus.ACTIVE]: "bg-[#E8F4ED] text-[#006837] border-[#A9D8BC]",
  [UserStatus.ON_LEAVE]: "bg-amber-50 text-amber-800 border-amber-200",
  [UserStatus.INACTIVE]: "bg-gray-100 text-gray-500 border-gray-200",
};

const roleBadgeColors: Record<RoleLevel, string> = {
  [RoleLevel.SUPER_ADMIN]: "bg-[#004D29] text-white border-[#004D29]",
  [RoleLevel.CLUSTER_MANAGER]: "bg-[#006837] text-white border-[#006837]",
  [RoleLevel.BRANCH_MANAGER]: "bg-[#FFF1B8] text-[#7A5C00] border-[#FFD200]",
  [RoleLevel.MANAGER]: "bg-[#ECFDF5] text-[#004D29] border-[#6EE7B7]",
  [RoleLevel.BRANCH_STAFF]: "bg-[#E8F4ED] text-[#006837] border-[#A9D8BC]",
  [RoleLevel.STAFF]: "bg-[#E8F4ED] text-[#006837] border-[#A9D8BC]",
};

function getRoleForDesignation(
  designationTitle: string,
  rolesList: AppRoleOption[]
): string {
  const title = (designationTitle || "").toLowerCase().trim();
  if (!title) return "";

  // 1. Exact match by designation title
  const exact = rolesList.find(
    (role) => role.name.toLowerCase().trim() === title
  );
  if (exact) return exact.id;

  // 2. Exact match for HR Manager / HR Recruiter
  if (title.includes("hr manager")) {
    const hr = rolesList.find((role) => role.name.toLowerCase().includes("hr manager"));
    if (hr) return hr.id;
  }
  if (title.includes("recruiter")) {
    const hr = rolesList.find((role) => role.name.toLowerCase().includes("recruiter"));
    if (hr) return hr.id;
  }

  // 3. Fuzzy match
  const fuzzy = rolesList.find(
    (role) =>
      role.name.toLowerCase().includes(title) ||
      title.includes(role.name.toLowerCase())
  );
  if (fuzzy) return fuzzy.id;

  return "";
}

function getPermissionSummary(
  appRoleId: string,
  rolesList: AppRoleOption[],
  designationTitle: string
) {
  const role = rolesList.find((r) => r.id === appRoleId);
  if (!role) {
    return {
      badge: "Standard Staff Access",
      desc: `Standard employee self-service portal. To configure custom privileges for this role, go to Roles & Access.`,
      badgeColor: "bg-neutral-100 text-neutral-800 border-neutral-300",
      boxColor: "bg-neutral-50 border-neutral-200",
    };
  }

  // Derive summary directly from actual database permission flags
  const perms: string[] = [];
  if (role.canCreateEmployees || role.canEditEmployees) perms.push("Directory Management");
  if (role.canManageDepartments) perms.push("Departments");
  if (role.canManageRoles) perms.push("Roles & Permissions");
  if (role.canApproveLeaves) perms.push("Leave Approval");
  if (role.canApproveOnDuty) perms.push("Outdoor Duty");
  if (role.canViewReports) perms.push("Reports");
  if (role.canManageInventory || role.canApproveL1Assets) perms.push("Asset Authority");

  const permText =
    perms.length > 0
      ? `Authorized capabilities: ${perms.join(" • ")}.`
      : role.description || "Custom permissions configured in Roles & Access.";

  return {
    badge: `${role.name} Access`,
    desc: permText,
    badgeColor: "bg-emerald-100 text-emerald-800 border-emerald-300",
    boxColor: "bg-emerald-50/70 border-emerald-200",
  };
}

function getDepartmentDesignations(
  deptId: string | undefined | null,
  deptCodeOrName: string,
  allDes: DesignationOption[]
) {
  if (deptId) {
    const primary = allDes.filter((x) => x.departmentId === deptId);
    if (primary.length > 0) {
      const secondary = allDes.filter((x) => x.departmentId !== deptId);
      return { primary, secondary };
    }
  }

  const d = (deptCodeOrName || "").toLowerCase();
  let filterFn: (x: DesignationOption) => boolean = () => true;

  if (d.includes("hr") || d.includes("human resources")) {
    filterFn = (x) => x.title.toLowerCase().includes("hr");
  } else if (d.includes("it") || d.includes("information technology")) {
    filterFn = (x) => x.title.toLowerCase().includes("it") || x.title.toLowerCase().includes("system");
  } else if (d.includes("fin") || d.includes("finance") || d.includes("account")) {
    filterFn = (x) => x.title.toLowerCase().includes("fin") || x.title.toLowerCase().includes("account");
  } else if (d.includes("admin")) {
    filterFn = (x) => x.title.toLowerCase().includes("admin");
  } else if (d.includes("ops") || d.includes("operation")) {
    filterFn = (x) => x.title.toLowerCase().includes("operation");
  }

  const primary = allDes.filter(filterFn);
  const secondary = allDes.filter((x) => !filterFn(x));

  return { primary, secondary };
}

export function EmployeesClient({
  employees,
  designations,
  clusters,
  branches = [],
  products,
  appRoles = [],
  departments,
  nextSuggestedEmpId,
  isSuperAdmin,
  canManageEmployees = false,
}: EmployeesClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  // URL-driven Filter States
  const departmentFilter = searchParams.get("department") || "ALL";
  const branchFilter = searchParams.get("branch") || "ALL";
  const statusFilter = searchParams.get("status") || "ALL";
  const [searchQuery, setSearchQuery] = useState(searchParams.get("q") || "");

  // Notification feedback
  const [serverFeedback, setServerFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Modals & Slide-overs
  const [isOnboardOpen, setIsOnboardOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<EmployeeItem | null>(null);
  const [editProfileTab, setEditProfileTab] = useState<
    "personal" | "employment" | "contact"
  >("personal");

  // Bulk CSV Import States
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [parsedImportRows, setParsedImportRows] = useState<ImportEmployeeInput[]>([]);
  const [importError, setImportError] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  // Onboard Form State & Active Step
  const [onboardStep, setOnboardStep] = useState<number>(1);
  const [onboardForm, setOnboardForm] = useState<{
    // Core & Identity
    name: string;
    employeeId: string;
    email: string;
    phone: string;
    password: string;
    departmentId: string;
    designationId: string;
    roleLevel: string;
    appRoleId: string;
    branchId: string;
    clusterId: string;
    productId: string;
    status: UserStatus;

    // i) Personal details
    dob: string;
    pob: string;
    gender: string;
    nationality: string;
    governmentIdType: string;
    governmentIdNumber: string;
    profilePicUrl: string;

    // ii) Contact & Emergency details
    currentAddress: string;
    permanentAddress: string;
    sameAsCurrentAddress: boolean;
    personalEmail: string;
    personalPhone: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
    emergencyRelationship: string;

    // iii) Employment & Job details
    rfidCardNumber?: string;
    jobTitle: string;
    reportingManager: string;
    workLocation: "HEAD_OFFICE" | "ADMIN_OFFICE" | "BRANCH";

    // iv) Compensation, Payroll
    basePay: string;
    allowance: string;
    bankName: string;
    bankAccountNumber: string;
    bankIfsc: string;
    bankAccountHolder: string;
    bankBranch: string;

    // v) Qualification & BG
    educationDegree: string;
    educationInstitution: string;
    educationYear: string;
    educationGrade: string;
    pastCompany: string;
    pastDesignation: string;
    pastExperienceYears: string;
    docResumeName: string;
    docGovtIdName: string;
    docEducationName: string;
    docExperienceName: string;
  }>({
    name: "",
    employeeId: nextSuggestedEmpId,
    email: "",
    phone: "",
    password: "Password123!",
    departmentId: departments[0]?.id || "",
    designationId: designations[0]?.id || "",
    roleLevel: "",
    appRoleId: "",
    branchId: "",
    clusterId: clusters[0]?.id || "",
    productId: "",
    status: UserStatus.ACTIVE,

    dob: "",
    pob: "",
    gender: "Male",
    nationality: "Indian",
    governmentIdType: "Aadhaar Card",
    governmentIdNumber: "",
    profilePicUrl: "",

    currentAddress: "",
    permanentAddress: "",
    sameAsCurrentAddress: false,
    personalEmail: "",
    personalPhone: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    emergencyRelationship: "Parent",

    jobTitle: "",
    reportingManager: "",
    workLocation: "HEAD_OFFICE",

    basePay: "",
    allowance: "",
    bankName: "HDFC Bank",
    bankAccountNumber: "",
    bankIfsc: "",
    bankAccountHolder: "",
    bankBranch: "",

    educationDegree: "Bachelor's Degree",
    educationInstitution: "",
    educationYear: "",
    educationGrade: "",
    pastCompany: "",
    pastDesignation: "",
    pastExperienceYears: "",
    docResumeName: "",
    docGovtIdName: "",
    docEducationName: "",
    docExperienceName: "",
  });
  const [useDefaultPassword, setUseDefaultPassword] = useState(true);
  const [showCustomPassword, setShowCustomPassword] = useState(false);
  const [onboardErrors, setOnboardErrors] = useState<Record<string, string>>({});

  // Edit / Transfer Form State
  const [editForm, setEditForm] = useState<{
    name: string;
    email: string;
    phone: string;
    departmentId: string;
    designationId: string;
    roleLevel: string;
    appRoleId: string;
    workLocation: "HEAD_OFFICE" | "ADMIN_OFFICE" | "BRANCH";
    branchId: string;
    clusterId: string;
    productId: string;
    status: UserStatus;
  }>({
    name: "",
    email: "",
    phone: "",
    departmentId: "",
    designationId: "",
    roleLevel: "",
    appRoleId: "",
    workLocation: "HEAD_OFFICE",
    branchId: "",
    clusterId: "",
    productId: "",
    status: UserStatus.ACTIVE,
  });
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});

  // Dynamic department list from database + any assigned employee departments
  const availableDepartmentsForFilter = React.useMemo(() => {
    const deptMap = new Map<string, DepartmentOption>();
    for (const dept of departments) {
      deptMap.set(dept.id, dept);
    }
    for (const emp of employees) {
      if (emp.department && !deptMap.has(emp.department.id)) {
        deptMap.set(emp.department.id, emp.department);
      }
    }
    return Array.from(deptMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, [departments, employees]);

  // Dynamic branch list for branch filter
  const availableBranchesForFilter =
    branches.length > 0 ? branches : clusters.flatMap((c) => c.branches);

  // Update URL search parameters
  const updateParams = (updates: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, val]) => {
      if (!val || val === "ALL") {
        params.delete(key);
      } else {
        params.set(key, val);
      }
    });
    router.push(`/admin/employees?${params.toString()}`);
  };

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    updateParams({ q: val.trim() });
  };

  // Filtered Employees List
  const filteredEmployees = employees.filter((emp) => {
    const empDepartmentId = emp.departmentId ?? emp.department?.id ?? null;
    if (departmentFilter !== "ALL" && empDepartmentId !== departmentFilter) {
      return false;
    }

    if (branchFilter !== "ALL" && emp.branchId !== branchFilter) {
      return false;
    }

    if (statusFilter !== "ALL" && emp.status !== statusFilter) {
      return false;
    }

    const q = searchQuery.toLowerCase().trim();
    if (q) {
      const matchEmpId = emp.employeeId.toLowerCase().includes(q);
      const matchName = emp.name.toLowerCase().includes(q);
      const matchEmail = emp.email.toLowerCase().includes(q);
      const matchDes = emp.designation.title.toLowerCase().includes(q);
      const matchBranch = emp.branch?.name.toLowerCase().includes(q);
      if (!matchEmpId && !matchName && !matchEmail && !matchDes && !matchBranch) {
        return false;
      }
    }

    return true;
  });

  // Export CSV
  const handleExportCSV = () => {
    const headers = [
      "Emp ID",
      "Full Name",
      "Email",
      "Phone",
      "Password",
      "Designation",
      "Role Level",
      "Branch Code",
      "Branch Name",
      "Cluster",
      "Product Line",
      "Status",
    ];

    const rows = filteredEmployees.map((e) => [
      e.employeeId,
      `"${e.name}"`,
      e.email,
      e.phone || "",
      "Password123!",
      `"${e.designation.title}"`,
      formatRoleLevelLabel(getEffectiveRoleLevel(e)),
      e.branch?.code || "",
      `"${e.branch?.name || ""}"`,
      `"${e.branch?.cluster?.name || e.managedCluster?.name || "HQ"}"`,
      `"${e.product?.name || "N/A"}"`,
      e.status,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `Apex_HRMS_Employees_${new Date().toISOString().split("T")[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Download Comprehensive Sample CSV Template (All 5 Onboarding Steps)
  const handleDownloadSampleCSV = () => {
    const sampleHeaders = [
      "Emp ID",
      "Full Name",
      "Corporate Email",
      "Official Phone",
      "Password",
      "Designation",
      "Department",
      "Work Location",
      "Branch Code",
      "Role Level",
      "Status",
      // Step 1: Personal Credentials
      "Date of Birth",
      "Place of Birth",
      "Gender",
      "Nationality",
      "Government ID Type",
      "Government ID Number",
      // Step 2: Contact & Emergency
      "Personal Email",
      "Personal Phone",
      "Current Address",
      "Permanent Address",
      "Emergency Contact Name",
      "Emergency Relationship",
      "Emergency Phone",
      // Step 3: Employment Hierarchy
      "Job Title",
      "Reporting Manager",
      // Step 4: Compensation & Banking
      "Base Pay",
      "Allowance",
      "Bank Name",
      "Bank Account Number",
      "Bank IFSC",
      "Bank Account Holder",
      "Bank Branch",
      // Step 5: Qualification & Experience
      "Education Degree",
      "Education Institution",
      "Education Year",
      "Education Grade",
      "Past Company",
      "Past Designation",
      "Past Experience Years",
    ];

    const sampleRows = [
      [
        "EMP-101",
        "Anand Kumar",
        "anand.kumar@rupeeapex.com",
        "9876543210",
        "Password123!",
        designations[0]?.title || "Operation Executive",
        departments[0]?.name || "Operations",
        "BRANCH",
        branches[0]?.code || "HQ",
        "STAFF",
        "ACTIVE",
        "1994-06-15",
        "Chennai, Tamil Nadu",
        "Male",
        "Indian",
        "Aadhaar Card",
        "123456789012",
        "anand.personal@gmail.com",
        "9876543210",
        "12/4 Anna Nagar East, Chennai 600102",
        "12/4 Anna Nagar East, Chennai 600102",
        "Priya Kumar",
        "Spouse",
        "9876543219",
        "Senior Executive",
        "Rajesh (Super Admin)",
        "35000",
        "5000",
        "HDFC Bank",
        "50100234567890",
        "HDFC0001234",
        "Anand Kumar",
        "Anna Nagar",
        "B.Com (General)",
        "Madras University",
        "2016",
        "First Class",
        "Previous Finance Ltd",
        "Junior Executive",
        "2",
      ],
      [
        "EMP-102",
        "Sneha Sharma",
        "sneha.sharma@rupeeapex.com",
        "9876543211",
        "Password123!",
        designations[1]?.title || designations[0]?.title || "Assistant Manager",
        departments[0]?.name || "Operations",
        "BRANCH",
        branches[0]?.code || "HQ",
        "STAFF",
        "ACTIVE",
        "1996-09-22",
        "Bangalore, Karnataka",
        "Female",
        "Indian",
        "Aadhaar Card",
        "987654321012",
        "sneha.personal@gmail.com",
        "9876543211",
        "45 Indira Nagar, Bangalore 560038",
        "45 Indira Nagar, Bangalore 560038",
        "Ramesh Sharma",
        "Father",
        "9876543218",
        "Operations Specialist",
        "Rajesh (Super Admin)",
        "42000",
        "6000",
        "State Bank of India",
        "20100987654321",
        "SBIN0004567",
        "Sneha Sharma",
        "Indira Nagar",
        "B.Sc Computer Science",
        "Bangalore University",
        "2018",
        "Distinction",
        "Apex Tech Solutions",
        "Process Associate",
        "3",
      ],
    ];

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [
        sampleHeaders.join(","),
        ...sampleRows.map((r) => r.map((val) => `"${val}"`).join(",")),
      ].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "employees_onboarding_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Parse Uploaded CSV File across all 5 Onboarding Steps
  const handleCSVFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setImportError("Please select a valid .csv file.");
      return;
    }

    setImportFile(file);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text || !text.trim()) {
        setImportError("Selected file is empty.");
        return;
      }

      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) {
        setImportError("CSV file must contain a header row and at least one data row.");
        return;
      }

      const parseLine = (line: string): string[] => {
        const result: string[] = [];
        let cur = "";
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const char = line[i];
          if (char === '"' || char === "'") {
            if (inQuotes && line[i + 1] === char) {
              cur += char;
              i++;
            } else {
              inQuotes = !inQuotes;
            }
          } else if (char === "," && !inQuotes) {
            result.push(cur.trim());
            cur = "";
          } else {
            cur += char;
          }
        }
        result.push(cur.trim());
        return result;
      };

      const rawHeaders = parseLine(lines[0]);
      const normHeaders = rawHeaders.map((h) =>
        h.toLowerCase().replace(/[^a-z0-9]/g, "")
      );

      const rows: ImportEmployeeInput[] = [];
      for (let i = 1; i < lines.length; i++) {
        const vals = parseLine(lines[i]);
        if (vals.every((v) => !v)) continue;

        const rowObj: Record<string, string> = {};
        normHeaders.forEach((nh, idx) => {
          rowObj[nh] = vals[idx] || "";
        });

        // Identity & Core
        const employeeId =
          rowObj["empid"] || rowObj["employeeid"] || rowObj["id"] || "";
        const name =
          rowObj["fullname"] || rowObj["name"] || rowObj["employeename"] || "";
        const corporateEmail =
          rowObj["corporateemail"] || rowObj["email"] || "";
        const officialPhone =
          rowObj["officialphone"] || rowObj["phone"] || rowObj["mobile"] || "";
        const password =
          rowObj["password"] ||
          rowObj["loginpassword"] ||
          rowObj["userpassword"] ||
          "Password123!";
        const designation = rowObj["designation"] || rowObj["title"] || "";
        const roleLevel = rowObj["rolelevel"] || rowObj["role"] || "";
        const department = rowObj["department"] || rowObj["dept"] || "";
        const workLocation =
          rowObj["worklocation"] ||
          (rowObj["branchcode"] || rowObj["branch"] ? "BRANCH" : "HEAD_OFFICE");
        const branchCode = rowObj["branchcode"] || rowObj["branch"] || "";
        const branchName = rowObj["branchname"] || "";
        const cluster = rowObj["cluster"] || "";
        const productLine = rowObj["productline"] || rowObj["product"] || "";
        const status = rowObj["status"] || "ACTIVE";

        // Step 1: Personal Details
        const dob = rowObj["dateofbirth"] || rowObj["dob"] || "";
        const pob = rowObj["placeofbirth"] || rowObj["pob"] || "";
        const gender = rowObj["gender"] || "Male";
        const nationality = rowObj["nationality"] || "Indian";
        const governmentIdType =
          rowObj["governmentidtype"] || rowObj["govtidtype"] || rowObj["idtype"] || "Aadhaar Card";
        const governmentIdNumber =
          rowObj["governmentidnumber"] ||
          rowObj["govtidnumber"] ||
          rowObj["aadhaarnumber"] ||
          rowObj["aadhaar"] ||
          rowObj["pannumber"] ||
          rowObj["idnumber"] ||
          "";

        // Step 2: Contact & Emergency Details
        const personalEmail =
          rowObj["personalemail"] || corporateEmail;
        const personalPhone =
          rowObj["personalphone"] || rowObj["personalmobile"] || officialPhone;
        const currentAddress =
          rowObj["currentaddress"] || rowObj["address"] || "";
        const permanentAddress =
          rowObj["permanentaddress"] || currentAddress;
        const emergencyContactName =
          rowObj["emergencycontactname"] || rowObj["emergencyname"] || "";
        const emergencyRelationship =
          rowObj["emergencyrelationship"] || rowObj["relationship"] || "";
        const emergencyContactPhone =
          rowObj["emergencycontactphone"] || rowObj["emergencyphone"] || "";

        // Step 3: Employment Hierarchy
        const jobTitle = rowObj["jobtitle"] || designation;
        const reportingManager =
          rowObj["reportingmanager"] || rowObj["manager"] || "";
        const rfidCardNumber =
          rowObj["rfidcardnumber"] || rowObj["rfid"] || "";

        // Step 4: Compensation & Banking
        const basePay =
          rowObj["basepay"] || rowObj["salary"] || rowObj["basicpay"] || "";
        const allowance = rowObj["allowance"] || "";
        const bankName = rowObj["bankname"] || "";
        const bankAccountNumber =
          rowObj["bankaccountnumber"] || rowObj["accountnumber"] || rowObj["bankaccount"] || "";
        const bankIfsc =
          rowObj["bankifsc"] || rowObj["ifsc"] || rowObj["ifsccode"] || "";
        const bankAccountHolder =
          rowObj["bankaccountholder"] || rowObj["accountholdername"] || name;
        const bankBranch = rowObj["bankbranch"] || "";

        // Step 5: Qualification & Experience
        const educationDegree =
          rowObj["educationdegree"] || rowObj["degree"] || rowObj["qualification"] || "";
        const educationInstitution =
          rowObj["educationinstitution"] || rowObj["institution"] || rowObj["university"] || rowObj["college"] || "";
        const educationYear =
          rowObj["educationyear"] || rowObj["passingyear"] || rowObj["year"] || "";
        const educationGrade =
          rowObj["educationgrade"] || rowObj["grade"] || "";
        const pastCompany =
          rowObj["pastcompany"] || rowObj["previouscompany"] || "";
        const pastDesignation =
          rowObj["pastdesignation"] || rowObj["previousdesignation"] || "";
        const pastExperienceYears =
          rowObj["pastexperienceyears"] || rowObj["experienceyears"] || rowObj["experience"] || "";

        if (name || corporateEmail || personalEmail) {
          rows.push({
            employeeId,
            name,
            email: corporateEmail || personalEmail,
            phone: officialPhone || personalPhone,
            password,
            designation,
            roleLevel,
            department,
            workLocation,
            branchCode,
            branchName,
            cluster,
            productLine,
            status,

            // Step 1
            dob,
            pob,
            gender,
            nationality,
            governmentIdType,
            governmentIdNumber,

            // Step 2
            personalEmail,
            personalPhone,
            currentAddress,
            permanentAddress,
            emergencyContactName,
            emergencyRelationship,
            emergencyContactPhone,

            // Step 3
            jobTitle,
            reportingManager,
            rfidCardNumber,

            // Step 4
            basePay,
            allowance,
            bankName,
            bankAccountNumber,
            bankIfsc,
            bankAccountHolder,
            bankBranch,

            // Step 5
            educationDegree,
            educationInstitution,
            educationYear,
            educationGrade,
            pastCompany,
            pastDesignation,
            pastExperienceYears,
          });
        }
      }

      if (rows.length === 0) {
        setImportError("No valid employee records found in the CSV file.");
      } else {
        setParsedImportRows(rows);
      }
    };
    reader.readAsText(file);
  };

  // Execute Bulk Import
  const handleExecuteImport = async () => {
    if (parsedImportRows.length === 0) return;
    setIsImporting(true);
    setImportError(null);
    try {
      const res = await importEmployeesAction(parsedImportRows);
      if (res.success && res.data) {
        toast.success(
          `Import complete: ${res.data.imported} added, ${res.data.updated} updated.` +
          (res.data.skipped > 0 ? ` (${res.data.skipped} skipped)` : "")
        );
        setIsImportModalOpen(false);
        setImportFile(null);
        setParsedImportRows([]);
        router.refresh();
      } else {
        setImportError(res.error || "Failed to import employees.");
      }
    } catch (err: unknown) {
      setImportError(
        err instanceof Error ? err.message : "An unexpected error occurred during import."
      );
    } finally {
      setIsImporting(false);
    }
  };

  // Selected Designation in Onboard Form
  const selectedOnboardDesignation = designations.find(
    (d) => d.id === onboardForm.designationId
  );
  const onboardRoleLevel =
    (onboardForm.roleLevel as RoleLevel) ||
    selectedOnboardDesignation?.roleLevel ||
    RoleLevel.STAFF;

  // Selected Designation in Edit Form
  const selectedEditDesignation = designations.find(
    (d) => d.id === editForm.designationId
  );
  const editRoleLevel =
    (editForm.roleLevel as RoleLevel) ||
    (editingEmployee ? getEffectiveRoleLevel(editingEmployee) : RoleLevel.STAFF);
  const isEditingSuperAdmin = Boolean(
    editingEmployee &&
      (editingEmployee.isPrimarySuperAdmin ||
        getEffectiveRoleLevel(editingEmployee) === RoleLevel.SUPER_ADMIN)
  );

  // Canonical Operation Department & Operation Executive lookups from live DB props (no hardcoded IDs)
  const operationDepartment = React.useMemo(
    () =>
      departments.find(
        (d) =>
          d.code.toUpperCase().replace(/\s+/g, "") === "RAO-C" ||
          d.name.toLowerCase().trim() === "operation department"
      ) ||
      departments.find((d) => d.name.toLowerCase().includes("operation")) ||
      null,
    [departments]
  );

  const operationExecutiveDesignation = React.useMemo(
    () =>
      designations.find(
        (d) => d.title.toLowerCase().trim() === "operation executive"
      ) ||
      designations.find(
        (d) =>
          d.title.toLowerCase().includes("operation") &&
          d.title.toLowerCase().includes("executive")
      ) ||
      null,
    [designations]
  );

  const operationExecutiveAppRole = React.useMemo(
    () =>
      appRoles.find(
        (r) => r.name.toLowerCase().trim() === "operation executive"
      ) ||
      appRoles.find(
        (r) =>
          r.name.toLowerCase().includes("operation") &&
          r.name.toLowerCase().includes("executive")
      ) ||
      null,
    [appRoles]
  );

  // All active/deployed branches from database (including standalone branches with clusterId: null)
  const allBranches = React.useMemo(() => {
    if (branches.length > 0) {
      return branches
        .filter((b) => !b.isHeadOffice)
        .map((b) => ({
          id: b.id,
          name: b.name,
          code: b.code,
          clusterName: b.cluster?.name || "Direct / Standalone",
        }));
    }
    return clusters.flatMap((c) =>
      c.branches.map((b) => ({ ...b, clusterName: c.name }))
    );
  }, [branches, clusters]);

  // Predefined department options mapped to existing department records from database
  const departmentSelectOptions =
    departments.length > 0
      ? departments.map((d) => ({ label: `${d.name} (${d.code})`, value: d.id }))
      : PREDEFINED_DEPARTMENTS.map((deptConfig) => {
        const matchedDept = departments.find(
          (d) =>
            d.code.toUpperCase() === deptConfig.code ||
            deptConfig.nameMatcher.test(d.name)
        );
        return {
          label: deptConfig.label,
          value: matchedDept ? matchedDept.id : deptConfig.code,
        };
      });

  // Computed Gross Salary for Compensation section
  const calculatedGrossSalary = React.useMemo(() => {
    const base = parseFloat(onboardForm.basePay.replace(/[^0-9.]/g, "")) || 0;
    const allow = parseFloat(onboardForm.allowance.replace(/[^0-9.]/g, "")) || 0;
    const total = base + allow;
    return total > 0 ? `₹${total.toLocaleString("en-IN")}` : "₹0";
  }, [onboardForm.basePay, onboardForm.allowance]);

  // Name change auto-suggests bank account holder
  const handleNameChange = (val: string) => {
    setOnboardForm((prev) => {
      const updated = { ...prev, name: val };
      if (!prev.bankAccountHolder || prev.bankAccountHolder === prev.name) {
        updated.bankAccountHolder = val;
      }
      return updated;
    });
    if (onboardErrors.name) {
      setOnboardErrors((prev) => {
        const copy = { ...prev };
        delete copy.name;
        return copy;
      });
    }
  };

  // Profile Picture Upload Handler (Max 5 MB validation)
  const MAX_PROFILE_PHOTO_SIZE = 5 * 1024 * 1024; // 5 MB

  const handleProfilePicUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_PROFILE_PHOTO_SIZE) {
      const errorMessage =
        "Profile photo size must not exceed 5 MB. Please select an image smaller than 5 MB.";
      toast.error(errorMessage);
      setOnboardErrors((prev) => ({
        ...prev,
        profilePicUrl: errorMessage,
      }));
      // Clear the invalid file selection so employee can choose another image
      e.target.value = "";
      return;
    }

    // Clear any profile photo error
    setOnboardErrors((prev) => {
      const copy = { ...prev };
      delete copy.profilePicUrl;
      return copy;
    });

    const reader = new FileReader();
    reader.onloadend = () => {
      setOnboardForm((prev) => ({
        ...prev,
        profilePicUrl: reader.result as string,
      }));
    };
    reader.readAsDataURL(file);
  };

  // Document Upload Handler
  const handleDocUpload = (
    key:
      | "docResumeName"
      | "docGovtIdName"
      | "docEducationName"
      | "docExperienceName",
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      setOnboardForm((prev) => ({
        ...prev,
        [key]: file.name,
      }));
    }
  };

  // Open Onboard Slide-over
  const handleOpenOnboard = () => {
    const defaultDept = departments[0]?.id || "";
    const deptObj = departments.find((d) => d.id === defaultDept);
    const desList = getDepartmentDesignations(deptObj?.id, deptObj?.code || deptObj?.name || "", designations);
    const defaultDes = desList.primary[0]?.id || designations[0]?.id || "";
    const defaultDesObj = designations.find((d) => d.id === defaultDes);
    const suggestedRole = getRoleForDesignation(defaultDesObj?.title || "", appRoles);

    setOnboardForm({
      name: "",
      employeeId: nextSuggestedEmpId,
      email: "",
      phone: "",
      password: "Password123!",
      departmentId: defaultDept,
      designationId: defaultDes,
      roleLevel: "",
      appRoleId: suggestedRole,
      workLocation: "HEAD_OFFICE",
      branchId: "",
      clusterId: clusters[0]?.id || "",
      productId: "",
      status: UserStatus.ACTIVE,

      dob: "",
      pob: "",
      gender: "Male",
      nationality: "Indian",
      governmentIdType: "Aadhaar Card",
      governmentIdNumber: "",
      profilePicUrl: "",

      currentAddress: "",
      permanentAddress: "",
      sameAsCurrentAddress: false,
      personalEmail: "",
      personalPhone: "",
      emergencyContactName: "",
      emergencyContactPhone: "",
      emergencyRelationship: "Parent",

      jobTitle: "",
      reportingManager: "",

      basePay: "",
      allowance: "",
      bankName: "HDFC Bank",
      bankAccountNumber: "",
      bankIfsc: "",
      bankAccountHolder: "",
      bankBranch: "",

      educationDegree: "Bachelor's Degree",
      educationInstitution: "",
      educationYear: "",
      educationGrade: "",
      pastCompany: "",
      pastDesignation: "",
      pastExperienceYears: "",
      docResumeName: "",
      docGovtIdName: "",
      docEducationName: "",
      docExperienceName: "",
    });
    setUseDefaultPassword(true);
    setOnboardStep(1);
    setOnboardErrors({});
    setIsOnboardOpen(true);
  };

  // Open Edit / Transfer Modal
  const handleOpenEdit = (emp: EmployeeItem) => {
    setEditingEmployee(emp);
    setEditProfileTab("personal");
    const empLocation: "HEAD_OFFICE" | "ADMIN_OFFICE" | "BRANCH" =
      emp.workLocation === "ADMIN_OFFICE"
        ? "ADMIN_OFFICE"
        : emp.branchId
          ? "BRANCH"
          : emp.workLocation || "HEAD_OFFICE";
    const isRestrictedLocation =
      empLocation === "ADMIN_OFFICE" || empLocation === "BRANCH";

    setEditForm({
      name: emp.name,
      email: emp.email,
      phone: emp.phone || "",
      departmentId: isRestrictedLocation
        ? operationDepartment?.id || emp.departmentId || emp.department?.id || ""
        : emp.departmentId || emp.department?.id || "",
      designationId: isRestrictedLocation
        ? operationExecutiveDesignation?.id || emp.designationId
        : emp.designationId,
      roleLevel: normalizeEmployeeRoleSelection(getEffectiveRoleLevel(emp)),
      appRoleId: isRestrictedLocation
        ? operationExecutiveAppRole?.id || emp.appRoleId || emp.appRole?.id || ""
        : emp.appRoleId || emp.appRole?.id || "",
      workLocation: empLocation,
      branchId: empLocation === "BRANCH" ? emp.branchId || "" : "",
      clusterId: emp.managedCluster?.id || emp.branch?.clusterId || clusters[0]?.id || "",
      productId: "",
      status: emp.status,
    });
    setEditErrors({});
    setIsEditModalOpen(true);
  };

  // Stage Validation Functions across all 5 Onboarding stages
  const validateStage1 = (form: typeof onboardForm, errors: Record<string, string>) => {
    const errs: Record<string, string> = {};
    if (!form.name || form.name.trim().length < 2) {
      errs.name = "Full name must be at least 2 characters";
    }
    if (form.governmentIdType === "Aadhaar Card") {
      if (!form.governmentIdNumber || !/^\d{12}$/.test(form.governmentIdNumber)) {
        errs.governmentIdNumber = "Aadhaar number must contain exactly 12 digits.";
      }
    } else if (!form.governmentIdNumber || form.governmentIdNumber.trim().length === 0) {
      errs.governmentIdNumber = "Government ID number is required";
    }
    if (errors.profilePicUrl) {
      errs.profilePicUrl = errors.profilePicUrl;
    }
    return errs;
  };

  const validateStage2 = (form: typeof onboardForm) => {
    const errs: Record<string, string> = {};

    // Corporate / Portal Email (Optional, validate format if provided)
    if (form.email && form.email.trim().length > 0) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
        errs.email = "Please enter a valid corporate email address";
      }
    }

    // Personal Email Address (Mandatory)
    if (!form.personalEmail || form.personalEmail.trim().length === 0) {
      errs.personalEmail = "Personal email address is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.personalEmail.trim())) {
      errs.personalEmail = "Please enter a valid personal email address";
    }

    // Personal Mobile Phone (Mandatory, 10-digit Indian mobile starting with 6, 7, 8, or 9)
    if (!form.personalPhone || form.personalPhone.trim().length === 0) {
      errs.personalPhone = "Personal mobile phone is required";
    } else {
      const cleanedPersonal = form.personalPhone.replace(/\D/g, "");
      if (!/^[6-9]/.test(cleanedPersonal)) {
        errs.personalPhone = "Mobile number must begin with 6, 7, 8, or 9";
      } else if (cleanedPersonal.length !== 10) {
        errs.personalPhone = "Mobile number must be exactly 10 digits";
      }
    }

    // Official Phone Number (Optional, validate 10-digit Indian mobile if provided)
    if (form.phone && form.phone.trim().length > 0) {
      const cleanedOfficial = form.phone.replace(/\D/g, "");
      if (!/^[6-9]/.test(cleanedOfficial)) {
        errs.phone = "Official phone number must begin with 6, 7, 8, or 9";
      } else if (cleanedOfficial.length !== 10) {
        errs.phone = "Official phone number must be exactly 10 digits";
      }
    }

    return errs;
  };

  const validateStage3 = (form: typeof onboardForm) => {
    const errs: Record<string, string> = {};
    if (!form.departmentId || form.departmentId.trim() === "") {
      errs.departmentId = "Corporate Department is required";
    }
    if (!form.designationId || form.designationId.trim() === "") {
      errs.designationId = "Official Designation is required";
    }
    if (!form.roleLevel || form.roleLevel.trim() === "") {
      errs.roleLevel = "Role selection is required";
    }
    if (!form.employeeId || form.employeeId.trim().length < 2) {
      errs.employeeId = "Employee ID must be at least 2 characters";
    }
    if (form.workLocation === "BRANCH" || form.workLocation === "ADMIN_OFFICE") {
      if (!form.branchId || form.branchId.trim() === "") {
        errs.branchId =
          form.workLocation === "ADMIN_OFFICE"
            ? "Assigned Branch is required for Admin Office"
            : "Branch assignment is required for branch personnel";
      }
      if (
        form.workLocation === "BRANCH" &&
        onboardRoleLevel === RoleLevel.CLUSTER_MANAGER &&
        (!form.clusterId || form.clusterId.trim() === "")
      ) {
        errs.clusterId = "Cluster assignment is required for cluster managers";
      }
    }
    return errs;
  };

  const validateStage4 = (form: typeof onboardForm) => {
    const errs: Record<string, string> = {};
    if (!form.basePay || form.basePay.trim().length === 0) {
      errs.basePay = "Base pay is required";
    }
    if (!form.bankAccountNumber || form.bankAccountNumber.trim().length === 0) {
      errs.bankAccountNumber = "Bank account number is required";
    }
    if (!form.bankIfsc || form.bankIfsc.trim().length === 0) {
      errs.bankIfsc = "Bank IFSC code is required";
    }
    return errs;
  };

  const validateStage5 = (form: typeof onboardForm) => {
    const errs: Record<string, string> = {};
    if (!form.educationDegree || form.educationDegree.trim().length === 0) {
      errs.educationDegree = "Highest qualification / degree is required";
    }
    if (!form.educationInstitution || form.educationInstitution.trim().length === 0) {
      errs.educationInstitution = "Institution / University is required";
    }
    return errs;
  };

  // Completion states for each stage
  const isStage1Valid = Object.keys(validateStage1(onboardForm, onboardErrors)).length === 0;
  const isStage2Valid = Object.keys(validateStage2(onboardForm)).length === 0;
  const isStage3Valid = Object.keys(validateStage3(onboardForm)).length === 0;
  const isStage4Valid = Object.keys(validateStage4(onboardForm)).length === 0;
  const isStage5Valid = Object.keys(validateStage5(onboardForm)).length === 0;

  const areAllFiveStagesComplete =
    isStage1Valid && isStage2Valid && isStage3Valid && isStage4Valid && isStage5Valid;

  // Next Button handler: validates current stage before advancing
  const handleNextStep = () => {
    let currentErrors: Record<string, string> = {};
    if (onboardStep === 1) currentErrors = validateStage1(onboardForm, onboardErrors);
    else if (onboardStep === 2) currentErrors = validateStage2(onboardForm);
    else if (onboardStep === 3) currentErrors = validateStage3(onboardForm);
    else if (onboardStep === 4) currentErrors = validateStage4(onboardForm);
    else if (onboardStep === 5) currentErrors = validateStage5(onboardForm);

    if (Object.keys(currentErrors).length > 0) {
      setOnboardErrors((prev) => ({ ...prev, ...currentErrors }));
      return;
    }

    // Clear resolved errors for the current step
    setOnboardErrors((prev) => {
      const next = { ...prev };
      if (onboardStep === 1) {
        delete next.name;
        delete next.governmentIdNumber;
      } else if (onboardStep === 2) {
        delete next.email;
        delete next.personalEmail;
        delete next.phone;
        delete next.personalPhone;
      } else if (onboardStep === 3) {
        delete next.employeeId;
        delete next.departmentId;
        delete next.designationId;
        delete next.roleLevel;
        delete next.branchId;
        delete next.clusterId;
      } else if (onboardStep === 4) {
        delete next.basePay;
        delete next.bankAccountNumber;
        delete next.bankIfsc;
      } else if (onboardStep === 5) {
        delete next.educationDegree;
        delete next.educationInstitution;
      }
      return next;
    });

    setOnboardStep((prev) => Math.min(prev + 1, 5));
  };

  // Back Button handler: navigates backwards while preserving all data
  const handleBackStep = () => {
    setOnboardStep((prev) => Math.max(prev - 1, 1));
  };

  // Submit Onboard: Only executes when all 5 stages are fully completed and valid
  const handleOnboardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isPending) return; // Prevent duplicate submissions

    const s1 = validateStage1(onboardForm, onboardErrors);
    const s2 = validateStage2(onboardForm);
    const s3 = validateStage3(onboardForm);
    const s4 = validateStage4(onboardForm);
    const s5 = validateStage5(onboardForm);

    const allErrors = { ...s1, ...s2, ...s3, ...s4, ...s5 };

    if (Object.keys(allErrors).length > 0) {
      setOnboardErrors(allErrors);
      // Navigate to earliest incomplete/invalid stage
      if (Object.keys(s1).length > 0) setOnboardStep(1);
      else if (Object.keys(s2).length > 0) setOnboardStep(2);
      else if (Object.keys(s3).length > 0) setOnboardStep(3);
      else if (Object.keys(s4).length > 0) setOnboardStep(4);
      else if (Object.keys(s5).length > 0) setOnboardStep(5);
      return;
    }

    setOnboardErrors({});
    setServerFeedback(null);

    startTransition(async () => {
      const payload = {
        ...onboardForm,
        branchId: onboardForm.workLocation === "HEAD_OFFICE" ? null : onboardForm.branchId || null,
        departmentId: onboardForm.departmentId || null,
        productId: onboardForm.workLocation === "HEAD_OFFICE" ? null : onboardForm.productId || null,
        password: useDefaultPassword ? "Password123!" : onboardForm.password,
      };

      const res = await createEmployeeAction(payload);
      if (res.success) {
        setIsOnboardOpen(false);
        setServerFeedback({
          type: "success",
          text: `Employee ${onboardForm.name} (${onboardForm.employeeId}) successfully onboarded.`,
        });
        router.refresh();
      } else {
        if (res.fieldErrors) {
          setOnboardErrors(res.fieldErrors);
          if (
            res.fieldErrors.name ||
            res.fieldErrors.governmentIdNumber ||
            res.fieldErrors.profilePicUrl
          ) {
            setOnboardStep(1);
          } else if (
            res.fieldErrors.email ||
            res.fieldErrors.personalEmail ||
            res.fieldErrors.phone ||
            res.fieldErrors.personalPhone
          ) {
            setOnboardStep(2);
          } else if (
            res.fieldErrors.employeeId ||
            res.fieldErrors.departmentId ||
            res.fieldErrors.designationId ||
            res.fieldErrors.roleLevel ||
            res.fieldErrors.branchId ||
            res.fieldErrors.clusterId
          ) {
            setOnboardStep(3);
          } else if (
            res.fieldErrors.basePay ||
            res.fieldErrors.bankAccountNumber ||
            res.fieldErrors.bankIfsc
          ) {
            setOnboardStep(4);
          } else if (
            res.fieldErrors.educationDegree ||
            res.fieldErrors.educationInstitution
          ) {
            setOnboardStep(5);
          }
        }
        if (res.error) setServerFeedback({ type: "error", text: res.error });
      }
    });
  };

  // Submit Edit / Transfer
  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmployee) return;

    if (isEditingSuperAdmin) {
      setServerFeedback({
        type: "error",
        text: "Super Admin accounts are protected and cannot be modified or downgraded.",
      });
      return;
    }

    const validationErrs: Record<string, string> = {};
    if (!editForm.roleLevel || editForm.roleLevel.trim() === "") {
      validationErrs.roleLevel = "Role selection is required";
    }
    if (
      editForm.workLocation === "BRANCH" &&
      (!editForm.branchId || editForm.branchId.trim() === "")
    ) {
      validationErrs.branchId = "Assigned Branch is required";
    }
    if (
      (editForm.workLocation === "ADMIN_OFFICE" || editForm.workLocation === "BRANCH") &&
      (!editForm.departmentId || editForm.departmentId.trim() === "")
    ) {
      validationErrs.departmentId = "Corporate Department is required";
    }
    if (
      (editForm.workLocation === "ADMIN_OFFICE" || editForm.workLocation === "BRANCH") &&
      (!editForm.designationId || editForm.designationId.trim() === "")
    ) {
      validationErrs.designationId = "Official Designation is required";
    }
    if (Object.keys(validationErrs).length > 0) {
      setEditErrors(validationErrs);
      setEditProfileTab("employment");
      return;
    }

    setEditErrors({});
    setServerFeedback(null);

    startTransition(async () => {
      const payload = {
        id: editingEmployee.id,
        ...editForm,
        branchId: editForm.workLocation === "BRANCH" ? editForm.branchId || null : null,
        departmentId: editForm.departmentId || null,
        productId: null,
      };

      const res = await updateEmployeeAction(payload);
      if (res.success) {
        setIsEditModalOpen(false);
        setServerFeedback({
          type: "success",
          text: `Employee record for ${editForm.name} updated successfully.`,
        });
        router.refresh();
      } else {
        if (res.fieldErrors) setEditErrors(res.fieldErrors);
        if (res.error) setServerFeedback({ type: "error", text: res.error });
      }
    });
  };

  // Quick Toggle Status
  const handleToggleStatus = (emp: EmployeeItem) => {
    if (!canManageEmployees) return;
    const newStatus =
      emp.status === UserStatus.ACTIVE ? UserStatus.INACTIVE : UserStatus.ACTIVE;

    startTransition(async () => {
      const res = await toggleEmployeeStatusAction(emp.id, newStatus);
      if (res.success) {
        setServerFeedback({
          type: "success",
          text: `Status for ${emp.name} set to ${newStatus}.`,
        });
        router.refresh();
      } else {
        setServerFeedback({
          type: "error",
          text: res.error || "Failed to update status",
        });
      }
    });
  };

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-neutral-200 gap-3">
        <div>
          <h1 className="text-base font-bold text-neutral-900 font-sans tracking-tight">
            Enterprise Employee Directory
          </h1>
          <p className="text-xs text-neutral-500 font-mono mt-0.5">
            Personnel registry, role tiers, branch assignments & lines of business
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setImportError(null);
              setImportFile(null);
              setParsedImportRows([]);
              setIsImportModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-semibold shadow-xs transition-colors"
          >
            <Upload className="w-3.5 h-3.5 text-neutral-500" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-semibold shadow-xs transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-neutral-500" />
            Export CSV
          </button>
          {canManageEmployees && (
            <button
              type="button"
              onClick={handleOpenOnboard}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#006837] text-white hover:bg-[#004D29] text-xs font-semibold shadow-xs transition-colors focus:ring-2 focus:ring-[#FFD200]"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Onboard Employee
            </button>
          )}
        </div>
      </div>

      {/* Server Alert Feedback */}
      {serverFeedback && (
        <div
          className={`px-3 py-2 rounded-md text-xs font-mono flex items-center justify-between border ${serverFeedback.type === "success"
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

      {/* MULTI-FILTER TOOLBAR */}
      <div className="bg-white p-2.5 rounded-md border border-neutral-200 space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
          {/* Search Input */}
          <div className="relative md:col-span-1">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Emp ID, name, email..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900 placeholder:text-neutral-400"
            />
          </div>

          {/* Department Filter */}
          <div>
            <ResponsiveSelect
              label="Department Filter"
              value={departmentFilter}
              onChange={(e) => updateParams({ department: e.target.value })}
              className="w-full px-2.5 py-1.5 text-xs rounded border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-800"
            >
              <option value="ALL">All Departments ({availableDepartmentsForFilter.length})</option>
              {availableDepartmentsForFilter.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </ResponsiveSelect>
          </div>

          {/* Branch Filter (Dynamic) */}
          <div>
            <ResponsiveSelect
              label="Branch Filter"
              value={branchFilter}
              onChange={(e) => updateParams({ branch: e.target.value })}
              className="w-full px-2.5 py-1.5 text-xs rounded border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-800"
            >
              <option value="ALL">All Branches ({availableBranchesForFilter.length})</option>
              {availableBranchesForFilter.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} - {b.name}
                </option>
              ))}
            </ResponsiveSelect>
          </div>

          {/* Status Filter */}
          <div>
            <ResponsiveSelect
              label="Status Filter"
              value={statusFilter}
              onChange={(e) => updateParams({ status: e.target.value })}
              className="w-full px-2.5 py-1.5 text-xs rounded border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-800"
            >
              <option value="ALL">All Statuses</option>
              <option value={UserStatus.ACTIVE}>Active</option>
              <option value={UserStatus.ON_LEAVE}>On Leave</option>
              <option value={UserStatus.INACTIVE}>Inactive</option>
            </ResponsiveSelect>
          </div>
        </div>

    <div className="flex items-center justify-between text-xs font-mono text-neutral-500 pt-1 border-t border-neutral-100">
      <span>
        Matching Records: <strong className="text-neutral-900">{filteredEmployees.length}</strong> of {employees.length} personnel
      </span>
      {(departmentFilter !== "ALL" ||
        branchFilter !== "ALL" ||
        statusFilter !== "ALL" ||
        searchQuery.trim() !== "") && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              router.push("/admin/employees");
            }}
            className="text-neutral-700 hover:text-neutral-900 font-semibold underline text-[11px]"
          >
            Reset Filters
          </button>
        )}
    </div>
      </div >

    {/* HIGH DENSITY EMPLOYEE TABLE */ }
    < div className = "bg-white border border-[#E5E7EB] rounded-xl overflow-hidden shadow-xs" >
        <div className="overflow-x-auto">
          <table className="w-full min-w-230 text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-gray-100 text-[11px] font-mono font-medium text-gray-700 uppercase tracking-wider h-9">
                <th className="px-4 py-2 font-medium">Emp ID</th>
                <th className="px-4 py-2 font-medium">Name & Contact</th>
                <th className="px-4 py-2 font-medium">Designation</th>
                <th className="px-4 py-2 font-medium">Role Level</th>
                <th className="px-4 py-2 font-medium">Branch</th>
                <th className="px-4 py-2 font-medium">Cluster</th>
                <th className="px-4 py-2 font-medium">Product</th>
                <th className="px-4 py-2 font-medium">Status</th>
                {canManageEmployees && (
                  <th className="px-4 py-2 font-medium text-right">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-xs">
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManageEmployees ? 9 : 8}
                    className="px-4 py-10 text-center text-xs text-[#6B7280] font-mono"
                  >
                    No employee records match the specified filters.
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => (
                  <tr
                    key={emp.id}
                    className="hover:bg-[#E8F4ED]/20 transition-colors h-9"
                  >
                    <td className="px-4 py-1.5 font-mono font-bold text-[#111827]">
                      {emp.employeeId}
                    </td>
                    <td className="px-4 py-1.5">
                      <div className="font-semibold text-[#111827] leading-tight">
                        {emp.name}
                      </div>
                      <div className="text-[10px] text-[#6B7280] font-mono leading-none mt-0.5">
                        {emp.email}
                      </div>
                    </td>
                    <td className="px-4 py-1.5 font-medium text-neutral-800">
                      {emp.designation.title}
                    </td>
                    <td className="px-4 py-1.5">
                      {(() => {
                        const empRoleLevel = getEffectiveRoleLevel(emp);
                        return (
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border font-mono ${
                              roleBadgeColors[empRoleLevel]
                            }`}
                          >
                            {formatRoleLevelLabel(empRoleLevel)}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="px-4 py-1.5 text-neutral-700">
                      {emp.branch ? (
                        <div className="flex items-center gap-1">
                          <span className="font-mono font-medium text-neutral-900">
                            {emp.branch.code}
                          </span>
                          <span className="text-neutral-400">&bull;</span>
                          <span className="truncate max-w-32.5">{emp.branch.name}</span>
                        </div>
                      ) : (
                        <span className="text-neutral-400 font-mono text-[11px]">&mdash; HQ &mdash;</span>
                      )}
                    </td>
                    <td className="px-4 py-1.5 text-neutral-600 font-medium">
                      {emp.branch?.cluster?.name ||
                        emp.managedCluster?.name || (
                          <span className="text-neutral-400 font-mono text-[11px]">HQ Root</span>
                        )}
                    </td>
                    <td className="px-4 py-1.5">
                      {emp.product ? (
                        <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border bg-neutral-100 text-neutral-800 border-neutral-200">
                          {emp.product.name}
                        </span>
                      ) : (
                        <span className="text-neutral-400 font-mono text-[11px]">&mdash;</span>
                      )}
                    </td>
                    <td className="px-4 py-1.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border font-mono ${
                          statusBadgeStyles[emp.status]
                        }`}
                      >
                        {emp.status}
                      </span>
                    </td>
                    {canManageEmployees && (
                      <td className="px-4 py-1.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(emp)}
                            title={`Toggle status to ${
                              emp.status === UserStatus.ACTIVE ? "INACTIVE" : "ACTIVE"
                            }`}
                            className="p-1 rounded text-neutral-400 hover:text-neutral-800 hover:bg-neutral-100 transition-colors"
                          >
                            {emp.status === UserStatus.ACTIVE ? (
                              <ToggleRight className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <ToggleLeft className="w-4 h-4 text-neutral-400" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(emp)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-700 hover:text-neutral-900 px-2 py-0.5 rounded hover:bg-neutral-100 border border-neutral-200 transition-colors"
                          >
                            <ArrowRightLeft className="w-3 h-3 text-neutral-500" />
                            Edit Profile
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2 border-t border-neutral-200 bg-neutral-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] font-mono text-neutral-500">
          <span>Enterprise staff registry &bull; Transfers preserve historical logs</span>
          <span>Role-scoped directory view</span>
        </div>
      </div >

    {/* MODAL: BULK IMPORT EMPLOYEES */ }
    < Modal
  isOpen = { isImportModalOpen }
  onClose = {() => {
    if (!isImporting) {
      setIsImportModalOpen(false);
      setImportFile(null);
      setParsedImportRows([]);
      setImportError(null);
    }
  }
}
title = "Import Employees from CSV"
description = "Bulk import employee directory and complete 5-stage onboarding records from CSV"
maxWidth = "max-w-4xl"
  >
  <div className="space-y-4">
    {/* Download Sample Template Bar */}
    <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-neutral-50 rounded-lg border border-neutral-200 gap-2">
      <div>
        <p className="text-xs font-semibold text-neutral-800">Complete 5-Stage Onboarding Template</p>
        <p className="text-[11px] text-neutral-500">
          Includes Personal, Contact/Emergency, Employment/Job, Compensation/Banking, and Qualification fields.
        </p>
      </div>
      <button
        type="button"
        onClick={handleDownloadSampleCSV}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#006837] bg-emerald-50 hover:bg-emerald-100 rounded-md border border-emerald-200 transition-colors shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        Download Template (.csv)
      </button>
    </div>

    {/* File Picker */}
    <div>
      <label className="block text-xs font-medium text-neutral-700 mb-1">
        Select CSV File
      </label>
      <input
        type="file"
        accept=".csv"
        onChange={handleCSVFileChange}
        disabled={isImporting}
        className="block w-full text-xs text-neutral-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-[#006837] file:text-white hover:file:bg-[#004D29] border border-neutral-300 rounded-md p-1 cursor-pointer bg-white"
      />
      {importFile && (
        <p className="text-[11px] text-neutral-500 mt-1">
          Selected: {importFile.name} ({(importFile.size / 1024).toFixed(1)} KB)
        </p>
      )}
    </div>

    {/* Error notice */}
    {importError && (
      <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-md text-xs flex items-start gap-2">
        <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
        <span>{importError}</span>
      </div>
    )}

    {/* Preview Parsed Rows */}
    {parsedImportRows.length > 0 && (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-neutral-700">
            Preview ({parsedImportRows.length} record{parsedImportRows.length > 1 ? "s" : ""} detected)
          </span>
          <span className="text-[11px] text-emerald-600 font-medium">
            5 onboarding stages mapped & ready
          </span>
        </div>
        <div className="max-h-60 overflow-x-auto border border-neutral-200 rounded-md">
          <table className="w-full text-[11px] text-left border-collapse whitespace-nowrap">
            <thead className="bg-neutral-100 text-neutral-700 font-semibold sticky top-0">
              <tr>
                <th className="p-2 border-b">Emp ID</th>
                <th className="p-2 border-b">Full Name</th>
                <th className="p-2 border-b">Email</th>
                <th className="p-2 border-b">Phone</th>
                <th className="p-2 border-b">Password</th>
                <th className="p-2 border-b">Designation</th>
                <th className="p-2 border-b">Department</th>
                <th className="p-2 border-b">Branch</th>
                <th className="p-2 border-b">Gender / DOB</th>
                <th className="p-2 border-b">Govt ID</th>
                <th className="p-2 border-b">Base Pay</th>
                <th className="p-2 border-b">Bank</th>
                <th className="p-2 border-b">Qualification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {parsedImportRows.slice(0, 5).map((row, idx) => (
                <tr key={idx} className="hover:bg-neutral-50">
                  <td className="p-2 font-mono text-neutral-500">{row.employeeId || "(Auto)"}</td>
                  <td className="p-2 font-medium text-neutral-800">{row.name}</td>
                  <td className="p-2 text-neutral-600">{row.email || row.personalEmail}</td>
                  <td className="p-2 text-neutral-600">{row.phone || row.personalPhone || "—"}</td>
                  <td className="p-2 font-mono text-neutral-700 bg-neutral-50/70">{row.password || "Password123!"}</td>
                  <td className="p-2 text-neutral-600">{row.designation || "(Default)"}</td>
                  <td className="p-2 text-neutral-600">{row.department || "(Default)"}</td>
                  <td className="p-2 text-neutral-600">{row.branchCode || row.branchName || "HQ"}</td>
                  <td className="p-2 text-neutral-600">{row.gender || "Male"} {row.dob ? `(${row.dob})` : ""}</td>
                  <td className="p-2 text-neutral-600">{row.governmentIdNumber ? `${row.governmentIdType || "Aadhaar"}: ${row.governmentIdNumber}` : "—"}</td>
                  <td className="p-2 text-neutral-600">{row.basePay ? `₹${row.basePay}` : "—"}</td>
                  <td className="p-2 text-neutral-600">{row.bankName ? `${row.bankName}` : "—"}</td>
                  <td className="p-2 text-neutral-600">{row.educationDegree || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {parsedImportRows.length > 5 && (
          <p className="text-[11px] text-neutral-400 text-center">
            + {parsedImportRows.length - 5} more records will be imported with complete profile details
          </p>
        )}
      </div>
    )}

    {/* Action buttons */}
    <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
      <button
        type="button"
        disabled={isImporting}
        onClick={() => {
          setIsImportModalOpen(false);
          setImportFile(null);
          setParsedImportRows([]);
          setImportError(null);
        }}
        className="px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 rounded-md transition-colors"
      >
        Cancel
      </button>
      <button
        type="button"
        disabled={isImporting || parsedImportRows.length === 0}
        onClick={handleExecuteImport}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#006837] text-white hover:bg-[#004D29] text-xs font-semibold shadow-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isImporting ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Importing Employees...
          </>
        ) : (
          <>
            <Upload className="w-3.5 h-3.5" />
            Import {parsedImportRows.length > 0 ? `${parsedImportRows.length} ` : ""}Employees
          </>
        )}
      </button>
    </div>
  </div>
      </Modal >

  {/* MODAL: ONBOARD EMPLOYEE */ }
  < Modal
isOpen = { isOnboardOpen }
onClose = {() => setIsOnboardOpen(false)}
title = "Onboard Enterprise Personnel"
description = "Complete employee onboarding across personal, contact, employment hierarchy, payroll, and background details"
maxWidth = "max-w-3xl"
  >
  <form onSubmit={handleOnboardSubmit} className="space-y-4">
    {/* STEP TABS NAVIGATION */}
    <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-lg mb-2 overflow-x-auto">
      {[
        { id: 1, label: "i) Personal", icon: User, isComplete: isStage1Valid },
        { id: 2, label: "ii) Contact & Emergency", icon: Phone, isComplete: isStage2Valid },
        { id: 3, label: "iii) Employment & Job", icon: Briefcase, isComplete: isStage3Valid },
        { id: 4, label: "iv) Compensation & Payroll", icon: DollarSign, isComplete: isStage4Valid },
        { id: 5, label: "v) Qualification & BG", icon: GraduationCap, isComplete: isStage5Valid },
      ].map((tab) => {
        const Icon = tab.icon;
        const isActive = onboardStep === tab.id;
        const hasError =
          (tab.id === 1 && (onboardErrors.name || onboardErrors.governmentIdNumber || onboardErrors.profilePicUrl)) ||
          (tab.id === 2 && (onboardErrors.email || onboardErrors.personalEmail || onboardErrors.phone || onboardErrors.personalPhone)) ||
          (tab.id === 3 &&
            (onboardErrors.employeeId ||
              onboardErrors.departmentId ||
              onboardErrors.designationId ||
              onboardErrors.branchId ||
              onboardErrors.clusterId)) ||
          (tab.id === 4 && (onboardErrors.basePay || onboardErrors.bankAccountNumber || onboardErrors.bankIfsc)) ||
          (tab.id === 5 && (onboardErrors.educationDegree || onboardErrors.educationInstitution));

        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => setOnboardStep(tab.id)}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-all ${isActive
                ? "bg-white text-neutral-900 shadow-xs font-semibold"
                : "text-neutral-600 hover:text-neutral-900 hover:bg-neutral-200/50"
              }`}
          >
            <Icon
              className={`w-3.5 h-3.5 ${isActive ? "text-neutral-900" : "text-neutral-500"
                }`}
            />
            <span>{tab.label}</span>
            {hasError ? (
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" title="Contains errors" />
            ) : tab.isComplete ? (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" title="Section complete" />
            ) : null}
          </button>
        );
      })}
    </div>

    {/* TAB 1: PERSONAL DETAILS */}
    {onboardStep === 1 && (
      <div className="space-y-4">
        <div className="flex items-center justify-between pb-1.5 border-b border-neutral-200">
          <div>
            <h4 className="text-xs font-bold text-neutral-900 uppercase tracking-tight">
              1. Personal Credentials & Identity
            </h4>
            <p className="text-[11px] text-neutral-500">
              Candidate demographic details, legal credentials, and profile image
            </p>
          </div>
          <span className="text-[11px] font-mono text-neutral-400">Step 1 of 5</span>
        </div>

        {/* Profile Photo Uploader */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-3 bg-neutral-50/70 border border-neutral-200 rounded-lg">
          <div className="relative w-16 h-16 rounded-full overflow-hidden border-2 border-neutral-200 bg-neutral-100 flex items-center justify-center shrink-0">
            {onboardForm.profilePicUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={onboardForm.profilePicUrl}
                alt="Profile preview"
                className="w-full h-full object-cover"
              />
            ) : (
              <User className="w-7 h-7 text-neutral-400" />
            )}
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-white border border-neutral-200 hover:bg-neutral-50 text-neutral-800 rounded-md cursor-pointer transition-colors shadow-2xs">
                <Camera className="w-3.5 h-3.5 text-neutral-500" />
                Upload Profile Photo
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleProfilePicUpload}
                  className="hidden"
                />
              </label>
              {onboardForm.profilePicUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setOnboardForm((prev) => ({ ...prev, profilePicUrl: "" }));
                    setOnboardErrors((prev) => {
                      const copy = { ...prev };
                      delete copy.profilePicUrl;
                      return copy;
                    });
                  }}
                  className="text-xs text-red-600 hover:underline px-2 py-1"
                >
                  Remove
                </button>
              )}
            </div>
            <p className="text-[10px] text-neutral-500 mt-1 font-mono">
              JPG, PNG, WebP up to 5MB. Rendered across employee badge & directory.
            </p>
            {onboardErrors.profilePicUrl && (
              <p className="text-[11px] text-red-600 font-medium mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                {onboardErrors.profilePicUrl}
              </p>
            )}
          </div>
        </div>

        {/* Full Name & Gender */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Full Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={onboardForm.name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. Anand Kumar"
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              required
            />
            {onboardErrors.name && (
              <p className="text-[11px] text-red-600 mt-1">
                {onboardErrors.name}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Gender
            </label>
            <select
              value={onboardForm.gender}
              onChange={(e) =>
                setOnboardForm({ ...onboardForm, gender: e.target.value })
              }
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other / Non-Binary</option>
              <option value="Prefer not to say">Prefer not to say</option>
            </select>
          </div>
        </div>

        {/* DOB & POB */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Date of Birth (DOB)
            </label>
            <ResponsiveDateInput
              label="Date of Birth"
              value={onboardForm.dob}
              onChange={(e) =>
                setOnboardForm({ ...onboardForm, dob: e.target.value })
              }
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Place of Birth (POB)
            </label>
            <input
              type="text"
              value={onboardForm.pob}
              onChange={(e) =>
                setOnboardForm({ ...onboardForm, pob: e.target.value })
              }
              placeholder="e.g. Chennai, Tamil Nadu"
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
            />
          </div>
        </div>

        {/* Nationality */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Nationality
            </label>
            <input
              type="text"
              value={onboardForm.nationality}
              onChange={(e) =>
                setOnboardForm({ ...onboardForm, nationality: e.target.value })
              }
              placeholder="e.g. Indian"
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
            />
          </div>
        </div>

        {/* Government ID Section */}
        <div className="p-3 bg-neutral-50/70 border border-neutral-200 rounded-lg space-y-3">
          <span className="text-[11px] font-bold text-neutral-800 uppercase tracking-tight block">
            Government Identity Verification
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Government ID Type <span className="text-red-500">*</span>
              </label>
              <select
                value={onboardForm.governmentIdType}
                onChange={(e) => {
                  const newType = e.target.value;
                  const isNewAadhaar = newType === "Aadhaar Card";
                  const cleaned = isNewAadhaar
                    ? onboardForm.governmentIdNumber.replace(/\D/g, "").slice(0, 12)
                    : onboardForm.governmentIdNumber;

                  setOnboardForm((prev) => ({
                    ...prev,
                    governmentIdType: newType,
                    governmentIdNumber: cleaned,
                  }));

                  setOnboardErrors((prev) => {
                    const copy = { ...prev };
                    if (newType !== "Aadhaar Card") {
                      delete copy.governmentIdNumber;
                    } else if (cleaned.length > 0 && cleaned.length !== 12) {
                      copy.governmentIdNumber = "Aadhaar number must contain exactly 12 digits.";
                    } else if (cleaned.length === 12) {
                      delete copy.governmentIdNumber;
                    }
                    return copy;
                  });
                }}
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              >
                <option value="Aadhaar Card">Aadhaar Card (UIDAI)</option>
                <option value="PAN Card">Permanent Account Number (PAN)</option>
                <option value="Passport">Passport</option>
                <option value="Voter ID">Voter ID Card</option>
                <option value="Driving License">Driving License</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                {onboardForm.governmentIdType === "Aadhaar Card"
                  ? "Aadhaar Card Number"
                  : "Government ID Number"}{" "}
                <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                maxLength={onboardForm.governmentIdType === "Aadhaar Card" ? 12 : 30}
                value={onboardForm.governmentIdNumber}
                onKeyDown={(e) => {
                  if (onboardForm.governmentIdType === "Aadhaar Card") {
                    if (
                      e.key === "Backspace" ||
                      e.key === "Delete" ||
                      e.key === "Tab" ||
                      e.key === "ArrowLeft" ||
                      e.key === "ArrowRight" ||
                      (e.ctrlKey || e.metaKey)
                    ) {
                      return;
                    }
                    if (!/^\d$/.test(e.key)) {
                      e.preventDefault();
                    }
                  }
                }}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (onboardForm.governmentIdType === "Aadhaar Card") {
                    const digitsOnly = raw.replace(/\D/g, "").slice(0, 12);
                    setOnboardForm((prev) => ({
                      ...prev,
                      governmentIdNumber: digitsOnly,
                    }));
                    if (digitsOnly.length > 0 && digitsOnly.length < 12) {
                      setOnboardErrors((prev) => ({
                        ...prev,
                        governmentIdNumber: "Aadhaar number must contain exactly 12 digits.",
                      }));
                    } else if (digitsOnly.length === 12) {
                      setOnboardErrors((prev) => {
                        const copy = { ...prev };
                        delete copy.governmentIdNumber;
                        return copy;
                      });
                    }
                  } else {
                    const upper = raw.toUpperCase();
                    setOnboardForm((prev) => ({
                      ...prev,
                      governmentIdNumber: upper,
                    }));
                    if (upper.trim().length > 0) {
                      setOnboardErrors((prev) => {
                        const copy = { ...prev };
                        delete copy.governmentIdNumber;
                        return copy;
                      });
                    }
                  }
                }}
                placeholder={
                  onboardForm.governmentIdType === "Aadhaar Card"
                    ? "Enter 12-digit Aadhaar number"
                    : "e.g. ABCDE1234F"
                }
                className={`w-full px-3 py-2 text-xs font-mono border rounded-md transition-colors ${onboardErrors.governmentIdNumber
                    ? "border-red-500 bg-red-50/20 focus:outline-none focus:ring-1 focus:ring-red-400 focus:border-red-500 text-neutral-900"
                    : "border-neutral-200 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                  }`}
              />
              {onboardErrors.governmentIdNumber && (
                <p className="text-[11px] text-red-600 mt-1 font-medium">
                  {onboardErrors.governmentIdNumber}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    )}

    {/* TAB 2: CONTACT & EMERGENCY DETAILS */}
    {onboardStep === 2 && (
      <div className="space-y-4">
        <div className="flex items-center justify-between pb-1.5 border-b border-neutral-200">
          <div>
            <h4 className="text-xs font-bold text-neutral-900 uppercase tracking-tight">
              2. Contact & Emergency Details
            </h4>
            <p className="text-[11px] text-neutral-500">
              Residential addresses, communication channels, and emergency point of contact
            </p>
          </div>
          <span className="text-[11px] font-mono text-neutral-400">Step 2 of 5</span>
        </div>

        {/* Current Residential Address */}
        <div>
          <label className="block text-xs font-semibold text-neutral-700 mb-1">
            Current Residential Address
          </label>
          <textarea
            rows={2}
            value={onboardForm.currentAddress}
            onChange={(e) => {
              const val = e.target.value;
              setOnboardForm((prev) => ({
                ...prev,
                currentAddress: val,
                permanentAddress: prev.sameAsCurrentAddress
                  ? val
                  : prev.permanentAddress,
              }));
            }}
            placeholder="Flat/House No, Building/Apartment, Street name, City, State, PIN code"
            className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900 resize-none"
          />
        </div>

        {/* Permanent Address */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-semibold text-neutral-700">
              Permanent Address
            </label>
            <label className="flex items-center gap-1.5 text-xs text-neutral-600 cursor-pointer">
              <input
                type="checkbox"
                checked={onboardForm.sameAsCurrentAddress}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setOnboardForm((prev) => ({
                    ...prev,
                    sameAsCurrentAddress: checked,
                    permanentAddress: checked
                      ? prev.currentAddress
                      : prev.permanentAddress,
                  }));
                }}
                className="rounded border-neutral-300 text-neutral-900 focus:ring-0"
              />
              <span className="text-[11px]">Same as Current Residential Address</span>
            </label>
          </div>
          <textarea
            rows={2}
            value={onboardForm.permanentAddress}
            disabled={onboardForm.sameAsCurrentAddress}
            onChange={(e) =>
              setOnboardForm({
                ...onboardForm,
                permanentAddress: e.target.value,
              })
            }
            placeholder="Legal permanent residence if different from current address"
            className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900 resize-none disabled:bg-neutral-50 disabled:text-neutral-500"
          />
        </div>

        {/* Emails */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Corporate / Portal Email
            </label>
            <input
              type="email"
              value={onboardForm.email}
              onChange={(e) => {
                const val = e.target.value;
                setOnboardForm((prev) => ({ ...prev, email: val }));
                if (!val || val.trim().length === 0) {
                  setOnboardErrors((prev) => {
                    const copy = { ...prev };
                    delete copy.email;
                    return copy;
                  });
                } else if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim())) {
                  setOnboardErrors((prev) => {
                    const copy = { ...prev };
                    delete copy.email;
                    return copy;
                  });
                } else {
                  setOnboardErrors((prev) => ({
                    ...prev,
                    email: "Please enter a valid corporate email address",
                  }));
                }
              }}
              placeholder="e.g. anand@company.com"
              className={`w-full px-3 py-2 text-xs border rounded-md transition-colors ${onboardErrors.email
                  ? "border-red-500 bg-red-50/20 focus:outline-none focus:ring-1 focus:ring-red-400 focus:border-red-500 text-neutral-900"
                  : "border-neutral-200 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                }`}
            />
            <p className="text-[10px] text-neutral-400 font-mono mt-0.5">
              Credentials & auth email address (optional)
            </p>
            {onboardErrors.email && (
              <p className="text-[11px] text-red-600 mt-1">
                {onboardErrors.email}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Personal Email Address <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              value={onboardForm.personalEmail}
              onChange={(e) => {
                const val = e.target.value;
                setOnboardForm((prev) => ({
                  ...prev,
                  personalEmail: val,
                }));
                if (!val || val.trim().length === 0) {
                  setOnboardErrors((prev) => ({
                    ...prev,
                    personalEmail: "Personal email address is required",
                  }));
                } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim())) {
                  setOnboardErrors((prev) => ({
                    ...prev,
                    personalEmail: "Please enter a valid personal email address",
                  }));
                } else {
                  setOnboardErrors((prev) => {
                    const copy = { ...prev };
                    delete copy.personalEmail;
                    return copy;
                  });
                }
              }}
              placeholder="e.g. anand.personal@gmail.com"
              className={`w-full px-3 py-2 text-xs border rounded-md transition-colors ${onboardErrors.personalEmail
                  ? "border-red-500 bg-red-50/20 focus:outline-none focus:ring-1 focus:ring-red-400 focus:border-red-500 text-neutral-900"
                  : "border-neutral-200 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                }`}
              required
            />
            <p className="text-[10px] text-neutral-400 font-mono mt-0.5">
              Mandatory primary personal email
            </p>
            {onboardErrors.personalEmail && (
              <p className="text-[11px] text-red-600 mt-1">
                {onboardErrors.personalEmail}
              </p>
            )}
          </div>
        </div>

        {/* Phone Numbers */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Official Phone Number
            </label>
            <input
              type="tel"
              value={onboardForm.phone}
              maxLength={10}
              onChange={(e) => {
                let raw = e.target.value.replace(/\D/g, "");
                if (raw.length === 12 && raw.startsWith("91")) {
                  raw = raw.slice(2);
                }
                const cleaned = raw.slice(0, 10);
                setOnboardForm((prev) => ({ ...prev, phone: cleaned }));
                if (!cleaned) {
                  setOnboardErrors((prev) => {
                    const copy = { ...prev };
                    delete copy.phone;
                    return copy;
                  });
                } else if (!/^[6-9]/.test(cleaned)) {
                  setOnboardErrors((prev) => ({
                    ...prev,
                    phone: "Official phone number must begin with 6, 7, 8, or 9",
                  }));
                } else if (cleaned.length < 10) {
                  setOnboardErrors((prev) => ({
                    ...prev,
                    phone: "Official phone number must be exactly 10 digits",
                  }));
                } else {
                  setOnboardErrors((prev) => {
                    const copy = { ...prev };
                    delete copy.phone;
                    return copy;
                  });
                }
              }}
              placeholder="9876543210"
              className={`w-full px-3 py-2 text-xs font-mono border rounded-md transition-colors ${onboardErrors.phone
                  ? "border-red-500 bg-red-50/20 focus:outline-none focus:ring-1 focus:ring-red-400 text-neutral-900"
                  : "border-neutral-200 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                }`}
            />
            <p className="text-[10px] text-neutral-400 font-mono mt-0.5">
              Optional 10-digit Indian phone number
            </p>
            {onboardErrors.phone && (
              <p className="text-[11px] text-red-600 mt-1">
                {onboardErrors.phone}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Personal Mobile Phone <span className="text-red-500">*</span>
            </label>
            <input
              type="tel"
              value={onboardForm.personalPhone}
              maxLength={10}
              onChange={(e) => {
                let raw = e.target.value.replace(/\D/g, "");
                if (raw.length === 12 && raw.startsWith("91")) {
                  raw = raw.slice(2);
                }
                const cleaned = raw.slice(0, 10);
                setOnboardForm((prev) => ({
                  ...prev,
                  personalPhone: cleaned,
                }));
                if (!cleaned) {
                  setOnboardErrors((prev) => ({
                    ...prev,
                    personalPhone: "Personal mobile phone is required",
                  }));
                } else if (!/^[6-9]/.test(cleaned)) {
                  setOnboardErrors((prev) => ({
                    ...prev,
                    personalPhone: "Mobile number must begin with 6, 7, 8, or 9",
                  }));
                } else if (cleaned.length < 10) {
                  setOnboardErrors((prev) => ({
                    ...prev,
                    personalPhone: "Mobile number must be exactly 10 digits",
                  }));
                } else {
                  setOnboardErrors((prev) => {
                    const copy = { ...prev };
                    delete copy.personalPhone;
                    return copy;
                  });
                }
              }}
              placeholder="9876543210"
              className={`w-full px-3 py-2 text-xs font-mono border rounded-md transition-colors ${onboardErrors.personalPhone
                  ? "border-red-500 bg-red-50/20 focus:outline-none focus:ring-1 focus:ring-red-400 text-neutral-900"
                  : "border-neutral-200 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                }`}
              required
            />
            <p className="text-[10px] text-neutral-400 font-mono mt-0.5">
              Mandatory 10-digit Indian mobile number
            </p>
            {onboardErrors.personalPhone && (
              <p className="text-[11px] text-red-600 mt-1">
                {onboardErrors.personalPhone}
              </p>
            )}
          </div>
        </div>

        {/* Emergency Contact Card */}
        <div className="p-3 bg-neutral-50/70 border border-neutral-200 rounded-lg space-y-3">
          <span className="text-[11px] font-bold text-neutral-800 uppercase tracking-tight block">
            Emergency Contact Details
          </span>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Contact Person Name
              </label>
              <input
                type="text"
                value={onboardForm.emergencyContactName}
                onChange={(e) =>
                  setOnboardForm({
                    ...onboardForm,
                    emergencyContactName: e.target.value,
                  })
                }
                placeholder="e.g. Ramesh Kumar"
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Relationship
              </label>
              <select
                value={onboardForm.emergencyRelationship}
                onChange={(e) =>
                  setOnboardForm({
                    ...onboardForm,
                    emergencyRelationship: e.target.value,
                  })
                }
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              >
                <option value="Parent">Parent</option>
                <option value="Spouse">Spouse</option>
                <option value="Sibling">Sibling</option>
                <option value="Guardian">Guardian</option>
                <option value="Relative">Relative</option>
                <option value="Friend">Friend</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Emergency Phone No
              </label>
              <input
                type="tel"
                value={onboardForm.emergencyContactPhone}
                onChange={(e) =>
                  setOnboardForm({
                    ...onboardForm,
                    emergencyContactPhone: e.target.value,
                  })
                }
                placeholder="+91-9123456789"
                className="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              />
            </div>
          </div>
        </div>
      </div>
    )}

    {/* TAB 3: EMPLOYMENT & JOB DETAILS */}
    {onboardStep === 3 && (
      <div className="space-y-4">
        <div className="flex items-center justify-between pb-1.5 border-b border-neutral-200">
          <div>
            <h4 className="text-xs font-bold text-neutral-900 uppercase tracking-tight">
              3. Employment & Job Details
            </h4>
            <p className="text-[11px] text-neutral-500">
              Badge credentials, role hierarchy, departmental assignment, and line manager
            </p>
          </div>
          <span className="text-[11px] font-mono text-neutral-400">Step 3 of 5</span>
        </div>

        {/* Row 1: Corporate Department * | Official Designation */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Left: Corporate Department * */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Corporate Department <span className="text-red-500">*</span>
            </label>
            <select
              value={onboardForm.departmentId}
              onChange={(e) => {
                const newDeptId = e.target.value;
                const deptObj = departments.find((d) => d.id === newDeptId);
                const desList = getDepartmentDesignations(deptObj?.id, deptObj?.code || deptObj?.name || "", designations);
                const newDesId = desList.primary[0]?.id || designations[0]?.id || "";
                const newDesObj = designations.find((d) => d.id === newDesId);
                const suggestedRole = getRoleForDesignation(newDesObj?.title || "", appRoles);

                setOnboardForm((prev) => ({
                  ...prev,
                  departmentId: newDeptId,
                  designationId: newDesId,
                  appRoleId: suggestedRole,
                }));
                if (newDeptId) {
                  setOnboardErrors((prev) => {
                    const copy = { ...prev };
                    delete copy.departmentId;
                    return copy;
                  });
                }
              }}
              className={`w-full px-3 py-2 text-xs border rounded-md transition-colors ${onboardErrors.departmentId
                  ? "border-red-500 bg-red-50/20 focus:outline-none focus:ring-1 focus:ring-red-400 text-neutral-900"
                  : "border-neutral-200 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                }`}
              required
            >
              <option value="">-- Select Department --</option>
              {departments.map((dep) => (
                <option key={dep.id} value={dep.id}>
                  {dep.name} ({dep.code})
                </option>
              ))}
            </select>
            {onboardErrors.departmentId && (
              <p className="text-[11px] text-red-600 mt-1">{onboardErrors.departmentId}</p>
            )}
          </div>

          {/* Right: Official Designation */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Official Designation <span className="text-red-500">*</span>
            </label>
            <select
              value={onboardForm.designationId}
              onChange={(e) => {
                const newDesId = e.target.value;
                const newDesObj = designations.find((d) => d.id === newDesId);
                const suggestedRole = getRoleForDesignation(newDesObj?.title || "", appRoles);

                setOnboardForm((prev) => ({
                  ...prev,
                  designationId: newDesId,
                  appRoleId: suggestedRole,
                }));
                if (newDesId) {
                  setOnboardErrors((prev) => {
                    const copy = { ...prev };
                    delete copy.designationId;
                    return copy;
                  });
                }
              }}
              className={`w-full px-3 py-2 text-xs border rounded-md transition-colors ${onboardErrors.designationId
                  ? "border-red-500 bg-red-50/20 focus:outline-none focus:ring-1 focus:ring-red-400 text-neutral-900"
                  : "border-neutral-200 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                }`}
              required
            >
              {(() => {
                const currentDept = departments.find((d) => d.id === onboardForm.departmentId);
                const { primary, secondary } = getDepartmentDesignations(
                  currentDept?.id,
                  currentDept?.code || currentDept?.name || "",
                  designations
                );

                return (
                  <>
                    {primary.length > 0 && (
                      <optgroup label={`${currentDept?.name || "Department"} Roles`}>
                        {primary.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.title}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {secondary.length > 0 && (
                      <optgroup label="Other Designations">
                        {secondary.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.title}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {primary.length === 0 && secondary.length === 0 && designations.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title}
                      </option>
                    ))}
                  </>
                );
              })()}
            </select>
            {onboardErrors.designationId && (
              <p className="text-[11px] text-red-600 mt-1">{onboardErrors.designationId}</p>
            )}
          </div>
        </div>

        {/* Row 2: Work Location & Organizational Placement * */}
        <div>
          <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
            Work Location & Organizational Placement <span className="text-red-500">*</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => {
                setOnboardForm((prev) => ({
                  ...prev,
                  workLocation: "HEAD_OFFICE",
                  branchId: "",
                }));
                setOnboardErrors((prev) => {
                  const copy = { ...prev };
                  delete copy.branchId;
                  delete copy.clusterId;
                  return copy;
                });
              }}
              className={`flex items-center justify-center gap-2 p-2 rounded-md border text-xs font-semibold transition-all ${onboardForm.workLocation === "HEAD_OFFICE"
                  ? "border-[#006837] bg-[#006837] text-white shadow-xs"
                  : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50"
                }`}
            >
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              Head Office (HQ Desk)
            </button>

            <button
              type="button"
              onClick={() => {
                setOnboardForm((prev) => ({
                  ...prev,
                  workLocation: "ADMIN_OFFICE",
                }));
                setOnboardErrors((prev) => {
                  const copy = { ...prev };
                  delete copy.clusterId;
                  return copy;
                });
              }}
              className={`flex items-center justify-center gap-2 p-2 rounded-md border text-xs font-semibold transition-all ${onboardForm.workLocation === "ADMIN_OFFICE"
                  ? "border-[#006837] bg-[#006837] text-white shadow-xs"
                  : "border-neutral-200 bg-white text-neutral-700 hover:border-[#006837]/40 hover:bg-[#E8F4ED]/40"
                }`}
            >
              <Landmark className="w-3.5 h-3.5 shrink-0" />
              Admin Office
            </button>

            <button
              type="button"
              onClick={() => {
                setOnboardForm((prev) => ({
                  ...prev,
                  workLocation: "BRANCH",
                  branchId: prev.branchId || allBranches[0]?.id || "",
                }));
                setOnboardErrors((prev) => {
                  const copy = { ...prev };
                  delete copy.branchId;
                  return copy;
                });
              }}
              className={`flex items-center justify-center gap-2 p-2 rounded-md border text-xs font-semibold transition-all ${onboardForm.workLocation === "BRANCH"
                  ? "border-[#006837] bg-[#006837] text-white shadow-xs"
                  : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50"
                }`}
            >
              <GitBranch className="w-3.5 h-3.5 shrink-0" />
              Regional Branch
            </button>
          </div>
          {onboardErrors.workLocation && (
            <p className="text-[11px] text-red-600 mt-1">{onboardErrors.workLocation}</p>
          )}
        </div>

        {/* Row 3: Employee ID */}
        <div>
          <label className="block text-xs font-semibold text-neutral-700 mb-1">
            Employee ID <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={onboardForm.employeeId}
            onChange={(e) => {
              const val = e.target.value.toUpperCase();
              setOnboardForm((prev) => ({
                ...prev,
                employeeId: val,
              }));
              if (val.trim().length >= 2) {
                setOnboardErrors((prev) => {
                  const copy = { ...prev };
                  delete copy.employeeId;
                  return copy;
                });
              }
            }}
            placeholder="e.g. EMP-007"
            className={`w-full px-3 py-2 text-xs font-mono uppercase border rounded-md transition-colors ${onboardErrors.employeeId
                ? "border-red-500 bg-red-50/20 focus:outline-none focus:ring-1 focus:ring-red-400 text-neutral-900"
                : "border-neutral-200 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              }`}
            required
          />
          <p className="text-[10px] text-neutral-400 font-mono mt-0.5">
            Unique Enterprise Employee Identifier
          </p>
          {onboardErrors.employeeId && (
            <p className="text-[11px] text-red-600 mt-1">
              {onboardErrors.employeeId}
            </p>
          )}
        </div>

        {/* FLOW B / ADMIN OFFICE: ASSIGNED BRANCH & OPTIONAL PRODUCT LINE */}
        {(onboardForm.workLocation === "BRANCH" || onboardForm.workLocation === "ADMIN_OFFICE") && (
          <div className="space-y-3 pt-1">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Branch */}
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Assigned Branch <span className="text-red-500">*</span>
                </label>
                <ResponsiveSelect
                  label="Assigned Branch"
                  value={onboardForm.branchId}
                  searchable
                  searchPlaceholder="Search by branch code or name..."
                  onChange={(e) => {
                    const val = e.target.value;
                    setOnboardForm((prev) => ({ ...prev, branchId: val }));
                    if (val) {
                      setOnboardErrors((prev) => {
                        const copy = { ...prev };
                        delete copy.branchId;
                        return copy;
                      });
                    }
                  }}
                  placeholder="-- Select Branch --"
                  required
                  className={`w-full px-3 py-2 text-xs border rounded-md transition-colors ${onboardErrors.branchId
                      ? "border-red-500 bg-red-50/20 focus:outline-none focus:ring-1 focus:ring-red-400 text-neutral-900"
                      : "border-neutral-200 bg-white focus:outline-none focus:ring-1 focus:ring-[#006837] text-neutral-900"
                    }`}
                >
                  <option value="">-- Select Branch --</option>
                  {allBranches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} - {b.name}
                    </option>
                  ))}
                </ResponsiveSelect>
                {onboardErrors.branchId && (
                  <p className="text-[11px] text-red-600 mt-1">{onboardErrors.branchId}</p>
                )}
              </div>

              {/* Product Line */}
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Product Line (Optional)
                </label>
                <ResponsiveSelect
                  label="Product Line (Optional)"
                  value={onboardForm.productId}
                  onChange={(e) =>
                    setOnboardForm((prev) => ({ ...prev, productId: e.target.value }))
                  }
                  placeholder="-- None / General Staff --"
                  className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-[#006837] text-neutral-900"
                >
                  <option value="">-- None / General Staff --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </ResponsiveSelect>
              </div>
            </div>

            {/* If Cluster Manager: cluster selector */}
            {onboardForm.workLocation === "BRANCH" && onboardRoleLevel === RoleLevel.CLUSTER_MANAGER && (
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Managed Cluster <span className="text-red-500">*</span>
                </label>
                <select
                  value={onboardForm.clusterId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setOnboardForm((prev) => ({ ...prev, clusterId: val }));
                    if (val) {
                      setOnboardErrors((prev) => {
                        const copy = { ...prev };
                        delete copy.clusterId;
                        return copy;
                      });
                    }
                  }}
                  className={`w-full px-3 py-2 text-xs border rounded-md transition-colors ${onboardErrors.clusterId
                      ? "border-red-500 bg-red-50/20 focus:outline-none focus:ring-1 focus:ring-red-400 text-neutral-900"
                      : "border-neutral-200 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                    }`}
                  required
                >
                  <option value="">-- Select Managed Cluster --</option>
                  {clusters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {onboardErrors.clusterId && (
                  <p className="text-[10px] text-red-600 mt-0.5">{onboardErrors.clusterId}</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Role & System Role & Access (Permissions) */}
        <div className="space-y-3 pt-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                System Role & Access (Permissions)
              </label>
              <ResponsiveSelect
                label="System Role & Access (Permissions)"
                value={onboardForm.appRoleId}
                searchable
                searchPlaceholder="Search system role..."
                onChange={(e) =>
                  setOnboardForm((prev) => ({ ...prev, appRoleId: e.target.value }))
                }
                placeholder="-- Inherit default permissions by designation --"
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-[#006837] text-neutral-900"
              >
                <option value="">-- Inherit default permissions by designation --</option>
                {appRoles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </ResponsiveSelect>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Role <span className="text-red-500">*</span>
              </label>
              <ResponsiveSelect
                label="Role"
                value={onboardForm.roleLevel}
                onChange={(e) => {
                  const val = e.target.value;
                  setOnboardForm((prev) => ({ ...prev, roleLevel: val }));
                  if (val) {
                    setOnboardErrors((prev) => {
                      const copy = { ...prev };
                      delete copy.roleLevel;
                      return copy;
                    });
                  }
                }}
                placeholder="Select Role"
                required
                className={`w-full px-3 py-2 text-xs border rounded-md transition-colors ${onboardErrors.roleLevel
                    ? "border-red-500 bg-red-50/20 focus:outline-none focus:ring-1 focus:ring-red-400 text-neutral-900"
                    : "border-neutral-200 bg-white focus:outline-none focus:ring-1 focus:ring-[#006837] text-neutral-900"
                  }`}
              >
                <option value="">Select Role</option>
                {EMPLOYEE_ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </ResponsiveSelect>
              {onboardErrors.roleLevel && (
                <p className="text-[11px] text-red-600 mt-1">{onboardErrors.roleLevel}</p>
              )}
            </div>
          </div>

          {/* Plain-English Permission Explanation Banner */}
          {(() => {
            const perm = getPermissionSummary(
              onboardForm.appRoleId,
              appRoles,
              selectedOnboardDesignation?.title || ""
            );
            return (
              <div className={`p-2.5 rounded-md border flex items-start gap-2.5 ${perm.boxColor}`}>
                <ShieldCheck className="w-4 h-4 text-neutral-700 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-neutral-900">Configured Access:</span>
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${perm.badgeColor}`}>
                      {perm.badge}
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-600 mt-0.5 leading-relaxed">
                    {perm.desc}
                  </p>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Reporting Manager & Status */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Reporting Manager
            </label>
            <select
              value={onboardForm.reportingManager}
              onChange={(e) =>
                setOnboardForm({
                  ...onboardForm,
                  reportingManager: e.target.value,
                })
              }
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
            >
              <option value="">-- Select Reporting Manager --</option>
              {employees
                .filter((e) => {
                  const lvl = getEffectiveRoleLevel(e);
                  return (
                    lvl === RoleLevel.SUPER_ADMIN ||
                    lvl === RoleLevel.CLUSTER_MANAGER ||
                    lvl === RoleLevel.BRANCH_MANAGER ||
                    lvl === RoleLevel.MANAGER
                  );
                })
                .map((m) => (
                  <option key={m.id} value={`${m.name} (${m.employeeId})`}>
                    {m.name} &bull; {m.designation.title} ({m.employeeId})
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Account Status
            </label>
            <select
              value={onboardForm.status}
              onChange={(e) =>
                setOnboardForm({
                  ...onboardForm,
                  status: e.target.value as UserStatus,
                })
              }
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
            >
              <option value={UserStatus.ACTIVE}>
                ACTIVE (Can punch and access portal)
              </option>
              <option value={UserStatus.INACTIVE}>
                INACTIVE (Deactivated account)
              </option>
            </select>
          </div>
        </div>

        {/* Authentication Password */}
        <div className="p-3 bg-neutral-50 rounded-md border border-neutral-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
            <label className="text-xs font-semibold text-neutral-800 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-neutral-500" />
              Authentication Password
            </label>
            <label className="flex items-center gap-1.5 text-xs text-neutral-600 cursor-pointer">
              <input
                type="checkbox"
                checked={useDefaultPassword}
                onChange={(e) => setUseDefaultPassword(e.target.checked)}
                className="rounded border-neutral-300 text-neutral-900 focus:ring-0"
              />
              <span>Use default (Password123!)</span>
            </label>
          </div>
          {!useDefaultPassword && (
            <div className="relative">
              <input
                type={showCustomPassword ? "text" : "password"}
                value={onboardForm.password}
                onChange={(e) =>
                  setOnboardForm({
                    ...onboardForm,
                    password: e.target.value,
                  })
                }
                placeholder="Enter custom secure password..."
                className="w-full px-3 py-1.5 pr-8 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900 font-mono"
              />
              <button
                type="button"
                onClick={() => setShowCustomPassword(!showCustomPassword)}
                aria-label={showCustomPassword ? "Hide password" : "Show password"}
                title={showCustomPassword ? "Hide password" : "Show password"}
                className="absolute right-2 top-2 text-neutral-400 hover:text-neutral-700 transition-colors"
                tabIndex={-1}
              >
                {showCustomPassword ? (
                  <EyeOff className="w-3.5 h-3.5" />
                ) : (
                  <Eye className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    )}

    {/* TAB 4: COMPENSATION & PAYROLL */}
    {onboardStep === 4 && (
      <div className="space-y-4">
        <div className="flex items-center justify-between pb-1.5 border-b border-neutral-200">
          <div>
            <h4 className="text-xs font-bold text-neutral-900 uppercase tracking-tight">
              4. Compensation & Payroll Details
            </h4>
            <p className="text-[11px] text-neutral-500">
              Salary structure, recurring allowances, and banking disbursement coordinates
            </p>
          </div>
          <span className="text-[11px] font-mono text-neutral-400">Step 4 of 5</span>
        </div>

        {/* Salary Structure Card */}
        <div className="p-3 bg-neutral-50/70 border border-neutral-200 rounded-lg space-y-3">
          <span className="text-[11px] font-bold text-neutral-800 uppercase tracking-tight block">
            Salary Structure (Monthly)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Base Pay (Monthly Basic) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-xs font-mono text-neutral-400">
                  ₹
                </span>
                <input
                  type="text"
                  value={onboardForm.basePay}
                  onChange={(e) => {
                    const val = e.target.value;
                    setOnboardForm((prev) => ({ ...prev, basePay: val }));
                    if (val.trim()) {
                      setOnboardErrors((prev) => {
                        const copy = { ...prev };
                        delete copy.basePay;
                        return copy;
                      });
                    }
                  }}
                  placeholder="e.g. 45000"
                  className={`w-full pl-7 pr-3 py-2 text-xs font-mono border rounded-md transition-colors ${onboardErrors.basePay
                      ? "border-red-500 bg-red-50/20 focus:outline-none focus:ring-1 focus:ring-red-400 focus:border-red-500 text-neutral-900"
                      : "border-neutral-200 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                    }`}
                />
              </div>
              {onboardErrors.basePay && (
                <p className="text-[11px] text-red-600 mt-1 font-medium">{onboardErrors.basePay}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Allowances (HRA, Conveyance, Special)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-xs font-mono text-neutral-400">
                  ₹
                </span>
                <input
                  type="text"
                  value={onboardForm.allowance}
                  onChange={(e) =>
                    setOnboardForm({ ...onboardForm, allowance: e.target.value })
                  }
                  placeholder="e.g. 15000"
                  className="w-full pl-7 pr-3 py-2 text-xs font-mono border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                />
              </div>
            </div>
          </div>

          {/* Computed Gross Salary Box */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 p-2.5 bg-white border border-neutral-200 rounded-md text-xs">
            <div className="flex items-center gap-2">
              <span className="text-neutral-600 font-medium">Computed Gross Salary:</span>
              <strong className="text-emerald-700 font-mono text-sm font-bold">
                {calculatedGrossSalary}
              </strong>
              <span className="text-[11px] text-neutral-400">/ month</span>
            </div>
            <span className="text-[10px] text-neutral-500 font-mono">
              Subject to statutory PF/ESI/TDS deductions
            </span>
          </div>
        </div>

        {/* Bank Account Details Card */}
        <div className="p-3 bg-neutral-50/70 border border-neutral-200 rounded-lg space-y-3">
          <span className="text-[11px] font-bold text-neutral-800 uppercase tracking-tight block">
            Bank Account Coordinates (Disbursements)
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Bank Name
              </label>
              <select
                value={onboardForm.bankName}
                onChange={(e) =>
                  setOnboardForm({ ...onboardForm, bankName: e.target.value })
                }
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              >
                <option value="HDFC Bank">HDFC Bank</option>
                <option value="State Bank of India (SBI)">
                  State Bank of India (SBI)
                </option>
                <option value="ICICI Bank">ICICI Bank</option>
                <option value="Axis Bank">Axis Bank</option>
                <option value="Kotak Mahindra Bank">Kotak Mahindra Bank</option>
                <option value="Punjab National Bank">Punjab National Bank</option>
                <option value="Canara Bank">Canara Bank</option>
                <option value="Bank of Baroda">Bank of Baroda</option>
                <option value="Other Commercial Bank">Other Commercial Bank</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Account Holder Name
              </label>
              <input
                type="text"
                value={onboardForm.bankAccountHolder}
                onChange={(e) =>
                  setOnboardForm({
                    ...onboardForm,
                    bankAccountHolder: e.target.value,
                  })
                }
                placeholder="Name as per bank passbook"
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Account Number <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={onboardForm.bankAccountNumber}
                onChange={(e) => {
                  const val = e.target.value;
                  setOnboardForm((prev) => ({
                    ...prev,
                    bankAccountNumber: val,
                  }));
                  if (val.trim()) {
                    setOnboardErrors((prev) => {
                      const copy = { ...prev };
                      delete copy.bankAccountNumber;
                      return copy;
                    });
                  }
                }}
                placeholder="e.g. 50100234567890"
                className={`w-full px-3 py-2 text-xs font-mono border rounded-md transition-colors ${onboardErrors.bankAccountNumber
                    ? "border-red-500 bg-red-50/20 focus:outline-none focus:ring-1 focus:ring-red-400 focus:border-red-500 text-neutral-900"
                    : "border-neutral-200 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                  }`}
              />
              {onboardErrors.bankAccountNumber && (
                <p className="text-[11px] text-red-600 mt-1 font-medium">{onboardErrors.bankAccountNumber}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                IFSC Code <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={onboardForm.bankIfsc}
                onChange={(e) => {
                  const val = e.target.value.toUpperCase();
                  setOnboardForm((prev) => ({
                    ...prev,
                    bankIfsc: val,
                  }));
                  if (val.trim()) {
                    setOnboardErrors((prev) => {
                      const copy = { ...prev };
                      delete copy.bankIfsc;
                      return copy;
                    });
                  }
                }}
                placeholder="e.g. HDFC0001234"
                className={`w-full px-3 py-2 text-xs font-mono uppercase border rounded-md transition-colors ${onboardErrors.bankIfsc
                    ? "border-red-500 bg-red-50/20 focus:outline-none focus:ring-1 focus:ring-red-400 focus:border-red-500 text-neutral-900"
                    : "border-neutral-200 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                  }`}
              />
              {onboardErrors.bankIfsc && (
                <p className="text-[11px] text-red-600 mt-1 font-medium">{onboardErrors.bankIfsc}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Bank Branch Location
              </label>
              <input
                type="text"
                value={onboardForm.bankBranch}
                onChange={(e) =>
                  setOnboardForm({
                    ...onboardForm,
                    bankBranch: e.target.value,
                  })
                }
                placeholder="e.g. Anna Nagar, Chennai"
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              />
            </div>
          </div>
        </div>
      </div>
    )}

    {/* TAB 5: QUALIFICATION & BACKGROUND */}
    {onboardStep === 5 && (
      <div className="space-y-4">
        <div className="flex items-center justify-between pb-1.5 border-b border-neutral-200">
          <div>
            <h4 className="text-xs font-bold text-neutral-900 uppercase tracking-tight">
              5. Qualification, Experience & Attached Documents
            </h4>
            <p className="text-[11px] text-neutral-500">
              Academic credentials, prior employment history, and verification files
            </p>
          </div>
          <span className="text-[11px] font-mono text-neutral-400">Step 5 of 5</span>
        </div>

        {/* Education History Card */}
        <div className="p-3 bg-neutral-50/70 border border-neutral-200 rounded-lg space-y-3">
          <span className="text-[11px] font-bold text-neutral-800 uppercase tracking-tight block">
            Education History
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Highest Qualification / Degree <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={onboardForm.educationDegree}
                onChange={(e) => {
                  const val = e.target.value;
                  setOnboardForm((prev) => ({
                    ...prev,
                    educationDegree: val,
                  }));
                  if (val.trim()) {
                    setOnboardErrors((prev) => {
                      const copy = { ...prev };
                      delete copy.educationDegree;
                      return copy;
                    });
                  }
                }}
                placeholder="e.g. B.Tech (IT) / MBA / B.Com"
                className={`w-full px-3 py-2 text-xs border rounded-md transition-colors ${onboardErrors.educationDegree
                    ? "border-red-500 bg-red-50/20 focus:outline-none focus:ring-1 focus:ring-red-400 focus:border-red-500 text-neutral-900"
                    : "border-neutral-200 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                  }`}
              />
              {onboardErrors.educationDegree && (
                <p className="text-[11px] text-red-600 mt-1 font-medium">{onboardErrors.educationDegree}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Institution / University <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={onboardForm.educationInstitution}
                onChange={(e) => {
                  const val = e.target.value;
                  setOnboardForm((prev) => ({
                    ...prev,
                    educationInstitution: val,
                  }));
                  if (val.trim()) {
                    setOnboardErrors((prev) => {
                      const copy = { ...prev };
                      delete copy.educationInstitution;
                      return copy;
                    });
                  }
                }}
                placeholder="e.g. Anna University / Loyola College"
                className={`w-full px-3 py-2 text-xs border rounded-md transition-colors ${onboardErrors.educationInstitution
                    ? "border-red-500 bg-red-50/20 focus:outline-none focus:ring-1 focus:ring-red-400 focus:border-red-500 text-neutral-900"
                    : "border-neutral-200 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                  }`}
              />
              {onboardErrors.educationInstitution && (
                <p className="text-[11px] text-red-600 mt-1 font-medium">{onboardErrors.educationInstitution}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Year of Passing
              </label>
              <input
                type="number"
                value={onboardForm.educationYear}
                onChange={(e) =>
                  setOnboardForm({
                    ...onboardForm,
                    educationYear: e.target.value,
                  })
                }
                placeholder="e.g. 2022"
                className="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Grade / CGPA / Percentage
              </label>
              <input
                type="text"
                value={onboardForm.educationGrade}
                onChange={(e) =>
                  setOnboardForm({
                    ...onboardForm,
                    educationGrade: e.target.value,
                  })
                }
                placeholder="e.g. 8.4 CGPA or 82%"
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              />
            </div>
          </div>
        </div>

        {/* Past Work Experience Card */}
        <div className="p-3 bg-neutral-50/70 border border-neutral-200 rounded-lg space-y-3">
          <span className="text-[11px] font-bold text-neutral-800 uppercase tracking-tight block">
            Past Work Experience
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Previous Employer / Company
              </label>
              <input
                type="text"
                value={onboardForm.pastCompany}
                onChange={(e) =>
                  setOnboardForm({
                    ...onboardForm,
                    pastCompany: e.target.value,
                  })
                }
                placeholder="e.g. Muthoot Finance Ltd"
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Previous Job Role
              </label>
              <input
                type="text"
                value={onboardForm.pastDesignation}
                onChange={(e) =>
                  setOnboardForm({
                    ...onboardForm,
                    pastDesignation: e.target.value,
                  })
                }
                placeholder="e.g. Branch Officer"
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Total Experience (Years)
              </label>
              <input
                type="text"
                value={onboardForm.pastExperienceYears}
                onChange={(e) =>
                  setOnboardForm({
                    ...onboardForm,
                    pastExperienceYears: e.target.value,
                  })
                }
                placeholder="e.g. 2.5 Years"
                className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              />
            </div>
          </div>
        </div>

        {/* Attached Documents */}
        <div className="p-3 bg-neutral-50/70 border border-neutral-200 rounded-lg space-y-3">
          <span className="text-[11px] font-bold text-neutral-800 uppercase tracking-tight block">
            Attached Verification Documents
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Resume */}
            <div className="p-2.5 bg-white border border-neutral-200 rounded-md">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-neutral-800 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-neutral-500" />
                  1. Resume / CV
                </span>
                {onboardForm.docResumeName && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-600 font-medium">
                    <Check className="w-3 h-3" /> Attached
                  </span>
                )}
              </div>
              <label className="inline-flex items-center gap-1 text-[11px] text-neutral-700 bg-neutral-100 hover:bg-neutral-200 px-2 py-1 rounded cursor-pointer transition-colors w-full justify-center">
                <Upload className="w-3 h-3 text-neutral-600" />
                <span className="truncate max-w-50">
                  {onboardForm.docResumeName || "Select Resume (.pdf, .doc)"}
                </span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(e) => handleDocUpload("docResumeName", e)}
                  className="hidden"
                />
              </label>
            </div>

            {/* Govt ID Proof */}
            <div className="p-2.5 bg-white border border-neutral-200 rounded-md">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-neutral-800 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-neutral-500" />
                  2. Government ID Proof
                </span>
                {onboardForm.docGovtIdName && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-600 font-medium">
                    <Check className="w-3 h-3" /> Attached
                  </span>
                )}
              </div>
              <label className="inline-flex items-center gap-1 text-[11px] text-neutral-700 bg-neutral-100 hover:bg-neutral-200 px-2 py-1 rounded cursor-pointer transition-colors w-full justify-center">
                <Upload className="w-3 h-3 text-neutral-600" />
                <span className="truncate max-w-50">
                  {onboardForm.docGovtIdName || "Select ID Copy (Aadhaar/PAN)"}
                </span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={(e) => handleDocUpload("docGovtIdName", e)}
                  className="hidden"
                />
              </label>
            </div>

            {/* Education Cert */}
            <div className="p-2.5 bg-white border border-neutral-200 rounded-md">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-neutral-800 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-neutral-500" />
                  3. Educational Certificate
                </span>
                {onboardForm.docEducationName && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-600 font-medium">
                    <Check className="w-3 h-3" /> Attached
                  </span>
                )}
              </div>
              <label className="inline-flex items-center gap-1 text-[11px] text-neutral-700 bg-neutral-100 hover:bg-neutral-200 px-2 py-1 rounded cursor-pointer transition-colors w-full justify-center">
                <Upload className="w-3 h-3 text-neutral-600" />
                <span className="truncate max-w-50">
                  {onboardForm.docEducationName || "Select Degree / Marksheet"}
                </span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={(e) => handleDocUpload("docEducationName", e)}
                  className="hidden"
                />
              </label>
            </div>

            {/* Experience Letter */}
            <div className="p-2.5 bg-white border border-neutral-200 rounded-md">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-neutral-800 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-neutral-500" />
                  4. Relieving / Experience Letter
                </span>
                {onboardForm.docExperienceName && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-600 font-medium">
                    <Check className="w-3 h-3" /> Attached
                  </span>
                )}
              </div>
              <label className="inline-flex items-center gap-1 text-[11px] text-neutral-700 bg-neutral-100 hover:bg-neutral-200 px-2 py-1 rounded cursor-pointer transition-colors w-full justify-center">
                <Upload className="w-3 h-3 text-neutral-600" />
                <span className="truncate max-w-50">
                  {onboardForm.docExperienceName || "Select Experience Letter"}
                </span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={(e) => handleDocUpload("docExperienceName", e)}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    )}

    {/* Form Actions Footer */}
    <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 pt-4 border-t border-neutral-200 mt-4">
      <button
        type="button"
        onClick={() => setIsOnboardOpen(false)}
        className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-medium transition-colors"
      >
        Cancel
      </button>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {onboardStep > 1 && (
          <button
            type="button"
            onClick={handleBackStep}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-medium transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Back
          </button>
        )}

        {onboardStep < 5 && (
          <button
            type="button"
            onClick={handleNextStep}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-neutral-100 text-neutral-800 hover:bg-neutral-200 text-xs font-medium transition-colors"
          >
            Next
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          type="submit"
          disabled={isPending || !areAllFiveStagesComplete}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#006837] text-white hover:bg-[#004D29] text-xs font-semibold shadow-xs transition-colors focus:ring-2 focus:ring-[#FFD200] disabled:opacity-50 disabled:cursor-not-allowed"
          title={
            !areAllFiveStagesComplete
              ? "Complete all 5 stages with valid information to complete onboarding"
              : "Complete and submit employee onboarding"
          }
        >
          {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          Complete Onboarding
        </button>
      </div>
    </div>
  </form>
      </Modal >

  {/* MODAL: EDIT / TRANSFER EMPLOYEE */ }
  <Modal
    isOpen={isEditModalOpen}
    onClose={() => setIsEditModalOpen(false)}
    title="Employee Profile"
    description="Review and update the employee profile details"
    maxWidth="max-w-4xl"
  >
  <form onSubmit={handleEditSubmit} className="space-y-4">
    {editingEmployee && (
      <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAF9] p-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#006837] text-sm font-bold text-white">
              {editingEmployee.name
                .split(" ")
                .filter(Boolean)
                .slice(0, 2)
                .map((part) => part.charAt(0).toUpperCase())
                .join("")}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="truncate text-sm font-bold text-[#111827]">
                  {editingEmployee.name}
                </h4>
                <span className="rounded-full bg-[#E8F4ED] px-2 py-0.5 text-[10px] font-semibold text-[#006837]">
                  {editForm.status.replace("_", " ")}
                </span>
              </div>
              <p className="mt-0.5 font-mono text-[11px] text-[#6B7280]">
                {editingEmployee.employeeId}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-x-6 gap-y-2 text-[11px] sm:grid-cols-3">
            <div>
              <p className="text-[#6B7280]">Designation</p>
              <p className="font-semibold text-[#111827]">{editingEmployee.designation.title}</p>
            </div>
            <div>
              <p className="text-[#6B7280]">Department</p>
              <p className="font-semibold text-[#111827]">{editingEmployee.department?.name || "Not assigned"}</p>
            </div>
            <div>
              <p className="text-[#6B7280]">Branch / Location</p>
              <p className="font-semibold text-[#111827]">{editingEmployee.branch?.name || "Head Office"}</p>
            </div>
          </div>
        </div>
      </div>
    )}

    <div className="flex flex-wrap gap-1 rounded-lg border border-[#E5E7EB] bg-[#F8FAF9] p-1">
      {([
        ["personal", "Personal Details", User],
        ["employment", "Employment Details", Briefcase],
        ["contact", "Contact & Emergency", Phone],
      ] as const).map(([tab, label, Icon]) => (
        <button
          key={tab}
          type="button"
          onClick={() => setEditProfileTab(tab)}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-[11px] font-semibold transition-colors ${
            editProfileTab === tab
              ? "bg-white text-[#006837] shadow-xs"
              : "text-[#6B7280] hover:text-[#111827]"
          }`}
        >
          <Icon className="h-3.5 w-3.5" />
          {label}
        </button>
      ))}
    </div>

    {isEditingSuperAdmin && (
      <div className="p-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs flex items-start gap-2">
        <Lock className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
        <div>
          <p className="font-bold">Protected Super Admin Account</p>
          <p className="text-[11px] mt-0.5">
            Super Admin accounts always retain SUPER_ADMIN privileges and cannot be downgraded or altered via Employee Edit / Branch Transfer.
          </p>
        </div>
      </div>
    )}
    {editProfileTab === "personal" && (
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
        <div className="mb-3">
          <h4 className="text-xs font-bold text-[#111827]">Personal Information</h4>
          <p className="mt-0.5 text-[11px] text-[#6B7280]">Core identity and official account details</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Full Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              required
            />
            {editErrors.name && (
              <p className="text-[11px] text-red-600 mt-1">{editErrors.name}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Official Work Email <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              value={editForm.email}
              onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
              className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              required
            />
            {editErrors.email && (
              <p className="text-[11px] text-red-600 mt-1">{editErrors.email}</p>
            )}
          </div>
        </div>

        {editingEmployee && (
          <div className="mt-3">
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Employee ID <span className="text-[10px] font-normal text-[#6B7280]">(Read-only)</span>
            </label>
            <input
              type="text"
              value={editingEmployee.employeeId}
              readOnly
              disabled
              className="w-full px-3 py-1.5 text-xs font-mono uppercase border border-neutral-200 rounded-md bg-neutral-50 text-neutral-700 cursor-not-allowed"
            />
          </div>
        )}
      </div>
    )}

    {editProfileTab === "contact" && (
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
        <div className="mb-3">
          <h4 className="text-xs font-bold text-[#111827]">Contact & Emergency</h4>
          <p className="mt-0.5 text-[11px] text-[#6B7280]">Primary employee contact details</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Mobile Number
            </label>
            <input
              type="tel"
              value={editForm.phone}
              onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
              className="w-full px-3 py-1.5 text-xs font-mono border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
            />
          </div>
        </div>
      </div>
    )}

    {editProfileTab === "employment" && (
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
        <div className="mb-3">
          <h4 className="text-xs font-bold text-[#111827]">Employment Details</h4>
          <p className="mt-0.5 text-[11px] text-[#6B7280]">Status, placement, department and access</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Account Status
            </label>
            <select
              value={editForm.status}
              onChange={(e) =>
                setEditForm({
                  ...editForm,
                  status: e.target.value as UserStatus,
                })
              }
              className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
            >
              <option value={UserStatus.ACTIVE}>ACTIVE</option>
              <option value={UserStatus.ON_LEAVE}>ON LEAVE</option>
              <option value={UserStatus.INACTIVE}>INACTIVE</option>
            </select>
          </div>
        </div>

        {/* Work Location Toggle */}
    <div>
      <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
        Work Location & Placement
      </label>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => {
            const defaultDept = editForm.departmentId || departments[0]?.id || "";
            const deptObj = departments.find((d) => d.id === defaultDept);
            const desList = getDepartmentDesignations(
              deptObj?.id,
              deptObj?.code || deptObj?.name || "",
              designations
            );
            const newDesId = desList.primary[0]?.id || designations[0]?.id || "";
            const newDesObj = designations.find((d) => d.id === newDesId);
            const suggestedRole = getRoleForDesignation(newDesObj?.title || "", appRoles);

            setEditForm((prev) => ({
              ...prev,
              workLocation: "HEAD_OFFICE",
              departmentId: defaultDept,
              branchId: "",
              designationId: newDesId,
              appRoleId: suggestedRole,
            }));
          }}
          className={`flex items-center justify-center gap-2 p-2 rounded-md border text-xs font-semibold transition-all ${editForm.workLocation === "HEAD_OFFICE"
              ? "border-[#006837] bg-[#006837] text-white shadow-xs"
              : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50"
            }`}
        >
          <Building2 className="w-3.5 h-3.5 shrink-0" />
          Head Office (HQ Desk)
        </button>

        <button
          type="button"
          onClick={() => {
            setEditForm((prev) => ({
              ...prev,
              workLocation: "ADMIN_OFFICE",
              branchId: "",
              productId: "",
              departmentId: operationDepartment?.id || "",
              designationId: operationExecutiveDesignation?.id || "",
              appRoleId: operationExecutiveAppRole?.id || "",
            }));
            setEditErrors((prev) => {
              const copy = { ...prev };
              delete copy.branchId;
              delete copy.clusterId;
              delete copy.departmentId;
              delete copy.designationId;
              return copy;
            });
          }}
          className={`flex items-center justify-center gap-2 p-2 rounded-md border text-xs font-semibold transition-all ${editForm.workLocation === "ADMIN_OFFICE"
              ? "border-[#006837] bg-[#006837] text-white shadow-xs"
              : "border-neutral-200 bg-white text-neutral-700 hover:border-[#006837]/40 hover:bg-[#E8F4ED]/40"
            }`}
        >
          <Landmark className="w-3.5 h-3.5 shrink-0" />
          Admin Office
        </button>

        <button
          type="button"
          onClick={() => {
            setEditForm((prev) => ({
              ...prev,
              workLocation: "BRANCH",
              branchId: prev.branchId || (editingEmployee?.workLocation === "BRANCH" ? editingEmployee?.branchId || "" : ""),
              productId: "",
              departmentId: operationDepartment?.id || "",
              designationId: operationExecutiveDesignation?.id || "",
              appRoleId: operationExecutiveAppRole?.id || "",
            }));
            setEditErrors((prev) => {
              const copy = { ...prev };
              delete copy.clusterId;
              delete copy.departmentId;
              delete copy.designationId;
              return copy;
            });
          }}
          className={`flex items-center justify-center gap-2 p-2 rounded-md border text-xs font-semibold transition-all ${editForm.workLocation === "BRANCH"
              ? "border-[#006837] bg-[#006837] text-white shadow-xs"
              : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50"
            }`}
        >
          <GitBranch className="w-3.5 h-3.5 shrink-0" />
          Regional Branch
        </button>
      </div>
    </div>

    {/* FLOW A: HEAD OFFICE */}
    {editForm.workLocation === "HEAD_OFFICE" && (
      <div className="space-y-3 pt-1">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Department */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Corporate Department <span className="text-red-500">*</span>
            </label>
            <select
              value={editForm.departmentId}
              onChange={(e) => {
                const newDeptId = e.target.value;
                const deptObj = departments.find((d) => d.id === newDeptId);
                const desList = getDepartmentDesignations(
                  deptObj?.id,
                  deptObj?.code || deptObj?.name || "",
                  designations
                );
                const newDesId = desList.primary[0]?.id || designations[0]?.id || "";
                const newDesObj = designations.find((d) => d.id === newDesId);
                const suggestedRole = getRoleForDesignation(newDesObj?.title || "", appRoles);

                setEditForm({
                  ...editForm,
                  departmentId: newDeptId,
                  designationId: newDesId,
                  appRoleId: suggestedRole,
                });
              }}
              className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              required
            >
              <option value="">-- Select Department --</option>
              {departments.map((dep) => (
                <option key={dep.id} value={dep.id}>
                  {dep.name} ({dep.code})
                </option>
              ))}
            </select>
            {editErrors.departmentId && (
              <p className="text-[10px] text-red-600 mt-0.5">{editErrors.departmentId}</p>
            )}
          </div>

          {/* Designation */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Official Designation <span className="text-red-500">*</span>
            </label>
            <select
              value={editForm.designationId}
              onChange={(e) => {
                const newDesId = e.target.value;
                const newDesObj = designations.find((d) => d.id === newDesId);
                const suggestedRole = getRoleForDesignation(newDesObj?.title || "", appRoles);

                setEditForm({
                  ...editForm,
                  designationId: newDesId,
                  appRoleId: suggestedRole,
                });
              }}
              className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              required
            >
              {(() => {
                const currentDept = departments.find((d) => d.id === editForm.departmentId);
                const { primary, secondary } = getDepartmentDesignations(
                  currentDept?.id,
                  currentDept?.code || currentDept?.name || "",
                  designations
                );

                return (
                  <>
                    {primary.length > 0 && (
                      <optgroup label={`${currentDept?.name || "Department"} Roles`}>
                        {primary.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.title}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {secondary.length > 0 && (
                      <optgroup label="Other Corporate Designations">
                        {secondary.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.title}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </>
                );
              })()}
            </select>
            {editErrors.designationId && (
              <p className="text-[10px] text-red-600 mt-0.5">{editErrors.designationId}</p>
            )}
          </div>
        </div>

        {/* Role & System Role & Access (Permissions) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              System Role & Access (Permissions)
            </label>
            <ResponsiveSelect
              label="System Role & Access (Permissions)"
              value={editForm.appRoleId}
              disabled={isEditingSuperAdmin}
              onChange={(e) =>
                setEditForm({ ...editForm, appRoleId: e.target.value })
              }
              placeholder="-- Inherit default permissions by designation --"
              className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-[#006837] text-neutral-900"
            >
              <option value="">-- Inherit default permissions by designation --</option>
              {appRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </ResponsiveSelect>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Role {!isEditingSuperAdmin && <span className="text-red-500">*</span>}
            </label>
            {isEditingSuperAdmin ? (
              <ResponsiveSelect
                label="Role"
                value={RoleLevel.SUPER_ADMIN}
                disabled
                className="w-full px-3 py-1.5 text-xs border border-primary-200 rounded-md bg-[#E8F4ED]/60 text-[#004D29] font-semibold"
              >
                <option value={RoleLevel.SUPER_ADMIN}>Super Admin</option>
              </ResponsiveSelect>
            ) : (
              <ResponsiveSelect
                label="Role"
                value={editForm.roleLevel}
                onChange={(e) => {
                  const val = e.target.value;
                  setEditForm({ ...editForm, roleLevel: val });
                  if (val) {
                    setEditErrors((prev) => {
                      const copy = { ...prev };
                      delete copy.roleLevel;
                      return copy;
                    });
                  }
                }}
                placeholder="Select Role"
                required
                className={`w-full px-3 py-1.5 text-xs border rounded-md transition-colors ${editErrors.roleLevel
                    ? "border-red-500 bg-red-50/20 focus:outline-none focus:ring-1 focus:ring-red-400 text-neutral-900"
                    : "border-neutral-200 bg-white focus:outline-none focus:ring-1 focus:ring-[#006837] text-neutral-900"
                  }`}
              >
                <option value="">Select Role</option>
                {EMPLOYEE_ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </ResponsiveSelect>
            )}
            {editErrors.roleLevel && (
              <p className="text-[10px] text-red-600 mt-0.5">{editErrors.roleLevel}</p>
            )}
          </div>
        </div>

        {/* Permission summary banner */}
        {(() => {
          const perm = getPermissionSummary(
            editForm.appRoleId,
            appRoles,
            selectedEditDesignation?.title || ""
          );
          return (
            <div className={`p-2.5 rounded-md border flex items-start gap-2.5 ${perm.boxColor}`}>
              <ShieldCheck className="w-4 h-4 text-neutral-700 shrink-0 mt-0.5" />
              <div className="text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-neutral-900">Configured Access:</span>
                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${perm.badgeColor}`}>
                    {perm.badge}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-600 mt-0.5 leading-relaxed">
                  {perm.desc}
                </p>
              </div>
            </div>
          );
        })()}
      </div>
    )}

    {/* FLOW B: ADMIN OFFICE (ONLY 4 REQUESTED FIELDS IN EXACT ORDER) */}
    {editForm.workLocation === "ADMIN_OFFICE" && (
      <div className="space-y-3 pt-1">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* 1. Corporate Department * */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Corporate Department <span className="text-red-500">*</span>
            </label>
            <ResponsiveSelect
              label="Corporate Department"
              value={editForm.departmentId}
              disabled={isEditingSuperAdmin}
              onChange={(e) =>
                setEditForm({ ...editForm, departmentId: e.target.value })
              }
              required
              className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-[#006837] text-neutral-900"
            >
              {operationDepartment ? (
                <option value={operationDepartment.id}>
                  {operationDepartment.name} ({operationDepartment.code})
                </option>
              ) : (
                <option value="">No matching department found</option>
              )}
            </ResponsiveSelect>
            {editErrors.departmentId && (
              <p className="text-[10px] text-red-600 mt-0.5">{editErrors.departmentId}</p>
            )}
          </div>

          {/* 2. Official Designation * */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Official Designation <span className="text-red-500">*</span>
            </label>
            <ResponsiveSelect
              label="Official Designation"
              value={editForm.designationId}
              disabled={isEditingSuperAdmin}
              onChange={(e) =>
                setEditForm({ ...editForm, designationId: e.target.value })
              }
              required
              className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-[#006837] text-neutral-900"
            >
              {operationExecutiveDesignation ? (
                <option value={operationExecutiveDesignation.id}>
                  {operationExecutiveDesignation.title}
                </option>
              ) : (
                <option value="">No matching designation found</option>
              )}
            </ResponsiveSelect>
            {editErrors.designationId && (
              <p className="text-[10px] text-red-600 mt-0.5">{editErrors.designationId}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* 3. System Role & Access (Permissions) */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              System Role & Access (Permissions)
            </label>
            <ResponsiveSelect
              label="System Role & Access (Permissions)"
              value={editForm.appRoleId}
              disabled={isEditingSuperAdmin}
              onChange={(e) =>
                setEditForm({ ...editForm, appRoleId: e.target.value })
              }
              className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-[#006837] text-neutral-900"
            >
              {operationExecutiveAppRole ? (
                <option value={operationExecutiveAppRole.id}>
                  {operationExecutiveAppRole.name}
                </option>
              ) : (
                <option value="">Operation Executive</option>
              )}
            </ResponsiveSelect>
          </div>

          {/* 4. Role * */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Role {!isEditingSuperAdmin && <span className="text-red-500">*</span>}
            </label>
            {isEditingSuperAdmin ? (
              <ResponsiveSelect
                label="Role"
                value={RoleLevel.SUPER_ADMIN}
                disabled
                className="w-full px-3 py-1.5 text-xs border border-primary-200 rounded-md bg-[#E8F4ED]/60 text-[#004D29] font-semibold"
              >
                <option value={RoleLevel.SUPER_ADMIN}>Super Admin</option>
              </ResponsiveSelect>
            ) : (
              <ResponsiveSelect
                label="Role"
                value={editForm.roleLevel}
                onChange={(e) => {
                  const val = e.target.value;
                  setEditForm({ ...editForm, roleLevel: val });
                  if (val) {
                    setEditErrors((prev) => {
                      const copy = { ...prev };
                      delete copy.roleLevel;
                      return copy;
                    });
                  }
                }}
                placeholder="Select Role"
                required
                className={`w-full px-3 py-1.5 text-xs border rounded-md transition-colors ${editErrors.roleLevel
                    ? "border-red-500 bg-red-50/20 focus:outline-none focus:ring-1 focus:ring-red-400 text-neutral-900"
                    : "border-neutral-200 bg-white focus:outline-none focus:ring-1 focus:ring-[#006837] text-neutral-900"
                  }`}
              >
                <option value="">Select Role</option>
                {EMPLOYEE_ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </ResponsiveSelect>
            )}
            {editErrors.roleLevel && (
              <p className="text-[10px] text-red-600 mt-0.5">{editErrors.roleLevel}</p>
            )}
          </div>
        </div>

        {/* Actual Configured Permissions for Operation Executive */}
        {(() => {
          const perm = getPermissionSummary(
            editForm.appRoleId,
            appRoles,
            operationExecutiveDesignation?.title || selectedEditDesignation?.title || ""
          );
          return (
            <div className={`p-2.5 rounded-md border flex items-start gap-2.5 ${perm.boxColor}`}>
              <ShieldCheck className="w-4 h-4 text-neutral-700 shrink-0 mt-0.5" />
              <div className="text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-neutral-900">Configured Access:</span>
                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${perm.badgeColor}`}>
                    {perm.badge}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-600 mt-0.5 leading-relaxed">
                  {perm.desc}
                </p>
              </div>
            </div>
          );
        })()}
      </div>
    )}

    {/* FLOW C: REGIONAL BRANCH (EXACT 5 REQUESTED FIELDS IN EXACT ORDER) */}
    {editForm.workLocation === "BRANCH" && (
      <div className="space-y-3 pt-1">
        {/* 1. Assigned Branch * */}
        <div>
          <label className="block text-xs font-semibold text-neutral-700 mb-1">
            Assigned Branch <span className="text-red-500">*</span>
          </label>
          <ResponsiveSelect
            label="Assigned Branch"
            value={editForm.branchId}
            disabled={isEditingSuperAdmin}
            searchable
            searchPlaceholder="Search by branch code or name..."
            onChange={(e) => {
              const val = e.target.value;
              setEditForm({ ...editForm, branchId: val });
              if (val) {
                setEditErrors((prev) => {
                  const copy = { ...prev };
                  delete copy.branchId;
                  return copy;
                });
              }
            }}
            placeholder="Select Branch"
            required
            className={`w-full px-3 py-1.5 text-xs border rounded-md transition-colors ${editErrors.branchId
                ? "border-red-500 bg-red-50/20 focus:outline-none focus:ring-1 focus:ring-red-400 text-neutral-900"
                : "border-neutral-200 bg-white focus:outline-none focus:ring-1 focus:ring-[#006837] text-neutral-900"
              }`}
          >
            <option value="">Select Branch</option>
            {allBranches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} - {b.name}
              </option>
            ))}
          </ResponsiveSelect>
          {editErrors.branchId && (
            <p className="text-[10px] text-red-600 mt-0.5">{editErrors.branchId}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* 2. Corporate Department * */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Corporate Department <span className="text-red-500">*</span>
            </label>
            <ResponsiveSelect
              label="Corporate Department"
              value={editForm.departmentId}
              disabled={isEditingSuperAdmin}
              onChange={(e) =>
                setEditForm({ ...editForm, departmentId: e.target.value })
              }
              required
              className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-[#006837] text-neutral-900"
            >
              {operationDepartment ? (
                <option value={operationDepartment.id}>
                  {operationDepartment.name} ({operationDepartment.code})
                </option>
              ) : (
                <option value="">No matching department found</option>
              )}
            </ResponsiveSelect>
            {editErrors.departmentId && (
              <p className="text-[10px] text-red-600 mt-0.5">{editErrors.departmentId}</p>
            )}
          </div>

          {/* 3. Official Designation * */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Official Designation <span className="text-red-500">*</span>
            </label>
            <ResponsiveSelect
              label="Official Designation"
              value={editForm.designationId}
              disabled={isEditingSuperAdmin}
              onChange={(e) =>
                setEditForm({ ...editForm, designationId: e.target.value })
              }
              required
              className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-[#006837] text-neutral-900"
            >
              {operationExecutiveDesignation ? (
                <option value={operationExecutiveDesignation.id}>
                  {operationExecutiveDesignation.title}
                </option>
              ) : (
                <option value="">No matching designation found</option>
              )}
            </ResponsiveSelect>
            {editErrors.designationId && (
              <p className="text-[10px] text-red-600 mt-0.5">{editErrors.designationId}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* 4. System Role & Access (Permissions) */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              System Role & Access (Permissions)
            </label>
            <ResponsiveSelect
              label="System Role & Access (Permissions)"
              value={editForm.appRoleId}
              disabled={isEditingSuperAdmin}
              onChange={(e) =>
                setEditForm({ ...editForm, appRoleId: e.target.value })
              }
              className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-[#006837] text-neutral-900"
            >
              {operationExecutiveAppRole ? (
                <option value={operationExecutiveAppRole.id}>
                  {operationExecutiveAppRole.name}
                </option>
              ) : (
                <option value="">Operation Executive</option>
              )}
            </ResponsiveSelect>
          </div>

          {/* 5. Role * */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Role {!isEditingSuperAdmin && <span className="text-red-500">*</span>}
            </label>
            {isEditingSuperAdmin ? (
              <ResponsiveSelect
                label="Role"
                value={RoleLevel.SUPER_ADMIN}
                disabled
                className="w-full px-3 py-1.5 text-xs border border-primary-200 rounded-md bg-[#E8F4ED]/60 text-[#004D29] font-semibold"
              >
                <option value={RoleLevel.SUPER_ADMIN}>Super Admin</option>
              </ResponsiveSelect>
            ) : (
              <ResponsiveSelect
                label="Role"
                value={editForm.roleLevel}
                onChange={(e) => {
                  const val = e.target.value;
                  setEditForm({ ...editForm, roleLevel: val });
                  if (val) {
                    setEditErrors((prev) => {
                      const copy = { ...prev };
                      delete copy.roleLevel;
                      return copy;
                    });
                  }
                }}
                placeholder="Select Role"
                required
                className={`w-full px-3 py-1.5 text-xs border rounded-md transition-colors ${editErrors.roleLevel
                    ? "border-red-500 bg-red-50/20 focus:outline-none focus:ring-1 focus:ring-red-400 text-neutral-900"
                    : "border-neutral-200 bg-white focus:outline-none focus:ring-1 focus:ring-[#006837] text-neutral-900"
                  }`}
              >
                <option value="">Select Role</option>
                {EMPLOYEE_ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </ResponsiveSelect>
            )}
            {editErrors.roleLevel && (
              <p className="text-[10px] text-red-600 mt-0.5">{editErrors.roleLevel}</p>
            )}
          </div>
        </div>

        {/* Actual Configured Permissions for Operation Executive */}
        {(() => {
          const perm = getPermissionSummary(
            editForm.appRoleId,
            appRoles,
            operationExecutiveDesignation?.title || selectedEditDesignation?.title || ""
          );
          return (
            <div className={`p-2.5 rounded-md border flex items-start gap-2.5 ${perm.boxColor}`}>
              <ShieldCheck className="w-4 h-4 text-neutral-700 shrink-0 mt-0.5" />
              <div className="text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-neutral-900">Configured Access:</span>
                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${perm.badgeColor}`}>
                    {perm.badge}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-600 mt-0.5 leading-relaxed">
                  {perm.desc}
                </p>
              </div>
            </div>
          );
        })()}
      </div>
    )}
      </div>
    )}

    <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
      <button
        type="button"
        onClick={() => setIsEditModalOpen(false)}
        className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-medium"
      >
        Cancel
      </button>
      <button
        type="submit"
        disabled={isPending || isEditingSuperAdmin}
        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#006837] text-white hover:bg-[#004D29] text-xs font-semibold shadow-xs focus:ring-2 focus:ring-[#FFD200] disabled:opacity-50"
      >
        {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
        Save & Execute Transfer
      </button>
    </div>
  </form>
      </Modal >
    </div >
  );
}
