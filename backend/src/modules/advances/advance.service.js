import { Advance } from "./advance.model.js";
import { Farmer } from "../user/farmer/farmerModels.js";
import { ApiError } from "../../utils/ApiError.js";

export const listAdvances = async (user, query = {}) => {
  const filter =
    user.role === "FARMER"
      ? { farmerId: user.farmerId }
      : { milkmanId: user.milkmanId, ...(query.farmerId ? { farmerId: query.farmerId } : {}) };

  return Advance.find(filter)
    .populate("farmerId", "farmerName farmerCode advanceBalance")
    .sort({ createdAt: -1 })
    .lean();
};

export const createAdvance = async (milkmanId, { farmerId, amount, reason }) => {
  const farmer = await Farmer.findOne({ _id: farmerId, milkmanId });
  if (!farmer) throw new ApiError(404, "Farmer not found");

  const advance = await Advance.create({
    milkmanId,
    farmerId: farmer._id,
    amount,
    remainingAmount: amount,
    reason,
  });

  farmer.advanceBalance = Number((farmer.advanceBalance + amount).toFixed(2));
  await farmer.save();

  return { advance, advanceBalance: farmer.advanceBalance };
};
