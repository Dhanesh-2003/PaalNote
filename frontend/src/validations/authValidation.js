const MOBILE_REGEX = /^[6-9]\d{9}$/;
const PINCODE_REGEX = /^\d{6}$/;
const ACCOUNT_REGEX = /^\d{9,18}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const extractTenDigits = (raw) => {
  const digits = String(raw || "").replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
};

export const validateMobileNumber = (raw) => {
  const ten = extractTenDigits(raw);
  if (!MOBILE_REGEX.test(ten)) {
    return "Enter a valid 10-digit Indian mobile number (starting with 6-9)";
  }
  return null;
};

export const validateFarmerOtpLogin = ({ mobileNumber, otp }) => {
  const mobileErr = validateMobileNumber(mobileNumber);
  if (mobileErr) return mobileErr;
  if (!String(otp || "").trim() || String(otp).trim().length < 4) {
    return "Enter the SMS OTP sent to your mobile number";
  }
  return null;
};

export const validateCredentialsLogin = ({ username, password }) => {
  if (!String(username || "").trim() || String(username).trim().length < 3) {
    return "Username must be at least 3 characters";
  }
  if (!String(password || "") || String(password).length < 4) {
    return "Password must be at least 4 characters";
  }
  return null;
};

export const validateMilkmanRegister = (reg, mobileVerificationToken) => {
  if (!mobileVerificationToken) return "Please verify your mobile number via SMS OTP first";
  if (!reg.name || reg.name.trim().length < 2) return "Full Name is required";
  if (!reg.businessName || reg.businessName.trim().length < 2) return "Business / Dairy Name is required";
  if (!EMAIL_REGEX.test(String(reg.email || "").trim())) return "Enter a valid Email Address";
  if (!reg.village || reg.village.trim().length < 2) return "Village name is required";
  if (!reg.state) return "Please select a State";
  if (!reg.district) return "Please select a District";
  if (!PINCODE_REGEX.test(String(reg.pincode || "").trim())) return "Enter a valid 6-digit Pincode";
  if (!reg.accountHolderName || reg.accountHolderName.trim().length < 2) return "Account Holder Name is required";
  if (!ACCOUNT_REGEX.test(String(reg.accountNumber || "").trim())) return "Bank Account Number must be 9-18 digits";
  return null;
};

export const validateFarmerRegister = (reg, mobileVerificationToken) => {
  if (!mobileVerificationToken) return "Please verify your mobile number via SMS OTP first";
  if (!reg.milkmanId) return "Please select your Milkman";
  if (!reg.farmerName || reg.farmerName.trim().length < 2) return "Farmer Name is required";
  if (reg.email && !EMAIL_REGEX.test(String(reg.email).trim())) return "Enter a valid Email Address";
  if (!reg.village || reg.village.trim().length < 2) return "Village name is required";
  if (!reg.state) return "Please select a State";
  if (!reg.district) return "Please select a District";
  if (!PINCODE_REGEX.test(String(reg.pincode || "").trim())) return "Enter a valid 6-digit Pincode";
  if (Number(reg.cows) < 0 || Number(reg.goats) < 0 || Number(reg.buffaloes) < 0) {
    return "Animal counts cannot be negative";
  }
  if (reg.accountNumber && !ACCOUNT_REGEX.test(String(reg.accountNumber).trim())) {
    return "Bank Account Number must be 9-18 digits";
  }
  return null;
};
