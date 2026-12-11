import { Payment } from "./payment.model.js";
import { Billing } from "../billing/billing.model.js";
import { Expense } from "../expenses/expense.model.js";
import { ApiError } from "../../utils/ApiError.js";

export const listPayments = async (user) => {
  const filter = user.role === "FARMER" ? { farmerId: user.farmerId } : { milkmanId: user.milkmanId };
  return Payment.find(filter)
    .populate("farmerId", "farmerName farmerCode")
    .populate("billId", "billNumber periodStart periodEnd totalLitres")
    .sort({ paidAt: -1 })
    .lean();
};

export const payBill = async (milkmanId, { billId, method, referenceId }) => {
  const bill = await Billing.findOne({ _id: billId, milkmanId });
  if (!bill) throw new ApiError(404, "Bill not found");
  if (bill.status === "PAID") throw new ApiError(400, "This bill is already paid");

  const payment = await Payment.create({
    milkmanId,
    farmerId: bill.farmerId,
    billId: bill._id,
    amount: bill.netPayable,
    method,
    referenceId: referenceId || `TXN-${Date.now().toString().slice(-6)}`,
    paidAt: new Date(),
  });

  bill.status = "PAID";
  bill.paidAt = payment.paidAt;
  await bill.save();

  const today = new Date().toISOString().slice(0, 10);
  await Promise.all([
    Expense.create({
      ownerRole: "MILKMAN",
      ownerId: milkmanId,
      direction: "OUTGOING",
      category: "FARMER_PAYOUT",
      amount: bill.netPayable,
      date: today,
      notes: `Bill ${bill.billNumber} payout`,
    }),
    Expense.create({
      ownerRole: "FARMER",
      ownerId: bill.farmerId,
      direction: "INCOMING",
      category: "MILK_BILL_INCOME",
      amount: bill.netPayable,
      date: today,
      notes: `Bill ${bill.billNumber} received`,
    }),
  ]);

  return { payment, bill };
};
