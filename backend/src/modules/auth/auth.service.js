import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { checkSmsVerification, sendSmsVerification } from "../../config/twilio.js";
import { ApiError } from "../../utils/ApiError.js";
import { User } from "../user/userModel.js";
import { Milkman } from "../user/milkmen/milkmenModels.js";
import { Farmer } from "../user/farmer/farmerModels.js";

export const normalizeIndianMobile = (raw) => {
  const digits = String(raw || "").replace(/\D/g, "");
  const ten = digits.length > 10 ? digits.slice(-10) : digits;
  if (!/^[6-9]\d{9}$/.test(ten)) {
    throw new ApiError(400, "Enter a valid 10-digit Indian mobile number");
  }
  return `+91${ten}`;
};

const signToken = (payload, expiresIn = env.JWT_EXPIRES_IN) =>
  jwt.sign(payload, env.JWT_SECRET, { expiresIn });

export const listActiveMilkmenForRegistration = async () => {
  return Milkman.find({ status: "ACTIVE" })
    .select("_id name businessName milkmanCode address.district address.state")
    .sort({ name: 1 })
    .lean();
};

export const sendMobileOtp = async ({ mobileNumber, purpose }) => {
  const normalizedMobile = normalizeIndianMobile(mobileNumber);

  if (purpose === "FARMER_LOGIN") {
    const farmer = await Farmer.findOne({ mobileNumber: normalizedMobile }).lean();
    if (!farmer) {
      throw new ApiError(403, "Mobile number is not registered as a Farmer. Please register first.");
    }
    if (farmer.status !== "ACTIVE") {
      throw new ApiError(403, `Farmer account is ${farmer.status}. Only Milkman-approved farmers can log in.`);
    }
  } else if (purpose === "MILKMAN_REGISTER") {
    const existing = await Milkman.findOne({ phone: normalizedMobile }).lean();
    if (existing) {
      throw new ApiError(409, "A Milkman account with this mobile number already exists");
    }
  } else if (purpose === "FARMER_REGISTER") {
    const existing = await Farmer.findOne({ mobileNumber: normalizedMobile }).lean();
    if (existing) {
      throw new ApiError(409, "A Farmer account with this mobile number already exists");
    }
  }

  const sms = await sendSmsVerification(normalizedMobile);
  return {
    mobileNumber: normalizedMobile,
    purpose,
    status: sms.status,
  };
};

export const verifyRegistrationMobileOtp = async ({ mobileNumber, otp, purpose = "MILKMAN_REGISTER" }) => {
  const normalizedMobile = normalizeIndianMobile(mobileNumber);
  await checkSmsVerification(normalizedMobile, otp);

  const mobileVerificationToken = signToken(
    {
      mobileNumber: normalizedMobile,
      purpose,
    },
    "15m"
  );

  return {
    verified: true,
    mobileNumber: normalizedMobile,
    mobileVerificationToken,
  };
};

export const registerMilkman = async (payload) => {
  let decoded;
  try {
    decoded = jwt.verify(payload.mobileVerificationToken, env.JWT_SECRET);
  } catch {
    throw new ApiError(400, "Mobile verification expired or invalid. Please verify OTP again.");
  }

  if (decoded.purpose !== "MILKMAN_REGISTER" || !decoded.mobileNumber) {
    throw new ApiError(400, "Invalid mobile verification token");
  }

  const mobileNumber = normalizeIndianMobile(decoded.mobileNumber);
  const email = payload.email.trim().toLowerCase();

  const [existingPhone, existingEmail] = await Promise.all([
    Milkman.findOne({ phone: mobileNumber }).lean(),
    Milkman.findOne({ email }).lean(),
  ]);

  if (existingPhone) {
    throw new ApiError(409, "A Milkman account with this mobile number already exists");
  }
  if (existingEmail) {
    throw new ApiError(409, "A Milkman account with this email already exists");
  }

  const user = await User.create({
    displayName: payload.name,
    mobileNumber,
    email,
    role: "MILKMAN",
    isMobileVerified: true,
    isEmailVerified: false,
    status: "PENDING",
  });

  try {
    const milkman = await Milkman.create({
      userId: user._id,
      name: payload.name,
      businessName: payload.businessName,
      phone: mobileNumber,
      email,
      isPhoneVerified: true,
      isEmailVerified: false,
      profilePhoto: payload.profilePhoto || null,
      address: payload.address,
      bankDetails: payload.bankDetails,
      status: "PENDING",
    });

    return {
      milkmanId: milkman._id,
      status: milkman.status,
      message: "Milkman registration submitted. Please wait for Admin approval to receive your username and password.",
    };
  } catch (err) {
    await User.findByIdAndDelete(user._id);
    throw err;
  }
};

export const registerFarmer = async (payload) => {
  let decoded;
  try {
    decoded = jwt.verify(payload.mobileVerificationToken, env.JWT_SECRET);
  } catch {
    throw new ApiError(400, "Mobile verification expired or invalid. Please verify OTP again.");
  }

  if (decoded.purpose !== "FARMER_REGISTER" || !decoded.mobileNumber) {
    throw new ApiError(400, "Invalid mobile verification token for Farmer registration");
  }

  const mobileNumber = normalizeIndianMobile(decoded.mobileNumber);
  const [milkman, existingFarmer] = await Promise.all([
    Milkman.findOne({ _id: payload.milkmanId, status: "ACTIVE" }).lean(),
    Farmer.findOne({ mobileNumber }).lean(),
  ]);

  if (!milkman) {
    throw new ApiError(404, "Selected Milkman is not active or not found");
  }
  if (existingFarmer) {
    throw new ApiError(409, "A Farmer account with this mobile number already exists");
  }

  const count = await Farmer.countDocuments({ milkmanId: milkman._id });
  const farmerCode = `FM-${String(101 + count)}`;

  const user = await User.create({
    displayName: payload.farmerName,
    mobileNumber,
    email: payload.email || null,
    role: "FARMER",
    isMobileVerified: true,
    status: "PENDING",
  });

  try {
    const daysMap = { WEEKLY: 7, EVERY_10_DAYS: 10, EVERY_15_DAYS: 15, MONTHLY: 30 };
    const days = daysMap[payload.expectedBillCycle] || 30;

    const farmer = await Farmer.create({
      userId: user._id,
      milkmanId: milkman._id,
      farmerCode,
      farmerName: payload.farmerName,
      mobileNumber,
      isMobileVerified: true,
      email: payload.email || null,
      profilePhoto: payload.profilePhoto || null,
      address: payload.address,
      animalCounts: payload.animalCounts || { cows: 0, buffaloes: 0, goats: 0 },
      expectedBillCycle: payload.expectedBillCycle || "MONTHLY",
      nextBillDate: new Date(Date.now() + days * 24 * 60 * 60 * 1000),
      bankDetails: payload.bankDetails || {},
      status: "PENDING",
    });

    return {
      farmerId: farmer._id,
      farmerCode: farmer.farmerCode,
      status: farmer.status,
      message: `Farmer registration submitted to ${milkman.name}. Please wait for Milkman approval before signing in.`,
    };
  } catch (err) {
    await User.findByIdAndDelete(user._id);
    throw err;
  }
};

export const loginWithUsernamePassword = async ({ username, password }) => {
  const normalizedUsername = String(username || "").trim().toLowerCase();
  const user = await User.findOne({ username: normalizedUsername }).select("+passwordHash");

  if (!user) {
    throw new ApiError(401, "Invalid username or password");
  }
  if (user.role === "FARMER") {
    throw new ApiError(403, "Farmers must log in using Mobile Number with Twilio OTP verification");
  }
  if (user.status !== "ACTIVE") {
    throw new ApiError(403, `Account is ${user.status}. Please wait for Admin approval.`);
  }

  const isValid = await bcrypt.compare(password, user.passwordHash || "");
  if (!isValid) {
    throw new ApiError(401, "Invalid username or password");
  }

  user.lastLoginAt = new Date();
  await user.save();

  let profile = null;
  let milkmanId = null;
  if (user.role === "MILKMAN") {
    profile = await Milkman.findOne({ userId: user._id }).lean();
    milkmanId = profile ? String(profile._id) : null;
  }

  const token = signToken({
    sub: String(user._id),
    role: user.role,
    milkmanId,
  });

  return {
    token,
    user: {
      id: String(user._id),
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      status: user.status,
      mustChangePassword: user.mustChangePassword,
    },
    profile,
  };
};

export const loginFarmerWithOtp = async ({ mobileNumber, otp }) => {
  const normalizedMobile = normalizeIndianMobile(mobileNumber);

  const farmer = await Farmer.findOne({ mobileNumber: normalizedMobile }).lean();
  if (!farmer || farmer.status !== "ACTIVE") {
    throw new ApiError(403, "Farmer account is not approved by Milkman yet.");
  }

  await checkSmsVerification(normalizedMobile, otp);

  const user = await User.findById(farmer.userId);
  if (!user || user.status !== "ACTIVE") {
    throw new ApiError(403, "Farmer user account is not active.");
  }

  user.lastLoginAt = new Date();
  user.isMobileVerified = true;
  await user.save();

  if (!farmer.isMobileVerified) {
    await Farmer.findByIdAndUpdate(farmer._id, { $set: { isMobileVerified: true } });
  }

  const token = signToken({
    sub: String(user._id),
    role: "FARMER",
    farmerId: String(farmer._id),
    milkmanId: String(farmer.milkmanId),
  });

  return {
    token,
    user: {
      id: String(user._id),
      displayName: farmer.farmerName,
      mobileNumber: farmer.mobileNumber,
      role: "FARMER",
      status: user.status,
    },
    profile: { ...farmer, isMobileVerified: true },
  };
};

export const getCurrentSession = async (reqUser) => {
  const user = await User.findById(reqUser.id).lean();
  if (!user) throw new ApiError(404, "User not found");

  let profile = null;
  if (user.role === "MILKMAN") {
    profile = await Milkman.findOne({ userId: user._id }).lean();
  } else if (user.role === "FARMER") {
    profile = await Farmer.findOne({ userId: user._id })
      .populate("milkmanId", "name businessName phone")
      .lean();
  }

  return { user, profile };
};

export const changeUserPassword = async (userId, { currentPassword, newPassword }) => {
  const user = await User.findById(userId).select("+passwordHash");
  if (!user) throw new ApiError(404, "User not found");

  const isMatch = await bcrypt.compare(currentPassword, user.passwordHash || "");
  if (!isMatch) {
    throw new ApiError(400, "Current temporary password is incorrect");
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.mustChangePassword = false;
  await user.save();

  return { mustChangePassword: false, message: "Password updated successfully" };
};
