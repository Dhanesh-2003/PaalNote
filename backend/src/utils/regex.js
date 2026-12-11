/**
 * Escape user-provided search text for safe case-insensitive MongoDB $regex queries.
 * Caps length to prevent excessive pattern evaluation and eliminates ReDoS risk.
 */
export const escapeSearchPattern = (input, maxLen = 100) => {
  const trimmed = String(input || "").trim().slice(0, maxLen);
  if (!trimmed) return "";
  return trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};
