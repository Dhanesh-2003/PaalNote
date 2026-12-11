import test from "node:test";
import assert from "node:assert/strict";
import { normalizeNumber, validateTable } from "../src/utils/tableValidator.js";

test("normalizeNumber cleans stray ink marks, divides >= 100 by 1000, and rounds to 1 decimal", () => {
  assert.equal(normalizeNumber("3—"), 3.0);
  assert.equal(normalizeNumber("2 500"), 2.5);
  assert.equal(normalizeNumber("2.100"), 2.1);
  assert.equal(normalizeNumber(4700), 4.7);
  assert.equal(normalizeNumber(11700), 11.7);
  assert.equal(normalizeNumber(2700), 2.7);
  assert.equal(normalizeNumber(""), null);
});

test("validateTable flags Check Ink on ink uncertainty, 0.0/missing, outliers, and sequence breaks", () => {
  const raw = [
    { row: 1, col_1_raw: "2700", col_2_raw: "2.500", needs_review: false },
    { row: 2, col_1_raw: "3—", col_2_raw: "0", needs_review: false },
    { row: 4, col_1_raw: "65", col_2_raw: "4.0", needs_review: true, ink_note: "smudged 65" },
  ];

  const validated = validateTable(raw);
  assert.equal(validated[0].col_1, 2.7);
  assert.equal(validated[0].col_2, 2.5);
  assert.equal(validated[0].status, "Verified");
  assert.equal(validated[0].validation_reason, null);

  assert.equal(validated[1].col_1, 3.0);
  assert.equal(validated[1].status, "Check Ink");
  assert.match(validated[1].validation_reason, /0\.0/);

  assert.equal(validated[2].status, "Check Ink");
  assert.match(validated[2].validation_reason, /outside valid range/);
  assert.match(validated[2].validation_reason, /sequence break/);
  assert.match(validated[2].validation_reason, /smudged 65/);
});
