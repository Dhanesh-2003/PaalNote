import { z } from "zod";

export const payBillSchema = z.object({
  billId: z.string().min(10),
  method: z.enum(["UPI", "BANK_TRANSFER", "CASH"]).optional().default("UPI"),
  referenceId: z.string().optional().default(""),
});
