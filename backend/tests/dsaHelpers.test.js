import test from "node:test";
import assert from "node:assert/strict";
import {
  buildFarmerLookupMap,
  detectDuplicateMilkKeys,
  reconcileOcrWithStored,
  BillReminderMinHeap,
} from "../src/utils/dsaHelpers.js";

test("buildFarmerLookupMap indexes farmers by id, code, mobile, and name", () => {
  const farmers = [
    { _id: "1", farmerCode: "FM-101", mobileNumber: "+919876543210", farmerName: "Kannan K." },
  ];
  const { byId, byCode, byMobile, byNameLower } = buildFarmerLookupMap(farmers);
  assert.equal(byId.get("1").farmerCode, "FM-101");
  assert.equal(byCode.get("FM-101").farmerName, "Kannan K.");
  assert.equal(byMobile.get("+919876543210")._id, "1");
  assert.equal(byNameLower.get("kannan k.")._id, "1");
});

test("detectDuplicateMilkKeys catches duplicate farmer+date+session entries", () => {
  const records = [
    { farmerId: "1", date: "2026-12-01", session: "MORNING" },
    { farmerId: "1", date: "2026-12-01", session: "MORNING" },
    { farmerId: "1", date: "2026-12-01", session: "EVENING" },
  ];
  const res = detectDuplicateMilkKeys(records);
  assert.equal(res.uniqueCount, 2);
  assert.equal(res.duplicates.length, 1);
});

test("reconcileOcrWithStored computes match percentage and variance", () => {
  const stored = [
    { date: "2026-12-01", session: "MORNING", quantityLitres: 10, totalAmount: 385 },
    { date: "2026-12-01", session: "EVENING", quantityLitres: 7.0, totalAmount: 269.5 },
  ];
  const ocr = [
    { date: "2026-12-01", session: "MORNING", quantityLitres: 10 },
    { date: "2026-12-01", session: "EVENING", quantityLitres: 7.5 },
  ];
  const result = reconcileOcrWithStored(stored, ocr);
  assert.equal(result.totalCompared, 2);
  assert.equal(result.matchedEntries, 1);
  assert.equal(result.matchPercentage, 50);
  const evening = result.comparisons.find((c) => c.session === "EVENING");
  assert.equal(evening.differenceLitres, 0.5);
  assert.equal(evening.status, "VARIANCE");
});

test("BillReminderMinHeap orders earliest due date first", () => {
  const heap = new BillReminderMinHeap();
  heap.push({ farmerName: "Late", dueTimestamp: 3000 });
  heap.push({ farmerName: "Urgent", dueTimestamp: 1000 });
  heap.push({ farmerName: "Medium", dueTimestamp: 2000 });

  const sorted = heap.toSortedArray();
  assert.deepEqual(
    sorted.map((x) => x.farmerName),
    ["Urgent", "Medium", "Late"]
  );
});
