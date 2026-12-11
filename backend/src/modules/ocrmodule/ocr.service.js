import crypto from "crypto";
import { GoogleGenAI, Type } from "@google/genai";
import Tesseract from "tesseract.js";
import { env } from "../../config/env.js";
import { OcrSubmission } from "./ocrSubmission.model.js";
import { saveCompressedImage } from "../../middlewares/upload.js";
import { ApiError } from "../../utils/ApiError.js";
import { validateTable } from "../../utils/tableValidator.js";

const GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
  "gemini-3.8-flash",
];

const TABLE_EXTRACTION_PROMPT = `You are a strict handwritten dairy logbook OCR extractor.
Extract ONLY the main numbered table rows and the two numeric value columns (Morning and Evening readings) across all provided pages.
Rules:
1. Ignore cut-off numbers at page edges, headers, totals, or stray margin notes.
2. Return col_1_raw and col_2_raw as raw text strings EXACTLY as written in ink (e.g. "2.700", "4700", "3—", "2 500"). Do NOT divide or round them yourself.
3. Set needs_review: true and explain in ink_note if any digit in that row is crossed out, scribbled, overwritten, smudged, or ambiguous.`;

const TABLE_RESPONSE_SCHEMA = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      row: { type: Type.INTEGER, description: "Main table row number" },
      col_1_raw: { type: Type.STRING, description: "Raw text of Column 1 exactly as written" },
      col_2_raw: { type: Type.STRING, description: "Raw text of Column 2 exactly as written" },
      needs_review: { type: Type.BOOLEAN, description: "True if ink is crossed out, scribbled, or overwritten" },
      ink_note: { type: Type.STRING, description: "Short reason if needs_review is true" },
    },
    required: ["row", "col_1_raw", "col_2_raw", "needs_review"],
  },
};

const callGeminiWithFallback = async (ai, parts) => {
  let lastError;

  for (const model of GEMINI_MODELS) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        return await ai.models.generateContent({
          model,
          contents: [{ role: "user", parts }],
          config: {
            temperature: 0.0,
            responseMimeType: "application/json",
            responseJsonSchema: TABLE_RESPONSE_SCHEMA,
          },
        });
      } catch (err) {
        lastError = err;
        const isRetryable =
          err?.status === 503 ||
          err?.status === 429 ||
          String(err?.message || "").includes("503") ||
          String(err?.message || "").includes("UNAVAILABLE");

        if (!isRetryable) {
          throw err;
        }
        await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
      }
    }
  }

  throw new ApiError(
    503,
    lastError?.message || "All Gemini models are currently busy. Please try again in a few seconds."
  );
};

const fileToInlinePart = (file) => ({
  inlineData: {
    data: file.buffer.toString("base64"),
    mimeType: file.mimetype === "image/jpg" ? "image/jpeg" : file.mimetype || "image/jpeg",
  },
});

const parseLogbookLine = (line, month) => {
  // Match lines like: "1  2.700  2.500" or "02 | 3 | 2.100"
  const numbers = String(line || "").match(/\d+(?:\.\d+)?/g);
  if (!numbers || numbers.length < 2) return null;

  const day = parseInt(numbers[0], 10);
  if (Number.isNaN(day) || day < 1 || day > 31) return null;

  const morningLiters = parseFloat(numbers[1]) || 0;
  const eveningLiters = numbers[2] !== undefined ? parseFloat(numbers[2]) || 0 : 0;

  if (morningLiters > 500 || eveningLiters > 500) return null;

  return {
    id: crypto.randomUUID(),
    month,
    day,
    morningLiters: Number(morningLiters.toFixed(3)),
    eveningLiters: Number(eveningLiters.toFixed(3)),
    totalLiters: Number((morningLiters + eveningLiters).toFixed(3)),
    isEdited: false,
  };
};

export const extractTableWithGemini = async (file) => {
  if (!file) {
    throw new ApiError(400, "Please upload an image file (JPG, PNG, WebP, HEIC)");
  }
  if (!env.GEMINI_API_KEY) {
    throw new ApiError(500, "GEMINI_API_KEY is not configured in backend/.env");
  }

  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  const parts = [{ text: TABLE_EXTRACTION_PROMPT }, fileToInlinePart(file)];
  const response = await callGeminiWithFallback(ai, parts);

  let rawRows = [];
  try {
    rawRows = JSON.parse(response.text || "[]");
  } catch {
    throw new ApiError(502, "Gemini returned malformed JSON during table extraction");
  }

  const validatedRows = validateTable(Array.isArray(rawRows) ? rawRows : []);
  return {
    rows: validatedRows,
    rawCount: rawRows.length,
  };
};

export const extractTableBatchWithGemini = async (files = []) => {
  if (!files || files.length === 0) {
    throw new ApiError(400, "Please upload at least one image file (JPG, PNG, WebP, HEIC)");
  }
  if (!env.GEMINI_API_KEY) {
    throw new ApiError(500, "GEMINI_API_KEY is not configured in backend/.env");
  }

  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  const parts = [
    { text: TABLE_EXTRACTION_PROMPT },
    ...files.map((file) => fileToInlinePart(file)),
  ];

  const response = await callGeminiWithFallback(ai, parts);

  let rawRows = [];
  try {
    rawRows = JSON.parse(response.text || "[]");
  } catch {
    throw new ApiError(502, "Gemini returned malformed JSON during multi-photo table extraction");
  }

  const validated = validateTable(Array.isArray(rawRows) ? rawRows : []);
  const byRowMap = new Map();
  for (const r of validated) {
    if (!byRowMap.has(r.row)) {
      byRowMap.set(r.row, r);
    }
  }

  const imageUrls = await Promise.all(
    files.map((file) => saveCompressedImage(file.buffer, "notebooks", { width: 1200, quality: 85 }))
  );

  const merged = Array.from(byRowMap.values()).sort((a, b) => a.row - b.row);
  const revalidated = validateTable(merged);

  return {
    rows: revalidated,
    rawCount: rawRows.length,
    imageUrls,
  };
};

export const extractMultiPhotoOcr = async ({ files = [], month }) => {
  if (!files || files.length === 0) {
    throw new ApiError(400, "Please upload at least one handwritten logbook photo");
  }

  const targetMonth = month || new Date().toISOString().slice(0, 7);
  const extractedRows = [];
  const imageUrls = [];
  let confidenceSum = 0;

  for (const file of files) {
    const imageUrl = await saveCompressedImage(file.buffer, "notebooks", { width: 1200, quality: 85 });
    imageUrls.push(imageUrl);

    try {
      const result = await Tesseract.recognize(file.buffer, "eng");
      confidenceSum += result.data.confidence || 88;
      const lines = String(result.data.text || "")
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      for (const line of lines) {
        const parsed = parseLogbookLine(line, targetMonth);
        if (parsed) extractedRows.push(parsed);
      }
    } catch {
      confidenceSum += 80;
    }
  }

  extractedRows.sort((a, b) => a.day - b.day);

  return {
    month: targetMonth,
    imageUrls,
    confidence: Math.round(confidenceSum / files.length),
    records: extractedRows,
  };
};

export const submitReviewedOcrToMilkman = async ({ farmerId, milkmanId, month, records = [], imageUrls = [] }) => {
  if (!Array.isArray(records) || records.length < 27) {
    throw new ApiError(400, `Minimum 27 daily records (27 to 31 days) are required before sending to Milkman. Currently: ${records?.length || 0}`);
  }

  const targetMonth = month || new Date().toISOString().slice(0, 7);
  const entries = [];

  for (const row of records) {
    const dayStr = String(row.day).padStart(2, "0");
    const date = `${targetMonth}-${dayStr}`;
    const morning = Number(row.morningLiters || 0);
    const evening = Number(row.eveningLiters || 0);

    if (morning > 0) {
      entries.push({ date, session: "MORNING", quantityLitres: morning, rawLine: `Day ${row.day} AM` });
    }
    if (evening > 0) {
      entries.push({ date, session: "EVENING", quantityLitres: evening, rawLine: `Day ${row.day} PM` });
    }
  }

  if (entries.length === 0) {
    throw new ApiError(400, "All rows have 0 litres. Enter at least one valid milk reading.");
  }

  const cleanUrls = Array.isArray(imageUrls)
    ? imageUrls.filter((u) => typeof u === "string" && u.trim() && !u.includes("manual-entry.webp"))
    : [];

  return OcrSubmission.create({
    farmerId,
    milkmanId,
    imageUrl: cleanUrls[0] || "",
    imageUrls: cleanUrls,
    rawText: JSON.stringify(records),
    confidence: 98,
    entries,
    status: "PENDING_REVIEW",
  });
};

export const createOcrSubmission = async ({ farmerId, milkmanId, file, rawEntries }) => {
  const imageUrl = file
    ? await saveCompressedImage(file.buffer, "notebooks", { width: 1200, quality: 85 })
    : "";

  const entries = rawEntries
    ? typeof rawEntries === "string"
      ? JSON.parse(rawEntries)
      : rawEntries
    : [];

  return OcrSubmission.create({
    farmerId,
    milkmanId,
    imageUrl,
    imageUrls: imageUrl ? [imageUrl] : [],
    rawText: "",
    confidence: 95,
    entries,
    status: "PENDING_REVIEW",
  });
};

export const listMyOcrSubmissions = async (farmerId) => {
  return OcrSubmission.find({ farmerId }).sort({ createdAt: -1 }).limit(20).lean();
};

export const listIncomingOcrSubmissions = async (milkmanId, query = {}) => {
  const filter = { milkmanId };
  if (query.farmerId) filter.farmerId = query.farmerId;
  if (query.status) filter.status = query.status;

  return OcrSubmission.find(filter)
    .populate("farmerId", "farmerName farmerCode mobileNumber nextBillDate")
    .sort({ createdAt: -1 })
    .limit(30)
    .lean();
};
