import { validateMobileNumber } from "./authValidation";

const PINCODE_REGEX = /^\d{6}$/;

export const validateCreateFarmer = (f) => {
  if (!f.farmerName || f.farmerName.trim().length < 2) return "Farmer Name must be at least 2 characters";
  const mobileErr = validateMobileNumber(f.mobileNumber);
  if (mobileErr) return mobileErr;
  if (!f.village || f.village.trim().length < 2) return "Village is required";
  if (!f.state) return "Please select a State";
  if (!f.district) return "Please select a District";
  if (!PINCODE_REGEX.test(String(f.pincode || "").trim())) return "Enter a valid 6-digit Pincode";
  return null;
};

export const validateFarmerProfile = (prof) => {
  if (!prof.farmerName || prof.farmerName.trim().length < 2) return "Farmer Name is required";
  if (prof.accountNumber && !/^\d{9,18}$/.test(String(prof.accountNumber).trim())) {
    return "Bank Account Number must be 9-18 digits";
  }
  return null;
};
