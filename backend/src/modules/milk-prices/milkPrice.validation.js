import { z } from "zod";

export const upsertMilkPriceSchema = z.object({
  farmerId: z.string().nullable().optional().default(null),
  cattleType: z.enum(["COW", "BUFFALO", "GOAT", "MIXED"]).optional().default("COW"),
  pricePerLitre: z.number().positive("Price per litre must be greater than 0"),
});
