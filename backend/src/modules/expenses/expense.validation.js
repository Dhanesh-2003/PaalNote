import { z } from "zod";

export const createExpenseSchema = z.object({
  direction: z.enum(["INCOMING", "OUTGOING"]),
  category: z.enum([
    "MILK_SALE",
    "MILK_BILL_INCOME",
    "FARMER_PAYOUT",
    "ANIMAL_HEALTH",
    "ANIMAL_FEED",
    "EQUIPMENT",
    "TRANSPORT",
    "OTHER",
  ]),
  animalId: z.string().nullable().optional().default(null),
  amount: z.number().positive("Amount must be greater than 0"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  notes: z.string().optional().default(""),
});

export const updateExpenseSchema = createExpenseSchema.partial();
