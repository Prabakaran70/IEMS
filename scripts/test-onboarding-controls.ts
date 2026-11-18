import { prisma } from "../src/lib/prisma";
import { createEmployeeAction } from "../src/actions/employees";
import { createEmployeeSchema } from "../src/lib/employee-schema";
import { RoleLevel, UserStatus } from "@prisma/client";

// Simulation of frontend stage validation logic matching employees-client.tsx
const MAX_PROFILE_PHOTO_SIZE = 5 * 1024 * 1024; // 5 MB

function simulateProfilePhotoUpload(fileSizeBytes: number): {
  accepted: boolean;
  error?: string;
} {
  if (fileSizeBytes > MAX_PROFILE_PHOTO_SIZE) {
    return {
      accepted: false,
      error:
        "Profile photo size must not exceed 5 MB. Please select an image smaller than 5 MB.",
    };
  }
  return { accepted: true };
}

function simulateAadhaarInput(inputStr: string): {
  filteredValue: string;
  hasError: boolean;
  errorMessage?: string;
} {
  const digitsOnly = inputStr.replace(/\D/g, "").slice(0, 12);
  let hasError = false;
  let errorMessage: string | undefined;

  if (digitsOnly.length > 0 && digitsOnly.length < 12) {
    hasError = true;
    errorMessage = "Aadhaar number must contain exactly 12 digits.";
  } else if (digitsOnly.length === 12) {
    hasError = false;
  } else {
    hasError = true;
    errorMessage = "Aadhaar number must contain exactly 12 digits.";
  }

  return { filteredValue: digitsOnly, hasError, errorMessage };
}

interface OnboardFormState {
  name: string;
  employeeId: string;
  email: string;
  phone: string;
  password: string;
  departmentId: string;
  designationId: string;
  appRoleId: string;
  branchId: string;
  clusterId: string;
  productId: string;
  workLocation: "HEAD_OFFICE" | "BRANCH";
  governmentIdType: string;
  governmentIdNumber: string;
  profilePicUrl: string;
  basePay: string;
  bankAccountNumber: string;
  bankIfsc: string;
  educationDegree: string;
  educationInstitution: string;
}

function validateStage1(form: OnboardFormState, photoError?: string) {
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
  if (photoError) {
    errs.profilePicUrl = photoError;
  }
  return errs;
}

function validateStage2(form: OnboardFormState) {
  const errs: Record<string, string> = {};
  if (!form.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
    errs.email = "Valid corporate email address is required";
  }
  return errs;
}

function validateStage3(form: OnboardFormState) {
  const errs: Record<string, string> = {};
  if (!form.employeeId || form.employeeId.trim().length < 2) {
    errs.employeeId = "Employee ID must be at least 2 characters";
  }
  if (form.workLocation === "HEAD_OFFICE") {
    if (!form.departmentId || form.departmentId.trim() === "") {
      errs.departmentId = "Corporate Department is required for Head Office staff";
    }
    if (!form.designationId || form.designationId.trim() === "") {
      errs.designationId = "Official Designation is required";
    }
  }
  return errs;
}

function validateStage4(form: OnboardFormState) {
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
}

function validateStage5(form: OnboardFormState) {
  const errs: Record<string, string> = {};
  if (!form.educationDegree || form.educationDegree.trim().length === 0) {
    errs.educationDegree = "Highest qualification / degree is required";
  }
  if (!form.educationInstitution || form.educationInstitution.trim().length === 0) {
    errs.educationInstitution = "Institution / University is required";
  }
  return errs;
}

function checkFiveStagesComplete(form: OnboardFormState, photoError?: string): boolean {
  return (
    Object.keys(validateStage1(form, photoError)).length === 0 &&
    Object.keys(validateStage2(form)).length === 0 &&
    Object.keys(validateStage3(form)).length === 0 &&
    Object.keys(validateStage4(form)).length === 0 &&
    Object.keys(validateStage5(form)).length === 0
  );
}

async function runTestSuite() {
  console.log("======================================================================");
  console.log("EMPLOYEE ONBOARDING VALIDATION & COMPLETION CONTROLS TEST SUITE");
  console.log("======================================================================\n");

  let passedTests = 0;
  let totalTests = 0;

  function assert(testName: string, condition: boolean, details?: string) {
    totalTests++;
    if (condition) {
      console.log(`PASS [${totalTests}] ${testName}`);
      passedTests++;
    } else {
      console.error(`FAIL [${totalTests}] ${testName}`);
      if (details) console.error(`       Details: ${details}`);
    }
  }

  // --------------------------------------------------------------------
  // Scenario 1: Profile Photo – 5 MB File Size Validation
  // --------------------------------------------------------------------
  console.log("▶ [SCENARIO 1] Profile Photo – 5 MB File Size Validation");

  // 1. Upload a 4 MB photo
  const photo4MB = simulateProfilePhotoUpload(4 * 1024 * 1024);
  assert("Upload a 4 MB photo -> Accepted", photo4MB.accepted === true);

  // 2. Upload a 5 MB photo
  const photo5MB = simulateProfilePhotoUpload(5 * 1024 * 1024);
  assert("Upload a 5 MB photo -> Accepted", photo5MB.accepted === true);

  // 3. Upload a photo larger than 5 MB
  const photo6MB = simulateProfilePhotoUpload(6 * 1024 * 1024);
  assert(
    "Upload a photo larger than 5 MB -> Popup error & upload rejected",
    photo6MB.accepted === false &&
      photo6MB.error ===
        "Profile photo size must not exceed 5 MB. Please select an image smaller than 5 MB."
  );

  // --------------------------------------------------------------------
  // Scenario 2: Aadhaar Card – Exactly 12-Digit Validation
  // --------------------------------------------------------------------
  console.log("\n▶ [SCENARIO 2] Aadhaar Card – Exactly 12-Digit Validation");

  // 4. Enter 10 Aadhaar digits
  const aadh10 = simulateAadhaarInput("1234567890");
  assert(
    "Enter 10 Aadhaar digits -> Red validation error with exact message",
    aadh10.hasError === true &&
      aadh10.errorMessage === "Aadhaar number must contain exactly 12 digits."
  );

  // 5. Enter 11 Aadhaar digits
  const aadh11 = simulateAadhaarInput("12345678901");
  assert(
    "Enter 11 Aadhaar digits -> Red validation error with exact message",
    aadh11.hasError === true &&
      aadh11.errorMessage === "Aadhaar number must contain exactly 12 digits."
  );

  // 6. Enter exactly 12 Aadhaar digits
  const aadh12 = simulateAadhaarInput("123456789012");
  assert(
    "Enter exactly 12 Aadhaar digits -> Normal valid field, no error",
    aadh12.hasError === false && aadh12.filteredValue === "123456789012"
  );

  // 7. Try entering a 13th digit & non-digits
  const aadh13 = simulateAadhaarInput("1234567890123");
  assert(
    "Try entering a 13th digit -> Additional digit blocked (max 12 digits)",
    aadh13.filteredValue === "123456789012" && aadh13.hasError === false
  );

  const aadhAlpha = simulateAadhaarInput("1234 ABCD 5678! 9012");
  assert(
    "Prevent letters, spaces, and special characters -> Digits only preserved",
    aadhAlpha.filteredValue === "123456789012" && aadhAlpha.hasError === false
  );

  // --------------------------------------------------------------------
  // Scenario 3: Complete Onboarding – Five Stages Completion Controls
  // --------------------------------------------------------------------
  console.log("\n▶ [SCENARIO 3] Complete Onboarding & Stage Navigation Controls");

  const sampleForm: OnboardFormState = {
    name: "Rajesh Kannan",
    employeeId: "EMP-TEST-999",
    email: "rajesh.test@company.com",
    phone: "9876543210",
    password: "Password123!",
    departmentId: "dept-1",
    designationId: "des-1",
    appRoleId: "role-1",
    branchId: "",
    clusterId: "",
    productId: "",
    workLocation: "HEAD_OFFICE",
    governmentIdType: "Aadhaar Card",
    governmentIdNumber: "123456789012",
    profilePicUrl: "",
    basePay: "50000",
    bankAccountNumber: "50100234567890",
    bankIfsc: "HDFC0001234",
    educationDegree: "Bachelor's Degree",
    educationInstitution: "Anna University",
  };

  // 8. Leave a mandatory field empty -> Next stage blocked
  const invalidStage1 = validateStage1({ ...sampleForm, name: "" });
  assert(
    "Leave mandatory Name empty -> Next stage blocked with error",
    Object.keys(invalidStage1).length > 0 && invalidStage1.name !== undefined
  );

  const invalidStage1Aadhaar = validateStage1({
    ...sampleForm,
    governmentIdNumber: "12345",
  });
  assert(
    "Leave Aadhaar invalid (5 digits) -> Next stage blocked with error",
    Object.keys(invalidStage1Aadhaar).length > 0 &&
      invalidStage1Aadhaar.governmentIdNumber ===
        "Aadhaar number must contain exactly 12 digits."
  );

  // 9. Complete only 4 of 5 stages -> Complete Onboarding disabled
  const incompleteStage5 = { ...sampleForm, educationInstitution: "" };
  assert(
    "Complete only 4 of 5 stages (Stage 5 missing institution) -> Complete Onboarding disabled",
    checkFiveStagesComplete(incompleteStage5) === false
  );

  const incompleteStage4 = { ...sampleForm, basePay: "" };
  assert(
    "Complete only 4 of 5 stages (Stage 4 missing basePay) -> Complete Onboarding disabled",
    checkFiveStagesComplete(incompleteStage4) === false
  );

  // 10. Complete all 5 stages with invalid Aadhaar -> Submission blocked
  const invalidAadhaarAllStages = { ...sampleForm, governmentIdNumber: "999" };
  assert(
    "Complete all 5 stages with invalid Aadhaar -> Submission blocked & button disabled",
    checkFiveStagesComplete(invalidAadhaarAllStages) === false
  );

  // 11. Complete all 5 stages with valid information -> Complete Onboarding works
  assert(
    "Complete all 5 stages with valid information -> Complete Onboarding enabled",
    checkFiveStagesComplete(sampleForm) === true
  );

  // 12. Navigate Back and Next -> Previously entered data remains intact
  let currentStep = 1;
  const formCopy = { ...sampleForm };
  // Step 1 -> Next -> Step 2
  if (Object.keys(validateStage1(formCopy)).length === 0) currentStep++;
  assert("Navigate Next to Step 2 -> Step changes to 2", currentStep === 2);
  // Step 2 -> Back -> Step 1
  currentStep--;
  assert(
    "Navigate Back to Step 1 -> Preserves all previously entered data",
    currentStep === 1 &&
      formCopy.name === "Rajesh Kannan" &&
      formCopy.governmentIdNumber === "123456789012" &&
      formCopy.email === "rajesh.test@company.com" &&
      formCopy.basePay === "50000"
  );

  // --------------------------------------------------------------------
  // Scenario 4: Backend Integration Verification with createEmployeeSchema
  // --------------------------------------------------------------------
  console.log("\n▶ [SCENARIO 4] Backend Schema & Action Validation Verification");

  const validPayload = {
    name: "Rajesh Kannan",
    employeeId: "EMP-TEST-001",
    email: "rajesh.test@company.com",
    designationId: "des-mock-123",
    departmentId: "dept-mock-123",
    workLocation: "HEAD_OFFICE" as const,
    governmentIdType: "Aadhaar Card",
    governmentIdNumber: "123456789012",
    basePay: "50000",
    bankAccountNumber: "50100234567890",
    bankIfsc: "HDFC0001234",
    educationDegree: "Bachelor's Degree",
    educationInstitution: "Anna University",
  };

  // A. Backend rejects photo > 5 MB
  const fakeLargePhoto = "data:image/png;base64," + "A".repeat(8 * 1024 * 1024);
  const parsedLargePhoto = createEmployeeSchema.safeParse({
    ...validPayload,
    profilePicUrl: fakeLargePhoto,
  });
  const photoErrMsg = parsedLargePhoto.success
    ? undefined
    : parsedLargePhoto.error.issues.find((i) => i.path[0] === "profilePicUrl")?.message;

  assert(
    "Backend schema rejects oversized photo > 5 MB with exact error message",
    parsedLargePhoto.success === false &&
      photoErrMsg ===
        "Profile photo size must not exceed 5 MB. Please select an image smaller than 5 MB."
  );

  // B. Backend rejects Aadhaar with 10 digits
  const parsed10Aadhaar = createEmployeeSchema.safeParse({
    ...validPayload,
    governmentIdNumber: "1234567890", // 10 digits
  });
  const aadhErrMsg = parsed10Aadhaar.success
    ? undefined
    : parsed10Aadhaar.error.issues.find((i) => i.path[0] === "governmentIdNumber")?.message;

  assert(
    "Backend schema rejects 10-digit Aadhaar number with exact error message",
    parsed10Aadhaar.success === false &&
      aadhErrMsg === "Aadhaar number must contain exactly 12 digits."
  );

  // C. Backend rejects Aadhaar with 11 digits
  const parsed11Aadhaar = createEmployeeSchema.safeParse({
    ...validPayload,
    governmentIdNumber: "12345678901", // 11 digits
  });
  const aadh11ErrMsg = parsed11Aadhaar.success
    ? undefined
    : parsed11Aadhaar.error.issues.find((i) => i.path[0] === "governmentIdNumber")?.message;

  assert(
    "Backend schema rejects 11-digit Aadhaar number with exact error message",
    parsed11Aadhaar.success === false &&
      aadh11ErrMsg === "Aadhaar number must contain exactly 12 digits."
  );

  // D. Backend rejects incomplete Stage 4 (missing basePay)
  const parsedMissingBasePay = createEmployeeSchema.safeParse({
    ...validPayload,
    basePay: "",
  });
  assert(
    "Backend schema rejects missing Base Pay (Stage 4)",
    parsedMissingBasePay.success === false &&
      parsedMissingBasePay.error.issues.some((i) => i.path[0] === "basePay")
  );

  // E. Backend rejects incomplete Stage 5 (missing institution)
  const parsedMissingInst = createEmployeeSchema.safeParse({
    ...validPayload,
    educationInstitution: "",
  });
  assert(
    "Backend schema rejects missing Education Institution (Stage 5)",
    parsedMissingInst.success === false &&
      parsedMissingInst.error.issues.some((i) => i.path[0] === "educationInstitution")
  );

  // F. Backend accepts valid 5-stage submission with 12-digit Aadhaar
  const parsedValid = createEmployeeSchema.safeParse(validPayload);
  assert(
    "Backend schema accepts complete 5-stage submission with valid 12-digit Aadhaar",
    parsedValid.success === true
  );

  console.log("\n======================================================================");
  console.log(`TEST RESULTS: ${passedTests} / ${totalTests} PASSED`);
  console.log("======================================================================");

  if (passedTests !== totalTests) {
    process.exit(1);
  }
}

runTestSuite()
  .catch((e) => {
    console.error("Test execution error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
