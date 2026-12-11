import mongoose from "mongoose";
import { Expense } from "../expenses/expense.model.js";
import { MilkRecord } from "../milkrecords/milkRecord.model.js";
import { Billing } from "../billing/billing.model.js";
import { Farmer } from "../user/farmer/farmerModels.js";
import { escapeSearchPattern } from "../../utils/regex.js";

export const getMilkmanDashboardAnalytics = async (milkmanId) => {
  const milkmanObjId = new mongoose.Types.ObjectId(milkmanId);
  const currentYear = new Date().getFullYear().toString();

  const [activeFarmers, milkAgg, expenseMonthly, farmerRanking] = await Promise.all([
    Farmer.countDocuments({ milkmanId: milkmanObjId, status: "ACTIVE" }),
    MilkRecord.aggregate([
      { $match: { milkmanId: milkmanObjId } },
      {
        $group: {
          _id: null,
          totalLitres: { $sum: "$quantityLitres" },
          totalValue: { $sum: "$totalAmount" },
        },
      },
    ]),
    Expense.aggregate([
      { $match: { ownerRole: "MILKMAN", ownerId: milkmanObjId, date: { $regex: `^${currentYear}` } } },
      {
        $group: {
          _id: { month: { $substr: ["$date", 0, 7] }, direction: "$direction" },
          total: { $sum: "$amount" },
        },
      },
      { $sort: { "_id.month": 1 } },
    ]),
    MilkRecord.aggregate([
      { $match: { milkmanId: milkmanObjId } },
      {
        $group: {
          _id: "$farmerId",
          totalLitres: { $sum: "$quantityLitres" },
          totalAmount: { $sum: "$totalAmount" },
        },
      },
      { $sort: { totalLitres: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: "farmers",
          localField: "_id",
          foreignField: "_id",
          as: "farmer",
        },
      },
      { $unwind: "$farmer" },
      {
        $project: {
          farmerName: "$farmer.farmerName",
          farmerCode: "$farmer.farmerCode",
          totalLitres: 1,
          totalAmount: 1,
        },
      },
    ]),
  ]);

  return {
    activeFarmers,
    totalLitresCollected: milkAgg[0]?.totalLitres || 0,
    totalMilkValue: milkAgg[0]?.totalValue || 0,
    expenseMonthly,
    farmerRanking,
  };
};

export const getFarmerDashboardAnalytics = async (farmerId, month) => {
  const farmerObjId = new mongoose.Types.ObjectId(farmerId);
  const targetMonth = /^\d{4}-\d{2}$/.test(String(month || ""))
    ? month
    : new Date().toISOString().slice(0, 7);

  const [milkSummary, selectedMonthMilk, expensesByCategory, latestBills] = await Promise.all([
    MilkRecord.aggregate([
      { $match: { farmerId: farmerObjId } },
      {
        $group: {
          _id: { $substr: ["$date", 0, 7] },
          litres: { $sum: "$quantityLitres" },
          milkIncome: { $sum: "$totalAmount" },
        },
      },
      { $sort: { _id: -1 } },
      { $limit: 6 },
    ]),
    MilkRecord.aggregate([
      { $match: { farmerId: farmerObjId, date: { $regex: `^${targetMonth}` } } },
      {
        $group: {
          _id: null,
          litres: { $sum: "$quantityLitres" },
          milkIncome: { $sum: "$totalAmount" },
        },
      },
    ]),
    Expense.aggregate([
      { $match: { ownerRole: "FARMER", ownerId: farmerObjId, date: { $regex: `^${targetMonth}` } } },
      {
        $group: {
          _id: { direction: "$direction", category: "$category" },
          total: { $sum: "$amount" },
        },
      },
    ]),
    Billing.find({ farmerId: farmerObjId }).sort({ createdAt: -1 }).limit(5).lean(),
  ]);

  const monthRevenue = Number((selectedMonthMilk[0]?.milkIncome || 0).toFixed(2));
  const monthLitres = Number((selectedMonthMilk[0]?.litres || 0).toFixed(2));

  return {
    selectedMonth: targetMonth,
    monthRevenue,
    monthLitres,
    milkSummary,
    expensesByCategory,
    latestBills,
  };
};

export const getMilkmanMilkLedgerReport = async (milkmanId, query = {}) => {
  const match = { milkmanId: new mongoose.Types.ObjectId(milkmanId) };

  if (query.startDate || query.endDate) {
    match.date = {};
    if (query.startDate) match.date.$gte = query.startDate;
    if (query.endDate) match.date.$lte = query.endDate;
  }

  if (query.farmerId) {
    match.farmerId = new mongoose.Types.ObjectId(query.farmerId);
  } else if (query.search) {
    const safePattern = escapeSearchPattern(query.search);
    if (safePattern) {
      const regexFilter = { $regex: safePattern, $options: "i" };
      const matchingFarmers = await Farmer.find({
        milkmanId,
        $or: [{ farmerName: regexFilter }, { farmerCode: regexFilter }, { mobileNumber: regexFilter }],
      })
        .select("_id")
        .lean();
      match.farmerId = { $in: matchingFarmers.map((f) => f._id) };
    }
  }

  const rows = await MilkRecord.aggregate([
    { $match: match },
    {
      $group: {
        _id: { date: "$date", farmerId: "$farmerId" },
        morningLitres: {
          $sum: { $cond: [{ $eq: ["$session", "MORNING"] }, "$quantityLitres", 0] },
        },
        eveningLitres: {
          $sum: { $cond: [{ $eq: ["$session", "EVENING"] }, "$quantityLitres", 0] },
        },
        rate: { $avg: "$pricePerLitre" },
        totalAmount: { $sum: "$totalAmount" },
      },
    },
    {
      $lookup: {
        from: "farmers",
        localField: "_id.farmerId",
        foreignField: "_id",
        as: "farmer",
      },
    },
    { $unwind: "$farmer" },
    {
      $project: {
        _id: 0,
        date: "$_id.date",
        farmerId: "$_id.farmerId",
        farmerName: "$farmer.farmerName",
        farmerCode: "$farmer.farmerCode",
        morningLitres: { $round: ["$morningLitres", 2] },
        eveningLitres: { $round: ["$eveningLitres", 2] },
        rate: { $round: ["$rate", 2] },
        totalAmount: { $round: ["$totalAmount", 2] },
      },
    },
    { $sort: { date: -1, farmerName: 1 } },
  ]);

  let overallTotalLitres = 0;
  let overallTotalAmount = 0;
  for (const r of rows) {
    overallTotalLitres += r.morningLitres + r.eveningLitres;
    overallTotalAmount += r.totalAmount;
  }

  return {
    rows,
    overallTotalLitres: Number(overallTotalLitres.toFixed(2)),
    overallTotalAmount: Number(overallTotalAmount.toFixed(2)),
  };
};
