import mongoose from "mongoose";
import { MilkRecord } from "./milkRecord.model.js";
import { Farmer } from "../user/farmer/farmerModels.js";
import { resolveEffectivePrice } from "../milk-prices/milkPrice.service.js";
import { ApiError } from "../../utils/ApiError.js";
import { buildPaginationMeta, getPagination } from "../../utils/pagination.js";
import { escapeSearchPattern } from "../../utils/regex.js";
import { buildFarmerLookupMap } from "../../utils/dsaHelpers.js";

const NUMBER_WORDS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
  half: 0.5, quarter: 0.25,
};

const levenshtein = (a, b) => {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
};

export const extractVoiceQuantityAndFarmer = (transcript, farmers = []) => {
  const cleanText = String(transcript || "").trim().toLowerCase();
  if (!cleanText) {
    throw new ApiError(400, "Voice transcript is empty");
  }

  // 1. Extract quantity (digits or spoken number words)
  let quantityLitres = null;
  const digitMatch = cleanText.match(/(\d+(?:\.\d+)?)\s*(?:l|ltr|litre|litres|liter|liters)?\b/i);
  if (digitMatch) {
    quantityLitres = parseFloat(digitMatch[1]);
  } else {
    const words = cleanText.split(/\s+/);
    for (const w of words) {
      const stripped = w.replace(/[^a-z]/g, "");
      if (NUMBER_WORDS[stripped] !== undefined) {
        quantityLitres = NUMBER_WORDS[stripped];
        break;
      }
    }
  }

  if (!quantityLitres || quantityLitres <= 0) {
    throw new ApiError(400, "Could not detect milk quantity (e.g. 'Kannan 5l' or 'Kannan five litre')");
  }

  // 2. Match farmer by code, exact name, partial token, or fuzzy similarity
  const { byCode, byNameLower } = buildFarmerLookupMap(farmers);
  let matchedFarmer = null;

  const codeMatch = cleanText.match(/(?:fm[- ]?)?(\d{3,4})/i);
  if (codeMatch && byCode.has(`FM-${codeMatch[1]}`)) {
    matchedFarmer = byCode.get(`FM-${codeMatch[1]}`);
  }

  if (!matchedFarmer) {
    const textNoSpaces = cleanText.replace(/\s+/g, "");
    for (const [nameLower, farmer] of byNameLower.entries()) {
      const nameNoSpaces = nameLower.replace(/\s+/g, "");
      if (cleanText.includes(nameLower) || textNoSpaces.includes(nameNoSpaces)) {
        matchedFarmer = farmer;
        break;
      }
    }
  }

  if (!matchedFarmer) {
    const tokens = cleanText
      .replace(/\d+(?:\.\d+)?/g, " ")
      .replace(/\b(litre|litres|liter|liters|ltr|l|farmer|morning|evening|am|pm)\b/gi, " ")
      .split(/\s+/)
      .map((t) => t.replace(/[^a-z]/g, ""))
      .filter((t) => t.length >= 2);

    let bestScore = Infinity;
    for (const farmer of farmers) {
      const nameParts = String(farmer.farmerName || "")
        .toLowerCase()
        .split(/\s+/)
        .map((p) => p.replace(/[^a-z]/g, ""))
        .filter((p) => p.length >= 2);

      for (const token of tokens) {
        for (const part of nameParts) {
          if (part.startsWith(token) || token.startsWith(part)) {
            matchedFarmer = farmer;
            bestScore = 0;
            break;
          }
          const dist = levenshtein(token, part);
          if (dist <= 2 && dist < bestScore) {
            bestScore = dist;
            matchedFarmer = farmer;
          }
        }
        if (bestScore === 0) break;
      }
      if (bestScore === 0) break;
    }
  }

  if (!matchedFarmer) {
    throw new ApiError(404, `Could not match a farmer from voice input: "${transcript}"`);
  }

  return { matchedFarmer, quantityLitres };
};

export const isRecordOlderThanTwoMonths = (dateStr) => {
  if (!dateStr) return false;
  const recordDate = new Date(`${dateStr}T00:00:00`);
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - 2);
  cutoff.setHours(0, 0, 0, 0);
  return recordDate < cutoff;
};

export const createMilkRecord = async (milkmanId, payload) => {
  const farmer = await Farmer.findOne({ _id: payload.farmerId, milkmanId, status: "ACTIVE" }).lean();
  if (!farmer) {
    throw new ApiError(404, "Active farmer not found under your route");
  }

  const cattleType = payload.cattleType || "COW";
  const pricePerLitre = payload.pricePerLitre || (await resolveEffectivePrice(milkmanId, farmer._id, cattleType));
  const totalAmount = Number((Number(payload.quantityLitres) * pricePerLitre).toFixed(2));

  const record = await MilkRecord.create({
    milkmanId,
    farmerId: farmer._id,
    date: payload.date,
    session: payload.session,
    cattleType,
    quantityLitres: Number(payload.quantityLitres),
    pricePerLitre,
    totalAmount,
    source: payload.source || "MANUAL",
  });

  return record;
};

export const parseVoiceAndCreateRecord = async (milkmanId, { transcript, date, session }) => {
  const farmers = await Farmer.find({ milkmanId, status: "ACTIVE" }).lean();
  const { matchedFarmer, quantityLitres } = extractVoiceQuantityAndFarmer(transcript, farmers);

  const now = new Date();
  const todayStr = date || now.toISOString().slice(0, 10);
  const resolvedSession = session || (now.getHours() < 12 ? "MORNING" : "EVENING");

  const record = await createMilkRecord(milkmanId, {
    farmerId: matchedFarmer._id,
    date: todayStr,
    session: resolvedSession,
    quantityLitres,
    source: "VOICE",
  });

  return {
    matchedFarmer: {
      id: matchedFarmer._id,
      farmerName: matchedFarmer.farmerName,
      farmerCode: matchedFarmer.farmerCode,
    },
    record,
  };
};

export const listMilkRecords = async (filter, query) => {
  const { page, limit, skip } = getPagination(query);
  const dbFilter = { ...filter };

  if (query.date) dbFilter.date = query.date;
  if (query.session && query.session !== "ALL") dbFilter.session = query.session.toUpperCase();
  if (query.farmerId) dbFilter.farmerId = query.farmerId;

  if (query.search && filter.milkmanId) {
    const safePattern = escapeSearchPattern(query.search);
    if (safePattern) {
      const regexFilter = { $regex: safePattern, $options: "i" };
      const matchingFarmers = await Farmer.find({
        milkmanId: filter.milkmanId,
        $or: [{ farmerName: regexFilter }, { farmerCode: regexFilter }, { mobileNumber: regexFilter }],
      })
        .select("_id")
        .lean();
      dbFilter.farmerId = { $in: matchingFarmers.map((f) => f._id) };
    }
  }

  const [items, total] = await Promise.all([
    MilkRecord.find(dbFilter)
      .populate("farmerId", "farmerName farmerCode mobileNumber")
      .sort({ createdAt: -1, date: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    MilkRecord.countDocuments(dbFilter),
  ]);

  return { items, meta: buildPaginationMeta({ page, limit, total }) };
};

export const updateMilkRecord = async (milkmanId, recordId, updates) => {
  const record = await MilkRecord.findOne({ _id: recordId, milkmanId });
  if (!record) throw new ApiError(404, "Milk record not found");

  if (isRecordOlderThanTwoMonths(record.date)) {
    throw new ApiError(403, "Records older than 2 months are locked and cannot be edited");
  }

  if (updates.date !== undefined) record.date = updates.date;
  if (updates.session !== undefined) record.session = updates.session;
  if (updates.cattleType !== undefined) {
    record.cattleType = updates.cattleType;
    record.pricePerLitre = await resolveEffectivePrice(milkmanId, record.farmerId, updates.cattleType);
  }
  if (updates.quantityLitres !== undefined) {
    record.quantityLitres = Number(updates.quantityLitres);
  }

  record.totalAmount = Number((record.quantityLitres * record.pricePerLitre).toFixed(2));
  await record.save();

  return MilkRecord.findById(record._id)
    .populate("farmerId", "farmerName farmerCode mobileNumber")
    .lean();
};

export const getFarmerMonthlyCombinedRecords = async (farmerId, milkmanId, monthStr) => {
  const month = monthStr || new Date().toISOString().slice(0, 7);
  const farmerObjId = new mongoose.Types.ObjectId(farmerId);

  const [farmer, cowPrice, buffaloPrice, rows] = await Promise.all([
    Farmer.findById(farmerId).select("farmerName farmerCode advanceBalance").lean(),
    resolveEffectivePrice(milkmanId, farmerId, "COW"),
    resolveEffectivePrice(milkmanId, farmerId, "BUFFALO"),
    MilkRecord.aggregate([
      { $match: { farmerId: farmerObjId, date: { $regex: `^${month}` } } },
      {
        $group: {
          _id: "$date",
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
        $project: {
          _id: 0,
          date: "$_id",
          morningLitres: { $round: ["$morningLitres", 2] },
          eveningLitres: { $round: ["$eveningLitres", 2] },
          rate: { $round: ["$rate", 2] },
          totalAmount: { $round: ["$totalAmount", 2] },
        },
      },
      { $sort: { date: 1 } },
    ]),
  ]);

  let totalLitres = 0;
  let totalGross = 0;
  const formattedRows = rows.map((r) => {
    totalLitres += r.morningLitres + r.eveningLitres;
    totalGross += r.totalAmount;
    return {
      ...r,
      farmerName: farmer?.farmerName || "Farmer",
      farmerCode: farmer?.farmerCode || "",
    };
  });

  return {
    month,
    rows: formattedRows,
    totalLitres: Number(totalLitres.toFixed(2)),
    totalGross: Number(totalGross.toFixed(2)),
    advanceBalance: farmer?.advanceBalance || 0,
    currentPrices: { cowPrice, buffaloPrice },
  };
};
