import { z } from "zod";

export const sendOtpSchema = z.object({
  mobileNumber: z.string().min(10, "Enter a valid 10-digit mobile number"),
  purpose: z.enum(["FARMER_LOGIN", "MILKMAN_REGISTER", "FARMER_REGISTER"]),
});

export const verifyRegOtpSchema = z.object({
  mobileNumber: z.string().min(10, "Enter a valid 10-digit mobile number"),
  otp: z.string().min(4).max(8),
  purpose: z.enum(["MILKMAN_REGISTER", "FARMER_REGISTER"]).optional().default("MILKMAN_REGISTER"),
});

export const loginSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters"),
  password: z.string().min(4, "Password must be at least 4 characters"),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(4, "Current password is required"),
  newPassword: z.string().min(6, "New password must be at least 6 characters"),
});

export const farmerLoginSchema = z.object({
  mobileNumber: z.string().min(10, "Enter a valid 10-digit mobile number"),
  otp: z.string().min(4).max(8),
});

const addressSchema = z.object({
  street: z.string().optional().default(""),
  village: z.string().min(2, "Village is required"),
  district: z.string().min(2, "District is required"),
  state: z.string().min(2, "State is required"),
  pincode: z.string().regex(/^\d{6}$/, "Valid 6-digit pincode required"),
});

const bankDetailsSchema = z.object({
  accountHolderName: z.string().min(2, "Account holder name is required"),
  accountNumber: z.string().regex(/^\d{9,18}$/, "Valid account number (9-18 digits) required"),
  ifscCode: z.string().optional().default(""),
  bankName: z.string().optional().default(""),
  upiId: z.string().optional().default(""),
});

export const milkmanRegisterSchema = z.object({
  mobileVerificationToken: z.string().min(20),
  name: z.string().min(2).max(100),
  businessName: z.string().min(2).max(150),
  email: z.string().email("Enter a valid email address"),
  address: addressSchema,
  bankDetails: bankDetailsSchema,
});

export const farmerRegisterSchema = z.object({
  mobileVerificationToken: z.string().min(20),
  milkmanId: z.string().min(10, "Please select your Milkman"),
  farmerName: z.string().min(2).max(100),
  email: z.string().email().optional().or(z.literal("")),
  address: addressSchema,
  animalCounts: z
    .object({
      cows: z.coerce.number().min(0).default(0),
      buffaloes: z.coerce.number().min(0).default(0),
      goats: z.coerce.number().min(0).default(0),
    })
    .optional()
    .default({ cows: 0, buffaloes: 0, goats: 0 }),
  expectedBillCycle: z.enum(["WEEKLY", "EVERY_10_DAYS", "EVERY_15_DAYS", "MONTHLY"]).default("MONTHLY"),
  bankDetails: bankDetailsSchema.optional().default({}),
});
