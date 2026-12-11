import { Farmer } from "../user/farmer/farmerModels.js";
import { User } from "../user/userModel.js";
import { ApiError } from "../../utils/ApiError.js";
import { buildPaginationMeta, getPagination } from "../../utils/pagination.js";
import { escapeSearchPattern } from "../../utils/regex.js";
import { normalizeIndianMobile } from "../auth/auth.service.js";

const computeNextBillDate = (cycle) => {
  const daysMap = {
    WEEKLY: 7,
    EVERY_10_DAYS: 10,
    EVERY_15_DAYS: 15,
    MONTHLY: 30,
  };
  const days = daysMap[cycle] || 30;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
};

export const createFarmerByMilkman = async (milkmanId, payload) => {
  const mobileNumber = normalizeIndianMobile(payload.mobileNumber);

  const existing = await Farmer.findOne({ mobileNumber }).lean();
  if (existing) {
    throw new ApiError(409, "A farmer with this mobile number already exists");
  }

  const count = await Farmer.countDocuments({ milkmanId });
  const farmerCode = `FM-${String(101 + count)}`;

  const user = await User.create({
    displayName: payload.farmerName,
    mobileNumber,
    email: payload.email || null,
    role: "FARMER",
    isMobileVerified: false,
    status: "ACTIVE",
    approvedAt: new Date(),
  });

  try {
    const farmer = await Farmer.create({
      userId: user._id,
      milkmanId,
      farmerCode,
      farmerName: payload.farmerName,
      mobileNumber,
      email: payload.email || null,
      profilePhoto: payload.profilePhoto || null,
      address: payload.address,
      animalCounts: payload.animalCounts || { cows: 0, buffaloes: 0, goats: 0 },
      expectedBillCycle: payload.expectedBillCycle || "MONTHLY",
      nextBillDate: payload.nextBillDate
        ? new Date(payload.nextBillDate)
        : computeNextBillDate(payload.expectedBillCycle || "MONTHLY"),
      bankDetails: payload.bankDetails || {},
      status: "ACTIVE",
    });

    return farmer;
  } catch (err) {
    await User.findByIdAndDelete(user._id);
    throw err;
  }
};

export const listFarmersForMilkman = async (milkmanId, query) => {
  const { page, limit, skip } = getPagination(query);
  const filter = { milkmanId };

  if (query.status) {
    filter.status = query.status.toUpperCase();
  }
  if (query.search) {
    const safePattern = escapeSearchPattern(query.search);
    if (safePattern) {
      const regexFilter = { $regex: safePattern, $options: "i" };
      filter.$or = [{ farmerName: regexFilter }, { farmerCode: regexFilter }, { mobileNumber: regexFilter }];
    }
  }

  const [items, total] = await Promise.all([
    Farmer.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Farmer.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ page, limit, total }) };
};

export const updateFarmerStatus = async (milkmanId, farmerId, status) => {
  const farmer = await Farmer.findOne({ _id: farmerId, milkmanId });
  if (!farmer) throw new ApiError(404, "Farmer not found");

  farmer.status = status;
  await farmer.save();

  await User.findByIdAndUpdate(farmer.userId, {
    $set: {
      status,
      ...(status === "ACTIVE" ? { approvedAt: new Date() } : {}),
    },
  });

  return farmer;
};

export const deleteFarmer = async (milkmanId, farmerId) => {
  const farmer = await Farmer.findOneAndDelete({ _id: farmerId, milkmanId }).lean();
  if (!farmer) throw new ApiError(404, "Farmer not found");

  await User.findByIdAndDelete(farmer.userId);
  return { id: farmer._id };
};

export const getFarmerProfile = async (farmerId) => {
  const farmer = await Farmer.findById(farmerId)
    .populate("milkmanId", "name businessName phone email")
    .lean();
  if (!farmer) throw new ApiError(404, "Farmer profile not found");
  return farmer;
};

export const updateFarmerProfile = async (farmerId, updates) => {
  const allowed = {};
  for (const key of [
    "farmerName",
    "email",
    "address",
    "animalCounts",
    "expectedBillCycle",
    "bankDetails",
    "profilePhoto",
  ]) {
    if (updates[key] !== undefined) allowed[key] = updates[key];
  }

  if (allowed.expectedBillCycle) {
    allowed.nextBillDate = computeNextBillDate(allowed.expectedBillCycle);
  }

  const farmer = await Farmer.findByIdAndUpdate(
    farmerId,
    { $set: allowed },
    { new: true, runValidators: true }
  ).lean();

  if (!farmer) throw new ApiError(404, "Farmer profile not found");
  return farmer;
};
