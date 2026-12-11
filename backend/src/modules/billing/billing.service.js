import { Billing } from "./billing.model.js";
import { MilkRecord } from "../milkrecords/milkRecord.model.js";
import { Farmer } from "../user/farmer/farmerModels.js";
import { OcrSubmission } from "../ocrmodule/ocrSubmission.model.js";
import { resolveEffectivePrice } from "../milk-prices/milkPrice.service.js";
import { ApiError } from "../../utils/ApiError.js";
import { buildPaginationMeta, getPagination } from "../../utils/pagination.js";

export const listBills = async (user, query = {}) => {
  const { page, limit, skip } = getPagination(query);
  const filter =
    user.role === "FARMER"
      ? { farmerId: user.farmerId }
      : { milkmanId: user.milkmanId, ...(query.farmerId ? { farmerId: query.farmerId } : {}) };

  if (query.status) filter.status = query.status.toUpperCase();

  const [items, total] = await Promise.all([
    Billing.find(filter)
      .populate("farmerId", "farmerName farmerCode mobileNumber advanceBalance bankDetails")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Billing.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ page, limit, total }) };
};

export const generateBill = async (
  milkmanId,
  {
    farmerId,
    periodStart,
    periodEnd,
    deductAdvance,
    usedOcr,
    reconciliationMatchPct,
    sourceMode = "STORED_ONLY",
    submissionId,
    physicalEntries,
    wasEditedByMilkman = false,
    milkmanEditedNote = "",
  }
) => {
  const farmer = await Farmer.findOne({ _id: farmerId, milkmanId });
  if (!farmer) throw new ApiError(404, "Farmer not found");

  const targetMonth = (periodEnd || periodStart).slice(0, 7);
  const existingBill = await Billing.findOne({
    milkmanId,
    farmerId: farmer._id,
    $or: [
      { periodStart: { $regex: `^${targetMonth}` } },
      { periodEnd: { $regex: `^${targetMonth}` } },
    ],
  }).lean();

  if (existingBill) {
    throw new ApiError(
      409,
      `Bill for ${targetMonth} (${existingBill.billNumber}) has already been generated. Duplicate bill generation is not allowed.`
    );
  }

  let totalLitres = 0;
  let grossAmount = 0;
  let submissionDoc = null;
  const ocrRecordOps = [];

  if (sourceMode === "PHYSICAL_OCR_ONLY" && submissionId) {
    submissionDoc = await OcrSubmission.findOne({ _id: submissionId, milkmanId });
    if (!submissionDoc || !submissionDoc.entries?.length) {
      throw new ApiError(400, "Physical OCR submission entries not found");
    }

    const entriesToUse =
      Array.isArray(physicalEntries) && physicalEntries.length > 0
        ? physicalEntries
        : submissionDoc.entries;

    if (Array.isArray(physicalEntries) && physicalEntries.length > 0) {
      submissionDoc.entries = physicalEntries;
    }
    submissionDoc.wasEditedByMilkman = Boolean(wasEditedByMilkman);
    submissionDoc.milkmanEditedNote = milkmanEditedNote || "";

    const cowPrice = await resolveEffectivePrice(milkmanId, farmer._id, "COW");

    for (const entry of entriesToUse) {
      const qty = Number(entry.quantityLitres || 0);
      if (!entry.date || !entry.session || qty <= 0) continue;

      totalLitres += qty;
      grossAmount += qty * cowPrice;

      // Same shape that createMilkRecord() uses, so the records page can read it
      ocrRecordOps.push({
        updateOne: {
          filter: {
            milkmanId,
            farmerId: farmer._id,
            date: entry.date,
            session: entry.session,
          },
          update: {
            $set: {
              cattleType: "COW",
              quantityLitres: qty,
              pricePerLitre: cowPrice,
              totalAmount: Number((qty * cowPrice).toFixed(2)),
              source: "PHYSICAL_OCR",
              isReconciled: true,
            },
          },
          upsert: true,
        },
      });
    }

    if (ocrRecordOps.length === 0) {
      throw new ApiError(400, "Physical OCR submission has no valid entries");
    }
  } else {
    const records = await MilkRecord.find({
      milkmanId,
      farmerId: farmer._id,
      date: { $gte: periodStart, $lte: periodEnd },
    }).lean();

    if (records.length === 0) {
      throw new ApiError(400, "No milk records found in the selected billing period");
    }

    for (const r of records) {
      totalLitres += Number(r.quantityLitres);
      grossAmount += Number(r.totalAmount);
    }

    if (submissionId) {
      await OcrSubmission.findOneAndUpdate(
        { _id: submissionId, milkmanId },
        { $set: { status: sourceMode === "STORED_ONLY" ? "BYPASSED" : "RECONCILED" } }
      );
    }
  }

  totalLitres = Number(totalLitres.toFixed(2));
  grossAmount = Number(grossAmount.toFixed(2));

  let advanceDeducted = 0;
  if (deductAdvance && farmer.advanceBalance > 0) {
    advanceDeducted = Number(Math.min(farmer.advanceBalance, grossAmount).toFixed(2));
    farmer.advanceBalance = Number((farmer.advanceBalance - advanceDeducted).toFixed(2));
  }

  const netPayable = Number(Math.max(0, grossAmount - advanceDeducted).toFixed(2));
  const billNumber = `BILL-${Date.now().toString().slice(-6)}`;

  const bill = await Billing.create({
    milkmanId,
    farmerId: farmer._id,
    billNumber,
    periodStart,
    periodEnd,
    totalLitres,
    grossAmount,
    advanceDeducted,
    netPayable,
    usedOcr: sourceMode !== "STORED_ONLY" || usedOcr,
    reconciliationMatchPct: sourceMode === "STORED_ONLY" ? 100 : reconciliationMatchPct,
    status: "GENERATED",
  });

  // Physical data is reconciled: save it into MilkRecord
  if (ocrRecordOps.length) {
    await MilkRecord.bulkWrite(ocrRecordOps, { ordered: false });
  }
  if (submissionDoc) {
    submissionDoc.status = "RECONCILED";
    await submissionDoc.save();
  }

  const daysMap = { WEEKLY: 7, EVERY_10_DAYS: 10, EVERY_15_DAYS: 15, MONTHLY: 30 };
  const days = daysMap[farmer.expectedBillCycle] || 30;
  farmer.nextBillDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  await farmer.save();

  return bill; // unchanged, so the controller needs no edit
};

export const farmerAcceptMonthlyRecord = async (farmerId, milkmanId, month) => {
  if (!/^\d{4}-\d{2}$/.test(String(month || ""))) {
    throw new ApiError(400, "Valid month (YYYY-MM) is required");
  }

  const [y, m] = month.split("-").map(Number);
  const monthEnd = new Date(y, m, 0, 23, 59, 59, 999);
  if (new Date() <= monthEnd) {
    throw new ApiError(400, "You can accept and mark ready to bill only after the month has ended.");
  }

  const records = await MilkRecord.find({
    farmerId,
    milkmanId,
    date: { $regex: `^${month}` },
  }).lean();

  if (records.length === 0) {
    throw new ApiError(400, "No milk records found for this month");
  }

  await MilkRecord.updateMany(
    { farmerId, milkmanId, date: { $regex: `^${month}` } },
    { $set: { isReconciled: true } }
  );

  return {
    month,
    acceptedCount: records.length,
    message: `Accepted ${records.length} records for ${month}. Marked ready to bill for your Milkman!`,
  };
};

export const checkFarmerMonthBilled = async (farmerId, month) => {
  if (!/^\d{4}-\d{2}$/.test(String(month || ""))) {
    return { alreadyBilled: false, bill: null };
  }
  const bill = await Billing.findOne({
    farmerId,
    $or: [
      { periodStart: { $regex: `^${month}` } },
      { periodEnd: { $regex: `^${month}` } },
    ],
  }).lean();
  return { alreadyBilled: Boolean(bill), bill };
};


