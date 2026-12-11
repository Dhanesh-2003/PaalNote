/**
 * Core Validation & Normalization Engine for Image-to-Table OCR.
 * Shared rules across backend (post-Gemini extraction) and frontend (real-time manual edit).
 */

export const MIN_VALID_VALUE = 0.5;
export const MAX_VALID_VALUE = 50.0;
export const DIVIDE_BY_1000_THRESHOLD = 100;

/**
 * Normalizes raw OCR or user-typed numeric strings:
 * - Strips spaces, dashes (—, –, -), commas, underscores, and stray ink marks
 * - Converts to float; if >= 100, divides by 1000 (e.g. 4700 -> 4.7, 11700 -> 11.7)
 * - Rounds to 1 decimal place (e.g. 3 -> 3.0)
 * Returns null if empty or unparseable.
 */
export const normalizeNumber = (raw) => {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") {
    if (Number.isNaN(raw) || !Number.isFinite(raw)) return null;
    const scaled = raw >= DIVIDE_BY_1000_THRESHOLD ? raw / 1000 : raw;
    return Number(scaled.toFixed(1));
  }

  let cleaned = String(raw)
    .replace(/[\s—–\-_,~`|]+/g, "")
    .replace(/[^0-9.]/g, "");

  if (!cleaned) return null;

  // Handle accidental multiple dots by keeping only the first decimal point
  const firstDot = cleaned.indexOf(".");
  if (firstDot !== -1) {
    cleaned = cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, "");
  }

  const parsed = parseFloat(cleaned);
  if (Number.isNaN(parsed) || !Number.isFinite(parsed)) return null;

  const scaled = parsed >= DIVIDE_BY_1000_THRESHOLD ? parsed / 1000 : parsed;
  return Number(scaled.toFixed(1));
};

/**
 * Validates a single normalized row against all anomaly rules:
 * 1. OCR ink uncertainty (needs_review === true)
 * 2. Missing / unreadable / NaN / 0.0 value
 * 3. Out-of-range outlier (< MIN_VALID_VALUE or > MAX_VALID_VALUE)
 * 4. Row sequence break (duplicate or skipped row number vs previous row)
 */
export const validateRow = (rowObj, index, allRows = []) => {
  const reasons = [];
  const rowNum = Number(rowObj.row);
  const col1 = rowObj.col_1;
  const col2 = rowObj.col_2;

  if (rowObj.needs_review === true) {
    reasons.push(rowObj.ink_note ? `Ink uncertainty: ${rowObj.ink_note}` : "AI flagged messy or overwritten ink");
  }

  if (col1 === null || col1 === undefined || Number.isNaN(col1) || col1 === 0) {
    reasons.push("Column 1 is missing, unreadable, or 0.0");
  } else if (col1 < MIN_VALID_VALUE || col1 > MAX_VALID_VALUE) {
    reasons.push(`Column 1 (${col1.toFixed(1)}) is outside valid range (${MIN_VALID_VALUE}–${MAX_VALID_VALUE})`);
  }

  if (col2 === null || col2 === undefined || Number.isNaN(col2) || col2 === 0) {
    reasons.push("Column 2 is missing, unreadable, or 0.0");
  } else if (col2 < MIN_VALID_VALUE || col2 > MAX_VALID_VALUE) {
    reasons.push(`Column 2 (${col2.toFixed(1)}) is outside valid range (${MIN_VALID_VALUE}–${MAX_VALID_VALUE})`);
  }

  if (!Number.isInteger(rowNum) || rowNum <= 0) {
    reasons.push("Row number is missing or invalid");
  } else {
    const duplicateCount = allRows.filter((r) => Number(r.row) === rowNum).length;
    if (duplicateCount > 1) {
      reasons.push(`Duplicate row number (${rowNum})`);
    }
    if (index > 0) {
      const prevRowNum = Number(allRows[index - 1]?.row);
      if (Number.isInteger(prevRowNum) && rowNum !== prevRowNum + 1) {
        reasons.push(`Row sequence break (jumped from ${prevRowNum} to ${rowNum})`);
      }
    }
  }

  const isFlagged = reasons.length > 0;
  return {
    row: Number.isInteger(rowNum) && rowNum > 0 ? rowNum : index + 1,
    col_1: col1 ?? 0,
    col_2: col2 ?? 0,
    status: isFlagged ? "Check Ink" : "Verified",
    validation_reason: isFlagged ? reasons.join("; ") : null,
  };
};

/**
 * Normalizes and validates an entire extracted or edited table.
 */
export const validateTable = (rawRows = []) => {
  const normalized = rawRows.map((item, idx) => {
    const rawCol1 = item.col_1_raw !== undefined ? item.col_1_raw : item.col_1;
    const rawCol2 = item.col_2_raw !== undefined ? item.col_2_raw : item.col_2;
    return {
      ...item,
      row: Number(item.row) || idx + 1,
      col_1: normalizeNumber(rawCol1),
      col_2: normalizeNumber(rawCol2),
    };
  });

  return normalized.map((rowObj, idx) => validateRow(rowObj, idx, normalized));
};
