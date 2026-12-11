import { Farmer } from "../user/farmer/farmerModels.js";
import { BillReminderMinHeap } from "../../utils/dsaHelpers.js";

export const getPrioritizedBillReminders = async (user) => {
  const filter =
    user.role === "FARMER"
      ? { _id: user.farmerId, status: "ACTIVE" }
      : { milkmanId: user.milkmanId, status: "ACTIVE" };

  const farmers = await Farmer.find(filter)
    .select("farmerName farmerCode mobileNumber expectedBillCycle nextBillDate")
    .lean();

  const heap = new BillReminderMinHeap();
  const now = Date.now();
  const twoDaysMs = 2 * 24 * 60 * 60 * 1000;

  for (const f of farmers) {
    if (!f.nextBillDate) continue;
    const dueTs = new Date(f.nextBillDate).getTime();
    const msLeft = dueTs - now;
    const daysLeft = Math.ceil(msLeft / (24 * 60 * 60 * 1000));

    heap.push({
      farmerId: f._id,
      farmerName: f.farmerName,
      farmerCode: f.farmerCode,
      expectedBillCycle: f.expectedBillCycle,
      nextBillDate: f.nextBillDate,
      dueTimestamp: dueTs,
      daysLeft,
      isDueWithinTwoDays: msLeft <= twoDaysMs,
    });
  }

  return heap.toSortedArray();
};
