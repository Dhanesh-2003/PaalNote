import { FarmerRequest } from "./farmerRequest.model.js";
import { Advance } from "../advances/advance.model.js";
import { Expense } from "../expenses/expense.model.js";
import { Farmer } from "../user/farmer/farmerModels.js";
import { ApiError } from "../../utils/ApiError.js";

export const listRequests = async (user) => {
  const filter = user.role === "FARMER" ? { farmerId: user.farmerId } : { milkmanId: user.milkmanId };
  return FarmerRequest.find(filter)
    .populate("farmerId", "farmerName farmerCode mobileNumber")
    .sort({ createdAt: -1 })
    .lean();
};

export const createFarmerRequest = async (user, payload) => {
  return FarmerRequest.create({
    milkmanId: user.milkmanId,
    farmerId: user.farmerId,
    ...payload,
  });
};

export const updateRequestStatus = async (milkmanId, requestId, rawStatus, rejectReason = "") => {
  const status = String(rawStatus || "").toUpperCase();
  if (!["APPROVED", "REJECTED"].includes(status)) {
    throw new ApiError(400, "Status must be APPROVED or REJECTED");
  }
  if (status === "REJECTED" && !String(rejectReason || "").trim()) {
    throw new ApiError(400, "Please provide a reason for rejecting this request");
  }

  const item = await FarmerRequest.findOneAndUpdate(
    { _id: requestId, milkmanId },
    { $set: { status, rejectReason: status === "REJECTED" ? String(rejectReason).trim() : "" } },
    { new: true }
  ).lean();
  if (!item) throw new ApiError(404, "Request not found");

  return item;
};

export const payApprovedAdvanceRequest = async (milkmanId, requestId) => {
  const reqDoc = await FarmerRequest.findOne({ _id: requestId, milkmanId });
  if (!reqDoc) throw new ApiError(404, "Request not found");
  if (reqDoc.requestType !== "ADVANCE_MONEY") {
    throw new ApiError(400, "Only advance money requests can be paid here");
  }
  if (reqDoc.status === "PAID") {
    throw new ApiError(400, "This advance request has already been paid");
  }
  if (reqDoc.status !== "APPROVED") {
    throw new ApiError(400, "Request must be approved before payment");
  }

  reqDoc.status = "PAID";
  reqDoc.paidAt = new Date();
  await reqDoc.save();

  const today = new Date().toISOString().slice(0, 10);
  await Promise.all([
    Advance.create({
      milkmanId,
      farmerId: reqDoc.farmerId,
      amount: reqDoc.amount,
      remainingAmount: reqDoc.amount,
      reason: reqDoc.description || "Paid Farmer Advance Request",
      date: today,
    }),
    Farmer.findByIdAndUpdate(reqDoc.farmerId, { $inc: { advanceBalance: reqDoc.amount } }),
    Expense.create({
      ownerRole: "MILKMAN",
      ownerId: milkmanId,
      direction: "OUTGOING",
      category: "FARMER_PAYOUT",
      amount: reqDoc.amount,
      date: today,
      notes: `Advance paid to farmer (${reqDoc.description})`,
    }),
  ]);

  return reqDoc;
};
