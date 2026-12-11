/**
 * DSA utilities used across PaalNote:
 * 1. Hash Map (Map) for O(1) farmer lookup & OCR-vs-stored reconciliation
 * 2. Set for duplicate milk record detection
 * 3. Min-Heap Priority Queue for ordering upcoming bill deadlines (2-day reminders)
 */

export const buildFarmerLookupMap = (farmers = []) => {
  const byId = new Map();
  const byCode = new Map();
  const byMobile = new Map();
  const byNameLower = new Map();

  for (const farmer of farmers) {
    byId.set(String(farmer._id), farmer);
    if (farmer.farmerCode) byCode.set(farmer.farmerCode.toUpperCase(), farmer);
    if (farmer.mobileNumber) byMobile.set(farmer.mobileNumber, farmer);
    if (farmer.farmerName) byNameLower.set(farmer.farmerName.trim().toLowerCase(), farmer);
  }

  return { byId, byCode, byMobile, byNameLower };
};

export const detectDuplicateMilkKeys = (records = []) => {
  const seen = new Set();
  const duplicates = [];

  for (const rec of records) {
    const key = `${rec.farmerId}_${rec.date}_${rec.session}`;
    if (seen.has(key)) {
      duplicates.push(rec);
    } else {
      seen.add(key);
    }
  }
  return { uniqueCount: seen.size, duplicates };
};

export const reconcileOcrWithStored = (storedRecords = [], ocrEntries = []) => {
  const storedMap = new Map();
  for (const rec of storedRecords) {
    const key = `${rec.date}_${rec.session}`;
    storedMap.set(key, rec);
  }

  const ocrMap = new Map();
  for (const entry of ocrEntries) {
    const key = `${entry.date}_${entry.session}`;
    ocrMap.set(key, entry);
  }

  const allKeys = new Set([...storedMap.keys(), ...ocrMap.keys()]);
  const comparisons = [];
  let matchedEntries = 0;

  for (const key of Array.from(allKeys).sort()) {
    const [date, session] = key.split("_");
    const stored = storedMap.get(key) || null;
    const ocr = ocrMap.get(key) || null;

    const storedQty = stored ? Number(stored.quantityLitres) : 0;
    const ocrQty = ocr ? Number(ocr.quantityLitres) : 0;
    const diff = Number((ocrQty - storedQty).toFixed(2));
    const isExactMatch = Boolean(stored && ocr && Math.abs(diff) < 0.01);

    if (isExactMatch) {
      matchedEntries += 1;
    }

    comparisons.push({
      key,
      date,
      session,
      storedQty,
      storedAmount: stored ? Number(stored.totalAmount || 0) : 0,
      ocrQty,
      differenceLitres: diff,
      status: isExactMatch ? "MATCHED" : stored && ocr ? "VARIANCE" : stored ? "MISSING_IN_OCR" : "MISSING_IN_STORED",
    });
  }

  const totalKeys = allKeys.size;
  const matchPercentage = totalKeys === 0 ? 100 : Number(((matchedEntries / totalKeys) * 100).toFixed(1));

  return {
    totalCompared: totalKeys,
    matchedEntries,
    matchPercentage,
    comparisons,
  };
};

export class BillReminderMinHeap {
  constructor() {
    this.heap = [];
  }

  push(item) {
    this.heap.push(item);
    this.#bubbleUp(this.heap.length - 1);
  }

  pop() {
    if (this.heap.length === 0) return null;
    const top = this.heap[0];
    const last = this.heap.pop();
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this.#sinkDown(0);
    }
    return top;
  }

  toSortedArray() {
    const copy = new BillReminderMinHeap();
    copy.heap = [...this.heap];
    const result = [];
    while (copy.heap.length > 0) {
      result.push(copy.pop());
    }
    return result;
  }

  #bubbleUp(idx) {
    while (idx > 0) {
      const parent = Math.floor((idx - 1) / 2);
      if (this.heap[parent].dueTimestamp <= this.heap[idx].dueTimestamp) break;
      [this.heap[parent], this.heap[idx]] = [this.heap[idx], this.heap[parent]];
      idx = parent;
    }
  }

  #sinkDown(idx) {
    const len = this.heap.length;
    while (true) {
      const left = 2 * idx + 1;
      const right = 2 * idx + 2;
      let smallest = idx;

      if (left < len && this.heap[left].dueTimestamp < this.heap[smallest].dueTimestamp) {
        smallest = left;
      }
      if (right < len && this.heap[right].dueTimestamp < this.heap[smallest].dueTimestamp) {
        smallest = right;
      }
      if (smallest === idx) break;
      [this.heap[idx], this.heap[smallest]] = [this.heap[smallest], this.heap[idx]];
      idx = smallest;
    }
  }
}
