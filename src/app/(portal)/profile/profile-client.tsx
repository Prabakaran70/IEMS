"use client";

import React, { useRef, useState, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Building2,
  Briefcase,
  CalendarDays,
  Camera,
  ChevronRight,
  Mail,
  Loader2,
  MapPin,
  Pencil,
  Phone,
  User,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  updateOwnProfileDetailsAction,
  updateOwnProfilePhotoAction,
} from "@/actions/profile";
import { Modal } from "@/components/ui/modal";
import { MAX_PROFILE_PHOTO_BYTES } from "@/lib/employee-schema";
import { useToast } from "@/components/ui/toast";

export interface EmployeeProfileSettings {
  dob?: string | null;
  pob?: string | null;
  gender?: string | null;
  nationality?: string | null;
  governmentIdType?: string | null;
  governmentIdNumber?: string | null;
  profilePicUrl?: string | null;
  currentAddress?: string | null;
  permanentAddress?: string | null;
  sameAsCurrentAddress?: boolean;
  personalEmail?: string | null;
  personalPhone?: string | null;
  officialPhone?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  emergencyRelationship?: string | null;
  rfidCardNumber?: string | null;
  jobTitle?: string | null;
  reportingManager?: string | null;
  workLocation?: string | null;
  basePay?: string | null;
  allowance?: string | null;
  bankName?: string | null;
  bankAccountNumber?: string | null;
  bankIfsc?: string | null;
  bankAccountHolder?: string | null;
  bankBranch?: string | null;
  educationDegree?: string | null;
  educationInstitution?: string | null;
  educationYear?: string | null;
  educationGrade?: string | null;
  pastCompany?: string | null;
  pastDesignation?: string | null;
  pastExperienceYears?: string | null;
  docResumeName?: string | null;
  docGovtIdName?: string | null;
  docEducationName?: string | null;
  docExperienceName?: string | null;
  maritalStatus?: string | null;
  bloodGroup?: string | null;
  alternatePhone?: string | null;
  alternateEmergencyContactPhone?: string | null;
  emergencyContactAddress?: string | null;
  employmentType?: string | null;
}

interface ProfileClientProps {
  employee: {
    id: string;
    employeeId: string;
    name: string;
    email: string;
    phone: string | null;
    status: string;
    roleLevel: string | null;
    createdAt: Date;
    designation: { title: string; roleLevel: string };
    department: { name: string; code: string } | null;
    branch: {
      name: string;
      code: string;
      cluster: { name: string } | null;
    } | null;
    appRole: { name: string } | null;
    managedCluster: { name: string } | null;
    product: { name: string } | null;
  };
  profile: EmployeeProfileSettings;
}

type ProfileTab = "personal" | "employment" | "contact";

interface ProfileEditForm {
  firstName: string;
  lastName: string;
  dob: string;
  gender: string;
  maritalStatus: string;
  bloodGroup: string;
  profilePicUrl: string;
  personalEmail: string;
  personalPhone: string;
  alternatePhone: string;
  currentAddress: string;
  permanentAddress: string;
  emergencyContactName: string;
  emergencyRelationship: string;
  emergencyContactPhone: string;
  alternateEmergencyContactPhone: string;
  emergencyContactAddress: string;
}

function getProfileEditForm(
  name: string,
  profile: EmployeeProfileSettings,
  profilePicUrl?: string | null
): ProfileEditForm {
  const [firstName = "", ...lastName] = name.trim().split(/\s+/);
  return {
    firstName,
    lastName: lastName.join(" "),
    dob: profile.dob?.slice(0, 10) || "",
    gender: profile.gender || "",
    maritalStatus: profile.maritalStatus || "",
    bloodGroup: profile.bloodGroup || "",
    profilePicUrl: profilePicUrl || "",
    personalEmail: profile.personalEmail || "",
    personalPhone: profile.personalPhone || "",
    alternatePhone: profile.alternatePhone || "",
    currentAddress: profile.currentAddress || "",
    permanentAddress: profile.permanentAddress || "",
    emergencyContactName: profile.emergencyContactName || "",
    emergencyRelationship: profile.emergencyRelationship || "",
    emergencyContactPhone: profile.emergencyContactPhone || "",
    alternateEmergencyContactPhone:
      profile.alternateEmergencyContactPhone || "",
    emergencyContactAddress: profile.emergencyContactAddress || "",
  };
}

function ProfileInput({
  label,
  value,
  onChange,
  type = "text",
  required = false,
  readOnly = false,
  error,
}: {
  label: string;
  value: string;
  onChange?: (value: string) => void;
  type?: "text" | "email" | "tel" | "date";
  required?: boolean;
  readOnly?: boolean;
  error?: string;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-xs font-medium text-[#374151]">
        {label}
        {required && <span className="ml-1 text-red-600">*</span>}
      </span>
      <input
        type={type}
        value={value}
        required={required}
        readOnly={readOnly}
        onChange={(event) => onChange?.(event.target.value)}
        className={`w-full rounded-lg border px-3 py-2 text-sm text-[#111827] outline-none transition focus:border-[#006837] focus:ring-2 focus:ring-[#006837]/10 ${
          readOnly
            ? "border-[#E5E7EB] bg-[#F8FAF9] text-[#6B7280]"
            : "border-[#D1D5DB] bg-white"
        }`}
      />
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  );
}

function ProfileTextarea({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-xs font-medium text-[#374151]">
        {label}
      </span>
      <textarea
        value={value}
        rows={2}
        onChange={(event) => onChange(event.target.value)}
        className="w-full resize-y rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827] outline-none transition focus:border-[#006837] focus:ring-2 focus:ring-[#006837]/10"
      />
    </label>
  );
}

function ProfileSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  const values = value && !options.includes(value) ? [value, ...options] : options;
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-xs font-medium text-[#374151]">
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827] outline-none transition focus:border-[#006837] focus:ring-2 focus:ring-[#006837]/10"
      >
        <option value="">Select {label.toLowerCase()}</option>
        {values.map((option) => (
          <option value={option} key={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

function displayValue(value?: string | boolean | null) {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return value?.trim() || "Not provided";
}

function formatDate(value?: string | Date | null) {
  if (!value) return "Not provided";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "Not provided";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function Field({
  label,
  value,
}: {
  label: string;
  value?: string | boolean | null;
}) {
  return (
    <div className="rounded-lg border border-[#E5E7EB] bg-[#F8FAF9] px-3 py-2.5">
      <p className="text-[10px] font-medium uppercase tracking-wide text-[#6B7280]">
        {label}
      </p>
      <p className="mt-1 wrap-break-word text-xs font-semibold text-[#111827]">
        {displayValue(value)}
      </p>
    </div>
  );
}

function SummaryDetail({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value?: string | null;
  icon: typeof Building2;
}) {
  return (
    <div className="flex min-w-0 items-start gap-2.5">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#006837]" />
      <div className="min-w-0">
        <p className="text-[10px] font-medium uppercase tracking-wide text-[#6B7280]">
          {label}
        </p>
        <p className="mt-0.5 wrap-break-word text-xs font-semibold text-[#111827]">
          {displayValue(value)}
        </p>
      </div>
    </div>
  );
}

export function ProfileClient({ employee, profile }: ProfileClientProps) {
  const [activeTab, setActiveTab] = useState<ProfileTab>("personal");
  const [profilePicUrl, setProfilePicUrl] = useState(profile.profilePicUrl);
  const [photoFeedback, setPhotoFeedback] = useState<string | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editForm, setEditForm] = useState<ProfileEditForm | null>(null);
  const [editFieldErrors, setEditFieldErrors] = useState<Record<string, string>>({});
  const [editError, setEditError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const photoInputRef = useRef<HTMLInputElement>(null);
  const editPhotoInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const { success: notifySuccess, error: notifyError } = useToast();
  const initials = employee.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
  const location =
    employee.branch?.name ||
    employee.branch?.cluster?.name ||
    employee.managedCluster?.name ||
    (profile.workLocation === "ADMIN_OFFICE"
      ? "Admin Office"
      : profile.workLocation === "HEAD_OFFICE"
        ? "Head Office"
        : employee.product?.name);
  const role = employee.appRole?.name || employee.roleLevel || "Not provided";

  function handlePhotoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (
      !["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(
        file.type.toLowerCase()
      )
    ) {
      setPhotoFeedback("Select a JPG, JPEG, PNG, or WEBP image.");
      return;
    }
    if (file.size > MAX_PROFILE_PHOTO_BYTES) {
      setPhotoFeedback("Profile photo must be smaller than 5 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      setPhotoFeedback("Unable to read the selected image. Please try again.");
    };
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setPhotoFeedback("Unable to read the selected image. Please try again.");
        return;
      }

      const photo = reader.result;
      const previousPhoto = profilePicUrl;
      setProfilePicUrl(photo);
      startTransition(async () => {
        try {
          const result = await updateOwnProfilePhotoAction(photo);
          if (!result.success) {
            setProfilePicUrl(previousPhoto);
            setPhotoFeedback(result.error || "Failed to update profile photo.");
            return;
          }
          setPhotoFeedback("Profile photo updated.");
          router.refresh();
        } catch {
          setProfilePicUrl(previousPhoto);
          setPhotoFeedback("Unable to update profile photo. Please try again.");
        }
      });
    };
    reader.readAsDataURL(file);
  }

  function openProfileEditor() {
    setEditForm(getProfileEditForm(employee.name, profile, profilePicUrl));
    setEditFieldErrors({});
    setEditError(null);
    setIsEditOpen(true);
  }

  function updateEditField<K extends keyof ProfileEditForm>(
    key: K,
    value: ProfileEditForm[K]
  ) {
    setEditForm((current) => (current ? { ...current, [key]: value } : current));
    setEditFieldErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function handleEditPhotoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.type.toLowerCase())) {
      setEditError("Select a JPG, JPEG, PNG, or WEBP image.");
      return;
    }
    if (file.size > MAX_PROFILE_PHOTO_BYTES) {
      setEditError("Profile photo must be smaller than 5 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => setEditError("Unable to read the selected image.");
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setEditError("Unable to read the selected image.");
        return;
      }
      updateEditField("profilePicUrl", reader.result);
      setEditError(null);
    };
    reader.readAsDataURL(file);
  }

  function handleProfileSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editForm) return;
    setEditError(null);
    setEditFieldErrors({});

    const submittedProfilePhoto =
      editForm.profilePicUrl && editForm.profilePicUrl !== (profilePicUrl || "")
        ? editForm.profilePicUrl
        : undefined;

    startTransition(async () => {
      try {
        const result = await updateOwnProfileDetailsAction({
          ...editForm,
          profilePicUrl: submittedProfilePhoto,
        });
        if (!result.success) {
          setEditFieldErrors(result.fieldErrors || {});
          setEditError(result.error || "Failed to save profile changes.");
          notifyError("Profile not updated", result.error || "Please review the form and try again.");
          return;
        }

        if (submittedProfilePhoto) {
          setProfilePicUrl(submittedProfilePhoto);
        }
        setIsEditOpen(false);
        notifySuccess("Profile updated", "Your profile changes have been saved.");
        router.refresh();
      } catch {
        setEditError("Unable to save profile changes. Please try again.");
        notifyError("Profile not updated", "Unable to save profile changes. Please try again.");
      }
    });
  }

  const tabs: Array<{ id: ProfileTab; label: string; icon: typeof User }> = [
    { id: "personal", label: "Personal Details", icon: User },
    { id: "employment", label: "Employment Details", icon: Briefcase },
    { id: "contact", label: "Contact & Emergency", icon: Phone },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-3 sm:p-5 lg:p-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-1.5 text-xs text-[#6B7280]">
            <Link href="/dashboard" className="hover:text-[#006837]">
              Dashboard
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="font-medium text-[#374151]">My Profile</span>
          </nav>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            My Profile
          </h1>
          <p className="mt-1 text-sm text-[#6B7280]">
            Manage your personal information, employment details and account security.
          </p>
        </div>
        <span className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full border border-[#D1E8DA] bg-[#F0F8F3] px-3 py-1.5 text-xs font-semibold text-[#006837]">
          <User className="h-3.5 w-3.5" />
          Employee Self-Service
        </span>
      </header>

      <section
        aria-label="Employee profile summary"
        className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm sm:p-6"
      >
        <div className="grid gap-5 md:grid-cols-[auto_minmax(0,1fr)] lg:grid-cols-[auto_minmax(0,1fr)_220px] lg:items-start lg:gap-7">
          <div className="flex items-start gap-4">
            <div className="relative h-24 w-24 shrink-0 sm:h-28 sm:w-28">
              {profilePicUrl ? (
                <Image
                  src={profilePicUrl}
                  alt={`${employee.name} profile`}
                  width={112}
                  height={112}
                  unoptimized
                  className="h-full w-full rounded-2xl border border-[#E5E7EB] object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center rounded-2xl bg-[#E8F4ED] text-2xl font-bold text-[#006837]">
                  {initials}
                </div>
              )}
              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                className="hidden"
                onChange={handlePhotoChange}
                aria-label="Choose a profile photo"
              />
              <button
                type="button"
                title="Change profile photo"
                aria-label="Change profile photo"
                disabled={isPending}
                onClick={() => photoInputRef.current?.click()}
                className="absolute -bottom-2 -right-2 inline-flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-[#006837] text-white shadow-sm transition hover:bg-[#004D29] disabled:cursor-wait disabled:opacity-60"
              >
                <Camera className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-[#111827] sm:text-2xl">
                {employee.name}
              </h2>
              <span
                className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
                  employee.status === "ACTIVE"
                    ? "bg-[#E8F4ED] text-[#006837]"
                    : employee.status === "INACTIVE"
                      ? "bg-[#FEF2F2] text-[#B91C1C]"
                      : "bg-[#FFF7E6] text-[#9A6700]"
                }`}
              >
                {employee.status.replaceAll("_", " ")}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#4B5563]">
              <span className="font-mono font-medium">{employee.employeeId}</span>
              <span className="hidden h-1 w-1 rounded-full bg-[#9CA3AF] sm:inline-block" />
              <span>{employee.designation.title}</span>
              <span className="hidden h-1 w-1 rounded-full bg-[#9CA3AF] sm:inline-block" />
              <span>{role}</span>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
              <SummaryDetail
                label="Department"
                value={employee.department?.name}
                icon={Building2}
              />
              <SummaryDetail
                label="Work Location / Branch"
                value={location}
                icon={MapPin}
              />
              <SummaryDetail
                label="Reporting Manager"
                value={profile.reportingManager}
                icon={User}
              />
              <SummaryDetail
                label="Date of Joining"
                value={formatDate(employee.createdAt)}
                icon={CalendarDays}
              />
              <SummaryDetail
                label="Official Email"
                value={employee.email}
                icon={Mail}
              />
              <SummaryDetail
                label="System Role"
                value={role}
                icon={Briefcase}
              />
            </div>
          </div>

          <aside className="flex justify-end border-t border-[#E5E7EB] pt-4 md:col-span-2 lg:col-span-1 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
            <button
              type="button"
              onClick={openProfileEditor}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#006837] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#004D29]"
            >
              <Pencil className="h-4 w-4" />
              Edit Profile
            </button>
          </aside>
        </div>
        {photoFeedback && (
          <p
            role="status"
            className={`mt-4 text-xs ${
              photoFeedback === "Profile photo updated."
                ? "text-[#006837]"
                : "text-[#B91C1C]"
            }`}
          >
            {photoFeedback}
          </p>
        )}
      </section>

      <div className="flex flex-wrap gap-1 rounded-lg border border-[#E5E7EB] bg-[#F8FAF9] p-1">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-[11px] font-semibold transition-colors ${
              activeTab === id
                ? "bg-white text-[#006837] shadow-xs"
                : "text-[#6B7280] hover:text-[#111827]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {activeTab === "personal" && (
        <section className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <h2 className="text-sm font-bold text-[#111827]">Personal Information</h2>
          <p className="mt-0.5 text-[11px] text-[#6B7280]">
            Identity and personal details
          </p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Employee ID" value={employee.employeeId} />
            <Field label="Full Name" value={employee.name} />
            <Field label="Official Work Email" value={employee.email} />
            <Field label="Date of Birth" value={formatDate(profile.dob)} />
            <Field label="Gender" value={profile.gender} />
            <Field label="Marital Status" value={profile.maritalStatus} />
            <Field label="Blood Group" value={profile.bloodGroup} />
            <Field label="Nationality" value={profile.nationality} />
            <Field label="Place of Birth" value={profile.pob} />
            <Field label="Government ID Type" value={profile.governmentIdType} />
            <Field label="Government ID Number" value={profile.governmentIdNumber} />
          </div>
        </section>
      )}

      {activeTab === "employment" && (
        <section className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <h2 className="text-sm font-bold text-[#111827]">Employment Details</h2>
          <p className="mt-0.5 text-[11px] text-[#6B7280]">
            Role, placement, and employment status
          </p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Employee ID" value={employee.employeeId} />
            <Field label="Designation" value={employee.designation.title} />
            <Field label="Department" value={employee.department?.name} />
            <Field label="Branch" value={employee.branch?.name} />
            <Field label="Reporting Manager" value={profile.reportingManager} />
            <Field label="Job Title" value={profile.jobTitle} />
            <Field label="Employment Type" value={profile.employmentType} />
            <Field
              label="Work Location"
              value={
                profile.workLocation ||
                (employee.branch ? "BRANCH" : "HEAD_OFFICE")
              }
            />
            <Field label="Employment Status" value={employee.status} />
            <Field label="Joining Date" value={formatDate(employee.createdAt)} />
            <Field label="System Role" value={employee.appRole?.name || employee.roleLevel} />
          </div>
        </section>
      )}

      {activeTab === "contact" && (
        <section className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <h2 className="text-sm font-bold text-[#111827]">Contact & Emergency</h2>
          <p className="mt-0.5 text-[11px] text-[#6B7280]">
            Communication channels and emergency contact
          </p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Personal Email Address" value={profile.personalEmail} />
            <Field label="Personal Mobile Phone" value={profile.personalPhone} />
            <Field label="Alternate Mobile Phone" value={profile.alternatePhone} />
            <Field label="Official Phone Number" value={employee.phone || profile.officialPhone} />
            <Field label="Emergency Contact Name" value={profile.emergencyContactName} />
            <Field label="Emergency Contact Number" value={profile.emergencyContactPhone} />
            <Field
              label="Alternate Emergency Contact Number"
              value={profile.alternateEmergencyContactPhone}
            />
            <Field label="Relationship" value={profile.emergencyRelationship} />
            <Field
              label="Emergency Contact Address"
              value={profile.emergencyContactAddress}
            />
            <Field label="Current Residential Address" value={profile.currentAddress} />
            <Field label="Permanent Address" value={profile.permanentAddress} />
            <Field
              label="Same as Current Residential Address"
              value={profile.sameAsCurrentAddress}
            />
          </div>
        </section>
      )}

      {isEditOpen && editForm && (
        <Modal
          isOpen={isEditOpen}
          onClose={() => {
            if (!isPending) setIsEditOpen(false);
          }}
          title="Edit Profile"
          description="Update your personal and contact information."
          maxWidth="max-w-4xl"
        >
          <form onSubmit={handleProfileSave} className="space-y-5">
            {editError && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {editError}
              </p>
            )}

            <section className="space-y-4">
              <h4 className="flex items-center gap-2 text-sm font-bold text-[#111827]">
                <User className="h-4 w-4 text-[#006837]" />
                Personal Details
              </h4>
              <div className="flex items-center gap-4 rounded-lg border border-[#E5E7EB] bg-[#F8FAF9] p-3">
                <div className="relative h-20 w-20 shrink-0">
                  {editForm.profilePicUrl ? (
                    <Image
                      src={editForm.profilePicUrl}
                      alt={`${employee.name} profile preview`}
                      width={80}
                      height={80}
                      unoptimized
                      className="h-20 w-20 rounded-xl border border-[#E5E7EB] object-cover"
                    />
                  ) : (
                    <div className="flex h-20 w-20 items-center justify-center rounded-xl bg-[#E8F4ED] text-xl font-bold text-[#006837]">
                      {initials}
                    </div>
                  )}
                  <input
                    ref={editPhotoInputRef}
                    type="file"
                    accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                    className="hidden"
                    onChange={handleEditPhotoChange}
                    aria-label="Choose a new profile photo"
                  />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#111827]">
                    Profile Photo
                  </p>
                  <p className="mt-0.5 text-xs text-[#6B7280]">
                    JPG, JPEG, PNG or WEBP. Maximum 5 MB.
                  </p>
                  <button
                    type="button"
                    onClick={() => editPhotoInputRef.current?.click()}
                    disabled={isPending}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-3 py-1.5 text-xs font-semibold text-[#374151] hover:border-[#006837] hover:text-[#006837] disabled:opacity-60"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Choose Photo
                  </button>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <ProfileInput
                  label="First Name"
                  value={editForm.firstName}
                  required
                  error={editFieldErrors.firstName}
                  onChange={(value) => updateEditField("firstName", value)}
                />
                <ProfileInput
                  label="Last Name"
                  value={editForm.lastName}
                  error={editFieldErrors.lastName}
                  onChange={(value) => updateEditField("lastName", value)}
                />
                <ProfileInput
                  label="Date of Birth"
                  value={editForm.dob}
                  type="date"
                  error={editFieldErrors.dob}
                  onChange={(value) => updateEditField("dob", value)}
                />
                <ProfileSelect
                  label="Gender"
                  value={editForm.gender}
                  options={["Female", "Male", "Non-binary", "Other", "Prefer not to say"]}
                  onChange={(value) => updateEditField("gender", value)}
                />
                <ProfileSelect
                  label="Marital Status"
                  value={editForm.maritalStatus}
                  options={["Single", "Married", "Divorced", "Widowed"]}
                  onChange={(value) => updateEditField("maritalStatus", value)}
                />
                <ProfileSelect
                  label="Blood Group"
                  value={editForm.bloodGroup}
                  options={["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]}
                  onChange={(value) => updateEditField("bloodGroup", value)}
                />
              </div>
            </section>

            <section className="space-y-4 border-t border-[#E5E7EB] pt-5">
              <h4 className="flex items-center gap-2 text-sm font-bold text-[#111827]">
                <Briefcase className="h-4 w-4 text-[#006837]" />
                Employee Details
              </h4>
              <p className="text-xs text-[#6B7280]">
                Employment and administrative details are read-only here.
              </p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <ProfileInput label="Employee ID" value={employee.employeeId} readOnly />
                <ProfileInput label="Designation" value={employee.designation.title} readOnly />
                <ProfileInput
                  label="Department"
                  value={displayValue(employee.department?.name)}
                  readOnly
                />
                <ProfileInput
                  label="Branch / Location"
                  value={displayValue(location)}
                  readOnly
                />
                <ProfileInput
                  label="Reporting Manager"
                  value={displayValue(profile.reportingManager)}
                  readOnly
                />
                <ProfileInput
                  label="Employment Type"
                  value={displayValue(profile.employmentType)}
                  readOnly
                />
                <ProfileInput label="Joining Date" value={formatDate(employee.createdAt)} readOnly />
                <ProfileInput label="Employment Status" value={employee.status.replaceAll("_", " ")} readOnly />
              </div>
            </section>

            <section className="space-y-4 border-t border-[#E5E7EB] pt-5">
              <h4 className="flex items-center gap-2 text-sm font-bold text-[#111827]">
                <Phone className="h-4 w-4 text-[#006837]" />
                Contact &amp; Emergency Details
              </h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <ProfileInput
                  label="Personal Email"
                  type="email"
                  value={editForm.personalEmail}
                  error={editFieldErrors.personalEmail}
                  onChange={(value) => updateEditField("personalEmail", value)}
                />
                <ProfileInput
                  label="Official Email"
                  type="email"
                  value={employee.email}
                  readOnly
                />
                <ProfileInput
                  label="Mobile Number"
                  type="tel"
                  value={editForm.personalPhone}
                  error={editFieldErrors.personalPhone}
                  onChange={(value) => updateEditField("personalPhone", value)}
                />
                <ProfileInput
                  label="Alternate Mobile Number"
                  type="tel"
                  value={editForm.alternatePhone}
                  error={editFieldErrors.alternatePhone}
                  onChange={(value) => updateEditField("alternatePhone", value)}
                />
                <ProfileTextarea
                  label="Current Address"
                  value={editForm.currentAddress}
                  onChange={(value) => updateEditField("currentAddress", value)}
                />
                <ProfileTextarea
                  label="Permanent Address"
                  value={editForm.permanentAddress}
                  onChange={(value) => updateEditField("permanentAddress", value)}
                />
                <ProfileInput
                  label="Emergency Contact Name"
                  value={editForm.emergencyContactName}
                  error={editFieldErrors.emergencyContactName}
                  onChange={(value) => updateEditField("emergencyContactName", value)}
                />
                <ProfileInput
                  label="Relationship"
                  value={editForm.emergencyRelationship}
                  error={editFieldErrors.emergencyRelationship}
                  onChange={(value) => updateEditField("emergencyRelationship", value)}
                />
                <ProfileInput
                  label="Emergency Contact Phone"
                  type="tel"
                  value={editForm.emergencyContactPhone}
                  error={editFieldErrors.emergencyContactPhone}
                  onChange={(value) => updateEditField("emergencyContactPhone", value)}
                />
                <ProfileInput
                  label="Alternate Emergency Contact Number"
                  type="tel"
                  value={editForm.alternateEmergencyContactPhone}
                  error={editFieldErrors.alternateEmergencyContactPhone}
                  onChange={(value) =>
                    updateEditField("alternateEmergencyContactPhone", value)
                  }
                />
                <ProfileTextarea
                  label="Emergency Contact Address"
                  value={editForm.emergencyContactAddress}
                  onChange={(value) =>
                    updateEditField("emergencyContactAddress", value)
                  }
                />
              </div>
            </section>

            <div className="flex flex-col-reverse gap-2 border-t border-[#E5E7EB] pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setIsEditOpen(false)}
                disabled={isPending}
                className="rounded-lg border border-[#D1D5DB] px-4 py-2 text-sm font-semibold text-[#374151] hover:bg-[#F8FAF9] disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#006837] px-4 py-2 text-sm font-semibold text-white hover:bg-[#004D29] disabled:cursor-wait disabled:opacity-60"
              >
                {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {isPending ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
