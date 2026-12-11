import crypto from "crypto";
import bcrypt from "bcryptjs";
import { Milkman } from "../user/milkmen/milkmenModels.js";
import { User } from "../user/userModel.js";
import { ApiError } from "../../utils/ApiError.js";
import { buildPaginationMeta, getPagination } from "../../utils/pagination.js";
import { escapeSearchPattern } from "../../utils/regex.js";
import { sendSmsMessage } from "../../config/twilio.js";

const generateMilkmanUsername = (name) => {
  const slug = String(name || "milkman")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 8) || "milkman";
  const suffix = crypto.randomBytes(2).toString("hex");
  return `mm_${slug}_${suffix}`;
};

const generateTemporaryPassword = () => {
  return `Paal@${crypto.randomBytes(4).toString("hex")}`;
};

export const listMilkmen = async (query) => {
  const { page, limit, skip } = getPagination(query);
  const filter = {};
  if (query.status) {
    filter.status = query.status.toUpperCase();
  }
  if (query.search) {
    const safePattern = escapeSearchPattern(query.search);
    if (safePattern) {
      const regexFilter = { $regex: safePattern, $options: "i" };
      filter.$or = [{ name: regexFilter }, { businessName: regexFilter }, { phone: regexFilter }, { email: regexFilter }];
    }
  }

  const [items, total] = await Promise.all([
    Milkman.find(filter)
      .populate("userId", "username status lastLoginAt")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Milkman.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ page, limit, total }) };
};

export const approveMilkman = async (milkmanId, adminUserId) => {
  const milkman = await Milkman.findById(milkmanId);
  if (!milkman) throw new ApiError(404, "Milkman not found");
  if (milkman.status === "ACTIVE") {
    throw new ApiError(400, "Milkman is already approved");
  }

  const username = generateMilkmanUsername(milkman.name);
  const plainPassword = generateTemporaryPassword();
  const passwordHash = await bcrypt.hash(plainPassword, 12);
  const milkmanCode = `MM-${String(milkman._id).slice(-5).toUpperCase()}`;

  await User.findByIdAndUpdate(milkman.userId, {
    $set: {
      username,
      passwordHash,
      status: "ACTIVE",
      mustChangePassword: true,
      approvedAt: new Date(),
      approvedBy: adminUserId,
    },
  });

  milkman.status = "ACTIVE";
  milkman.milkmanCode = milkmanCode;
  await milkman.save();

  const smsResult = await sendSmsMessage(
    milkman.phone,
    `PaalNote Approved! Username: ${username}, Temp Password: ${plainPassword}. Please sign in and reset your password.`
  );

  return {
    milkmanId: milkman._id,
    milkmanCode,
    username,
    generatedPassword: plainPassword,
    smsDelivered: smsResult.delivered,
    smsMode: smsResult.mode,
    smsError: smsResult.error || null,
    status: milkman.status,
  };
};

export const rejectMilkman = async (milkmanId, adminUserId) => {
  const milkman = await Milkman.findById(milkmanId);
  if (!milkman) throw new ApiError(404, "Milkman not found");

  milkman.status = "REJECTED";
  await milkman.save();

  await User.findByIdAndUpdate(milkman.userId, {
    $set: { status: "REJECTED", approvedBy: adminUserId },
  });

  return { milkmanId: milkman._id, status: milkman.status };
};

export const getMilkmanProfile = async (milkmanId) => {
  const milkman = await Milkman.findById(milkmanId).populate("userId", "username lastLoginAt").lean();
  if (!milkman) throw new ApiError(404, "Milkman profile not found");
  return milkman;
};

export const updateMilkmanProfile = async (milkmanId, updates) => {
  const allowed = {};
  for (const key of ["name", "businessName", "address", "bankDetails", "profilePhoto"]) {
    if (updates[key] !== undefined) allowed[key] = updates[key];
  }
  const milkman = await Milkman.findByIdAndUpdate(milkmanId, { $set: allowed }, { new: true, runValidators: true }).lean();
  if (!milkman) throw new ApiError(404, "Milkman profile not found");
  return milkman;
};
