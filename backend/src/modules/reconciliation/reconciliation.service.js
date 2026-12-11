import { OcrSubmission } from "../ocrmodule/ocrSubmission.model.js";
import { MilkRecord } from "../milkrecords/milkRecord.model.js";
import { Farmer } from "../user/farmer/farmerModels.js";
import { reconcileOcrWithStored } from "../../utils/dsaHelpers.js";
import { ApiError } from "../../utils/ApiError.js";

export const compareOcrSubmission = async (milkmanId, submissionId) => {
  const submission = await OcrSubmission.findOne({ _id: submissionId, milkmanId })
    .populate("farmerId", "farmerName farmerCode mobileNumber nextBillDate expectedBillCycle advanceBalance")
    .lean();

  if (!submission) throw new ApiError(404, "OCR submission not found");

  const dates = submission.entries.map((e) => e.date).sort();
  const dateFilter =
    dates.length > 0 ? { $gte: dates[0], $lte: dates[dates.length - 1] } : undefined;

  const storedRecords = await MilkRecord.find({
    milkmanId,
    farmerId: submission.farmerId._id,
    ...(dateFilter ? { date: dateFilter } : {}),
  })
    .sort({ date: 1, session: 1 })
    .lean();

  const comparison = reconcileOcrWithStored(storedRecords, submission.entries);
  return { submission, storedRecords, ...comparison };
};

export const resolveOcrSubmission = async (milkmanId, submissionId, mode) => {
  const submission = await OcrSubmission.findOne({ _id: submissionId, milkmanId });
  if (!submission) throw new ApiError(404, "OCR submission not found");

  const farmer = await Farmer.findById(submission.farmerId).lean();
  if (!farmer) throw new ApiError(404, "Farmer not found");

  if (mode === "KEEP_STORED_100") {
    submission.status = "BYPASSED";
    await submission.save();
    return {
      submissionId: submission._id,
      matchPercentage: 100,
      mode,
      message: "Proceeding with 100% stored weigh-scale data",
    };
  }

  for (const entry of submission.entries) {
    const existing = await MilkRecord.findOne({
      farmerId: submission.farmerId,
      date: entry.date,
      session: entry.session,
    });

    if (existing) {
      const nextQty =
        mode === "ACCEPT_OCR"
          ? entry.quantityLitres
          : Number(((existing.quantityLitres + entry.quantityLitres) / 2).toFixed(2));
      existing.quantityLitres = nextQty;
      existing.totalAmount = Number((nextQty * existing.pricePerLitre).toFixed(2));
      existing.isReconciled = true;
      await existing.save();
    }
  }

  submission.status = "RECONCILED";
  await submission.save();

  return {
    submissionId: submission._id,
    status: submission.status,
    mode,
    message: "OCR reconciliation applied",
  };
};
