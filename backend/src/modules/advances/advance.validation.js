import { z } from "zod";

export const createAdvanceSchema = z.object({
  farmerId: z.string().min(10, "Select a valid farmer"),
  amount: z.number().positive("Amount must be greater than 0"),
  reason: z.string().optional().default("Cash Advance"),
});
